import assert from 'node:assert/strict'
import test from 'node:test'

import { loadCourse } from './course.ts'
import { readEvents, type TutorEvent } from './events.ts'
import { daysBetween, missedAnswers, openLesson, questions, reviewsFrom, sessions, shakyCards, topicState, weakSpots } from './state.ts'
import { event, tempRepo } from './testing.ts'

const root = tempRepo()
const course = loadCourse(root, 'demo')!
const { events } = readEvents(root)
const ALPHA = 'notes/demo/concepts/alpha.md::what-is-alpha'

const lesson = (day: string, ref: string, action: string, extra: object = {}): TutorEvent =>
  event(day, { kind: 'lesson', topic: 'demo', lesson: ref, action, ...extra } as never)
const review = (day: string, outcome: 'success' | 'needs-review', time = '10:00:00'): TutorEvent =>
  event(day, { kind: 'review', card: ALPHA, outcome }, { time })

test('lesson and module status come from events', () => {
  const state = topicState(course, events)

  assert.deepEqual(
    state.modules[0]!.lessons.map((item) => item.status),
    ['closed', 'planned'],
  )
  assert.deepEqual(
    state.modules.map((module) => module.status),
    ['in-progress', 'planned'],
  )
  assert.equal(state.currentModule, 'm1')
  assert.equal(state.lastLessonDay, '2026-12-02')
  assert.equal(state.lastSessionDay, '2026-12-02')
  assert.equal(state.modules[0]!.lessons[0]!.checkIn?.pass, true)
  assert.equal(state.modules[0]!.lessons[0]!.closedDay, '2026-12-02')
})

test('a module awaits its exam, then completes, or is placed out', () => {
  const closeL2 = [lesson('2026-12-05', 'm1/l2', 'opened'), lesson('2026-12-05', 'm1/l2', 'closed')]
  assert.equal(topicState(course, [...events, ...closeL2]).modules[0]!.status, 'awaiting-exam')

  const lab = event('2026-12-06', { kind: 'exam', topic: 'demo', module: 'm1', part: 'lab', pass: true })
  const failed = event('2026-12-06', { kind: 'exam', topic: 'demo', module: 'm1', part: 'interview', pass: false })
  const interview = event('2026-12-07', { kind: 'exam', topic: 'demo', module: 'm1', part: 'interview', pass: true })

  const half = topicState(course, [...events, ...closeL2, lab, failed]).modules[0]!
  assert.deepEqual([half.status, half.examLab, half.examInterview], ['awaiting-exam', true, false])
  assert.equal(topicState(course, [...events, ...closeL2, lab, failed, interview]).modules[0]!.status, 'complete')

  const placed = event('2026-12-05', { kind: 'placement', topic: 'demo', module: 'm2', results: [], placedOut: ['m2'] })
  assert.equal(topicState(course, [...events, placed]).modules[1]!.status, 'placed-out')
})

test('an open lesson is found, and abandoning returns it to planned', () => {
  const opened = [...events, lesson('2026-12-05', 'm1/l2', 'opened'), lesson('2026-12-05', 'm1/l2', 'core-done')]

  assert.deepEqual(openLesson([course], opened), { topic: 'demo', ref: 'm1/l2', status: 'core-done' })
  assert.equal(openLesson([course], events), undefined)

  const abandoned = [...opened, lesson('2026-12-06', 'm1/l2', 'abandoned')]

  assert.equal(topicState(course, abandoned).modules[0]!.lessons[1]!.status, 'planned')
  assert.equal(openLesson([course], abandoned), undefined)
})

test('a check-in from before a lesson was reopened does not count', () => {
  const checkIn = event('2026-12-05', {
    kind: 'check-in',
    topic: 'demo',
    lesson: 'm1/l2',
    results: [{ question: 'q', grade: 'correct', hint: false }],
    pass: true,
  })
  const replay = [
    ...events,
    lesson('2026-12-05', 'm1/l2', 'opened'),
    checkIn,
    lesson('2026-12-06', 'm1/l2', 'abandoned'),
    lesson('2026-12-07', 'm1/l2', 'opened'),
  ]

  assert.equal(topicState(course, replay).modules[0]!.lessons[1]!.checkIn, undefined)
})

test('a legacy close is marked', () => {
  const replay = [...events, lesson('2026-12-05', 'm1/l2', 'opened', { legacy: true }), lesson('2026-12-05', 'm1/l2', 'closed', { legacy: true })]

  assert.equal(topicState(course, replay).modules[0]!.lessons[1]!.legacy, true)
  assert.equal(topicState(course, replay).modules[0]!.lessons[0]!.legacy, false)
})

test('reviews honour undo', () => {
  assert.equal(reviewsFrom(events).length, 2)

  const undo = event('2026-12-03', { kind: 'review-undo', card: ALPHA, reviewAt: '2026-12-03T08:00:00+00:00' }, { by: 'web' })
  const left = reviewsFrom([...events, undo])

  assert.deepEqual(
    left.map((item) => item.outcome),
    ['success'],
  )
  assert.deepEqual(shakyCards([...events, undo]), [])
})

