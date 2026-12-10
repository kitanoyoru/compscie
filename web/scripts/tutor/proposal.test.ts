import assert from 'node:assert/strict'
import test from 'node:test'

import { loadCourse, type Course } from './course.ts'
import { readEvents, type TutorEvent } from './events.ts'
import { propose, type Proposal } from './proposal.ts'
import { sessions, topicState } from './state.ts'
import { event, tempRepo } from './testing.ts'

const root = tempRepo()
const demo = loadCourse(root, 'demo')!
const base = readEvents(root).events

const lesson = (day: string, ref: string, action: string, topic = 'demo'): TutorEvent =>
  event(day, { kind: 'lesson', topic, lesson: ref, action } as never)
const exam = (day: string, part: 'lab' | 'interview'): TutorEvent =>
  event(day, { kind: 'exam', topic: 'demo', module: 'm1', part, pass: true })
const closeL2 = [lesson('2026-12-03', 'm1/l2', 'opened'), lesson('2026-12-03', 'm1/l2', 'closed')]

interface Setup {
  today?: string
  events?: TutorEvent[]
  courses?: Course[]
  topics?: { slug: string; status: string }[]
  dueCount?: number
  pendingLesson?: boolean
}

function run({ today = '2026-12-03', events = base, courses = [demo], topics, dueCount = 0, pendingLesson = false }: Setup = {}): Proposal {
  const lastLesson = events.findLast((item) => item.kind === 'lesson')

  return propose({
    today,
    topics: topics ?? courses.map((course) => ({ slug: course.topic, status: 'active' })),
    courses,
    states: new Map(courses.map((course) => [course.topic, topicState(course, events)])),
    sessions: sessions(events),
    dueCount,
    pendingLesson,
    ...(lastLesson?.kind === 'lesson' ? { lastLessonTopic: lastLesson.topic } : {}),
  })
}

const pick = ({ reason: _reason, ...rest }: Proposal) => rest

test('the next planned lesson of the current module', () => {
  assert.deepEqual(pick(run()), { type: 'core', topic: 'demo', lesson: 'm1/l2' })
})

test('an open lesson comes first, at its next phase', () => {
  const opened = [...base, lesson('2026-12-03', 'm1/l2', 'opened')]

  assert.deepEqual(pick(run({ events: opened })), { type: 'core', topic: 'demo', lesson: 'm1/l2' })
  assert.equal(run({ events: [...opened, lesson('2026-12-03', 'm1/l2', 'core-done')] }).type, 'depth')
  assert.equal(run({ events: [...opened, lesson('2026-12-03', 'm1/l2', 'depth-done')] }).type, 'check-in')
  // Even after a long break and with a backlog: finishing the open lesson is the first rule.
  assert.equal(run({ events: opened, today: '2026-12-20', dueCount: 40 }).type, 'core')
})

test('seven idle days or fifteen due cards give a review session', () => {
  assert.equal(run({ today: '2026-12-08' }).type, 'core')
  assert.equal(run({ today: '2026-12-09' }).type, 'review')
  assert.equal(run({ dueCount: 14 }).type, 'core')
  assert.equal(run({ dueCount: 15 }).type, 'review')
})

test('a module awaiting exam is examined, lab first', () => {
  const closed = [...base, ...closeL2]

  assert.deepEqual(pick(run({ events: closed })), { type: 'exam', topic: 'demo', module: 'm1', part: 'lab' })
  assert.deepEqual(pick(run({ events: [...closed, exam('2026-12-03', 'lab')] })), {
    type: 'exam',
    topic: 'demo',
    module: 'm1',
    part: 'interview',
  })
})

test('an empty module gives a module entry session', () => {
  const complete = [...base, ...closeL2, exam('2026-12-03', 'lab'), exam('2026-12-03', 'interview')]

  assert.deepEqual(pick(run({ events: complete })), { type: 'module-entry', topic: 'demo', module: 'm2' })
})

test('modules wrap around to an earlier unfinished one', () => {
  const course: Course = structuredClone(demo)
  course.modules[1]!.lessons.push({ id: 'l3', title: 'Third', idea: 'i', evidence: 'sql', note: 'lessons/m2/l3.md' })

  // m2 is current and awaits nothing new; m1 still has a planned lesson.
  const events = [...base, lesson('2026-12-03', 'm2/l3', 'opened'), lesson('2026-12-03', 'm2/l3', 'closed'),
    event('2026-12-03', { kind: 'exam', topic: 'demo', module: 'm2', part: 'lab', pass: true }),
    event('2026-12-03', { kind: 'exam', topic: 'demo', module: 'm2', part: 'interview', pass: true })]

  assert.deepEqual(pick(run({ events, courses: [course] })), { type: 'core', topic: 'demo', lesson: 'm1/l2' })
})

test('a course without modules gives placement', () => {
  const empty: Course = { v: 1, topic: 'fresh', goal: '', modules: [] }

  assert.deepEqual(pick(run({ events: [], courses: [empty] })), { type: 'placement', topic: 'fresh' })
})

test('another active topic with no session for seven days takes the turn', () => {
  const other: Course = { v: 1, topic: 'other', goal: '', modules: [{ id: 'o1', title: 'O', goal: '', evidence: '', reading: [], lessons: [] }] }

  assert.deepEqual(pick(run({ courses: [demo, other] })), { type: 'module-entry', topic: 'other', module: 'o1' })

  // A session in the other topic yesterday: the main topic keeps its turn.
  const visited = [...base, event('2026-12-02', { kind: 'session-start', id: 's9', type: 'module-entry', topic: 'other', module: 'o1' }, { time: '20:00:00' })]

  assert.deepEqual(pick(run({ events: visited, courses: [demo, other] })), { type: 'core', topic: 'demo', lesson: 'm1/l2' })
})

test('an exam in the main topic beats a rested topic', () => {
  const other: Course = { v: 1, topic: 'other', goal: '', modules: [{ id: 'o1', title: 'O', goal: '', evidence: '', reading: [], lessons: [] }] }

  assert.equal(run({ events: [...base, ...closeL2], courses: [demo, other] }).type, 'exam')
})

test('a pending lesson pull request limits the day to review', () => {
  const proposal = run({ pendingLesson: true })

  assert.equal(proposal.type, 'review')
  assert.match(proposal.reason, /lesson land/)
})

test('paused topics and topics without a course are ignored', () => {
  const topics = [
    { slug: 'demo', status: 'paused' },
    { slug: 'paused', status: 'active' },
  ]

  assert.equal(run({ topics }).type, 'none')
})

test('everything complete gives none', () => {
  const course: Course = structuredClone(demo)
  course.modules.pop()

  const done = [...base, ...closeL2, exam('2026-12-03', 'lab'), exam('2026-12-03', 'interview')]

  assert.equal(run({ events: done, courses: [course] }).type, 'none')
})