test('a weak spot resolves after two clean reviews on different days', () => {
  const opened = event('2026-12-04', {
    kind: 'weak-spot',
    action: 'opened',
    id: 'ws-20261204-1',
    topic: 'demo',
    concept: 'Alpha',
    statement: 'Mixes up alpha and beta.',
    origin: 'check-in',
    card: ALPHA,
  })
  const sameDay = [...events, opened, review('2026-12-05', 'success'), review('2026-12-05', 'success', '11:00:00')]

  assert.equal(weakSpots(sameDay)[0]!.resolvedDay, undefined)
  assert.equal(weakSpots([...sameDay, review('2026-12-08', 'success')])[0]!.resolvedDay, '2026-12-08')

  const lapsed = [...sameDay, review('2026-12-06', 'needs-review'), review('2026-12-08', 'success')]

  assert.equal(weakSpots(lapsed)[0]!.resolvedDay, undefined)
  assert.equal(weakSpots([...lapsed, review('2026-12-11', 'success')])[0]!.resolvedDay, '2026-12-11')

  const manual = event('2026-12-05', { kind: 'weak-spot', action: 'resolved', id: 'ws-20261204-1' })

  assert.equal(weakSpots([...events, opened, manual])[0]!.resolvedDay, '2026-12-05')
  // Reviews recorded before the weak spot was opened do not count towards resolving it.
  assert.equal(weakSpots([...events, review('2026-12-04', 'success', '09:00:00'), opened, review('2026-12-05', 'success')])[0]!.resolvedDay, undefined)
})

test('questions open and close', () => {
  const opened = event('2026-12-04', { kind: 'question', action: 'opened', id: 'q-20261204-1', topic: 'demo', text: 'Why two keys?' })
  const answered = event('2026-12-06', { kind: 'question', action: 'answered', id: 'q-20261204-1', answer: 'One per workload.' })

  assert.deepEqual(questions([opened]), [{ id: 'q-20261204-1', topic: 'demo', text: 'Why two keys?', openedDay: '2026-12-04' }])
  assert.deepEqual(
    questions([opened, answered]).map((item) => [item.answeredDay, item.answer]),
    [['2026-12-06', 'One per workload.']],
  )
})

test('sessions pair start and end and count the warm-up', () => {
  const list = sessions(events)

  assert.deepEqual(
    list.map((session) => [session.id, session.type, session.closed, session.minutes]),
    [
      ['s1', 'core', true, 30],
      ['s2', 'depth', true, 30],
    ],
  )
  assert.deepEqual(list[1]!.warmup, { asked: 1, success: 1 })
  assert.equal(list[1]!.handoff, 'Second lesson next.')

  const dangling = [...events, event('2026-12-04', { kind: 'session-start', id: 's3', type: 'review' }, { by: 'claude' })]

  assert.equal(sessions(dangling).at(-1)!.closed, false)
})

test('shaky cards and missed answers', () => {
  assert.deepEqual(shakyCards(events), [ALPHA])

  const checkIn = event('2026-12-05', {
    kind: 'check-in',
    topic: 'demo',
    lesson: 'm1/l2',
    results: [
      { question: 'clean', grade: 'correct', hint: false },
      { question: 'hinted', grade: 'correct', hint: true },
      { question: 'missed', grade: 'wrong', hint: false },
    ],
    pass: false,
  })
  const exam = event('2026-12-06', {
    kind: 'exam',
    topic: 'demo',
    module: 'm1',
    part: 'interview',
    pass: false,
    scores: [
      { question: 'weak', correctness: 2, depth: 2, tradeoffs: 2, production: 2 },
      { question: 'fine', correctness: 3, depth: 3, tradeoffs: 3, production: 3 },
    ],
  })

  assert.deepEqual(
    missedAnswers([checkIn, exam]).map((item) => [item.question, item.grade, item.source]),
    [
      ['hinted', 'partial', 'check-in'],
      ['missed', 'wrong', 'check-in'],
      ['weak', 'partial', 'exam'],
    ],
  )
})

test('days between two days', () => {
  assert.equal(daysBetween('2026-12-02', '2026-12-09'), 7)
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1)
  assert.equal(daysBetween('2026-12-09', '2026-12-02'), -7)
})

test('reviews come back in time order, wherever they sit in the log', () => {
  const events = [
    event('2026-12-05', { kind: 'review', card: 'a', outcome: 'success' }),
    event('2026-12-01', { kind: 'review', card: 'a', outcome: 'needs-review' }, { by: 'web' }),
    event('2026-12-05', { kind: 'review', card: 'b', outcome: 'success' }),
  ]

  assert.deepEqual(
    reviewsFrom(events).map((review) => [review.cardId, review.reviewedAt.slice(0, 10)]),
    [
      ['a', '2026-12-01'],
      ['a', '2026-12-05'],
      ['b', '2026-12-05'],
    ],
  )
})

test('a review made before a weak spot was opened does not count toward resolving it', () => {
  const opened = event('2026-12-05', { kind: 'weak-spot', action: 'opened', id: 'ws-1', topic: 'demo', concept: 'Alpha', statement: 's', origin: 'warm-up', card: 'a' })
  const imported = [
    event('2026-12-01', { kind: 'review', card: 'a', outcome: 'success' }, { by: 'web' }),
    event('2026-12-02', { kind: 'review', card: 'a', outcome: 'success' }, { by: 'web' }),
  ]

  assert.equal(weakSpots([opened, ...imported])[0]!.resolvedDay, undefined)
  assert.equal(
    weakSpots([opened, ...imported, event('2026-12-06', { kind: 'review', card: 'a', outcome: 'success' }), event('2026-12-07', { kind: 'review', card: 'a', outcome: 'success' })])[0]!
      .resolvedDay,
    '2026-12-07',
  )
})
