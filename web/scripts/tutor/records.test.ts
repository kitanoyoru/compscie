import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, test } from 'node:test'

import {
  checkIn,
  courseAddLessons,
  courseAddModules,
  courseInit,
  lessonClose,
  lessonOpen,
  lessonPhase,
  questionAnswer,
  questionOpen,
  recordExam,
  recordPlacement,
  weakOpen,
  weakResolve,
  type Context,
} from './commands.ts'
import { loadCourse } from './course.ts'
import { LOG_PATH, readEvents, type ExamScore } from './events.ts'
import { sync } from './render.ts'
import { questions, reviewsFrom, topicState, weakSpots } from './state.ts'
import { completeLesson, noGit, tempRepo } from './testing.ts'

const now = new Date('2026-12-04T10:00:00Z')
const ALPHA = 'notes/demo/concepts/alpha.md::what-is-alpha'
const WHY = 'notes/demo/concepts/alpha.md::why-does-alpha-come-first'
const weak = { topic: 'demo', concept: 'Alpha', card: ALPHA, origin: 'warm-up', statement: 'Mixes up alpha and beta.' } as const
const score = (correctness: number, rest = 3): ExamScore => ({ question: 'Why?', correctness, depth: rest, tradeoffs: rest, production: rest })
const correct = (count: number) => Array.from({ length: count }, (_, index) => ({ question: `Question ${index + 1}?`, grade: 'correct' as const }))
const lessons = (...ids: string[]) => ids.map((id) => ({ id, title: `Lesson ${id}`, idea: `The idea of ${id}.`, evidence: 'sql' }))

let ctx: Context

beforeEach(() => {
  ctx = { root: tempRepo(), now, run: noGit, git: false, agent: 'claude' }
})

function events() {
  return readEvents(ctx.root).events
}

function log(): string {
  return readFileSync(path.join(ctx.root, LOG_PATH), 'utf8')
}

function modules() {
  return topicState(loadCourse(ctx.root, 'demo')!, events()).modules
}

/** Closes `m1/l2`, the last open lesson of `m1`, so the module awaits its exam. */
function closeModule(): void {
  lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' })
  lessonPhase(ctx, { phase: 'core' })
  lessonPhase(ctx, { phase: 'depth' })
  checkIn(ctx, { results: correct(4).map((result) => ({ ...result, hint: false })) })
  completeLesson(ctx.root, 'demo', 'm1/l2', 'Second lesson')
  lessonClose(ctx)
}

test('a weak spot opens with an id that counts per day and makes its card due tomorrow', () => {
  assert.match(weakOpen(ctx, weak), /^Weak spot ws-20261204-1 opened\./)
  assert.match(weakOpen(ctx, { ...weak, card: WHY }), /^Weak spot ws-20261204-2 opened\./)
  assert.match(weakOpen({ ...ctx, now: new Date('2026-12-05T09:00:00Z') }, weak), /^Weak spot ws-20261205-1 opened\./)

  const [first] = weakSpots(events())
  const last = reviewsFrom(events()).findLast((review) => review.cardId === ALPHA)!

  assert.deepEqual([first!.id, first!.topic, first!.concept, first!.card, first!.origin, first!.resolvedDay], ['ws-20261204-1', 'demo', 'Alpha', ALPHA, 'warm-up', undefined])
  assert.equal(last.outcome, 'needs-review')
})

test('a weak spot does not record a second shaky review on the same day', () => {
  weakOpen(ctx, weak)

  const shaky = () => reviewsFrom(events()).filter((review) => review.cardId === ALPHA && review.reviewedAt.startsWith('2026-12-04')).length

  assert.equal(shaky(), 1)
  weakOpen(ctx, { ...weak, statement: 'And again.' })
  assert.equal(shaky(), 1)
})

test('a weak spot needs a known topic, a listed concept and an existing card', () => {
  const before = log()

  assert.throws(() => weakOpen(ctx, { ...weak, topic: 'nope' }), /Unknown topic "nope"/)
  assert.throws(() => weakOpen(ctx, { ...weak, concept: 'Gamma' }), /"Gamma" is not a concept of demo\. Concepts: Alpha, Beta\./)
  assert.throws(() => weakOpen(ctx, { ...weak, card: 'notes/demo/concepts/alpha.md::nope' }), /No note has the card/)
  assert.equal(log(), before)
})

test('a weak spot resolves by hand once', () => {
  weakOpen(ctx, weak)

  assert.equal(weakResolve(ctx, { id: 'ws-20261204-1', reason: 'Explained it cleanly.' }), 'Weak spot ws-20261204-1 resolved.')
  assert.equal(weakSpots(events())[0]!.resolvedDay, '2026-12-04')
  assert.throws(() => weakResolve(ctx, { id: 'ws-20261204-1' }), /already resolved on 2026-12-04/)
  assert.throws(() => weakResolve(ctx, { id: 'ws-1' }), /No weak spot "ws-1"/)
})

test('a question is parked and answered once', () => {
  assert.equal(questionOpen(ctx, { topic: 'demo', text: 'Does beta ever come first?' }), 'Question q-20261204-1 recorded.')
  assert.equal(questionOpen(ctx, { topic: 'demo', text: 'And gamma?' }), 'Question q-20261204-2 recorded.')
  assert.throws(() => questionOpen(ctx, { topic: 'nope', text: 'x' }), /Unknown topic/)

  assert.equal(questionAnswer(ctx, { id: 'q-20261204-1', answer: 'Only in a reversed key.' }), 'Question q-20261204-1 answered.')
  assert.deepEqual(
    questions(events()).map((question) => [question.id, question.answeredDay]),
    [
      ['q-20261204-1', '2026-12-04'],
      ['q-20261204-2', undefined],
    ],
  )
  assert.throws(() => questionAnswer(ctx, { id: 'q-20261204-1' }), /already answered/)
  assert.throws(() => questionAnswer(ctx, { id: 'q-9' }), /No question "q-9"/)
})

test('an exam needs a module that awaits it', () => {
  assert.throws(() => recordExam(ctx, { topic: 'demo', module: 'm1', part: 'lab', pass: true }), /not ready for its exam: every lesson must be closed first/)
  assert.throws(() => recordExam(ctx, { topic: 'demo', module: 'm9', part: 'lab', pass: true }), /not a module of demo/)
  assert.throws(() => recordExam(ctx, { topic: 'nope', module: 'm1', part: 'lab', pass: true }), /no valid course/)
})

test('an interview exam computes its own pass, and both parts complete the module', () => {
  closeModule()

  assert.match(recordExam(ctx, { topic: 'demo', module: 'm1', part: 'lab', pass: true }), /lab of "Basics": passed\. The mock interview part is next\./)
  assert.throws(() => recordExam(ctx, { topic: 'demo', module: 'm1', part: 'lab', pass: true }), /lab part of "Basics" is already passed/)
  assert.equal(modules()[0]!.status, 'awaiting-exam')

  assert.match(
    recordExam(ctx, { topic: 'demo', module: 'm1', part: 'interview', scores: [score(3), score(3), score(3), score(3), score(3)] }),
    /interview of "Basics": passed\. The module is complete\./,
  )
  assert.equal(modules()[0]!.status, 'complete')
  assert.throws(() => recordExam(ctx, { topic: 'demo', module: 'm1', part: 'interview', scores: [] }), /already complete/)
})

test('a failed exam part is recorded and stays to be taken again', () => {
  closeModule()

  assert.match(recordExam(ctx, { topic: 'demo', module: 'm1', part: 'lab', pass: false, notes: 'Ran out of time.' }), /failed\. It is proposed again/)
  assert.match(
    recordExam(ctx, { topic: 'demo', module: 'm1', part: 'interview', scores: [score(1, 4), score(4, 4), score(4, 4), score(4, 4), score(4, 4)] }),
    /interview of "Basics": failed/,
  )
  assert.deepEqual([modules()[0]!.examLab, modules()[0]!.examInterview, modules()[0]!.status], [false, false, 'awaiting-exam'])
})

test('an exam part needs its own kind of result', () => {
  closeModule()

  const before = log()

  assert.throws(() => recordExam(ctx, { topic: 'demo', module: 'm1', part: 'lab' }), /--pass or --fail/)
  assert.throws(() => recordExam(ctx, { topic: 'demo', module: 'm1', part: 'interview', scores: [score(3), score(3)] }), /five or six scored questions/)
  assert.throws(() => recordExam(ctx, { topic: 'demo', module: 'm1', part: 'interview', scores: [score(5), score(3), score(3), score(3), score(3)] }), /1 to 4/)
  assert.throws(() => recordExam(ctx, { topic: 'demo', module: 'm1', part: 'interview' }), /Each interview score needs/)
  assert.equal(log(), before)
})

test('module entry: placing out needs every answer correct', () => {
  assert.throws(
    () => recordPlacement(ctx, { topic: 'demo', module: 'm2', results: [{ question: 'q', grade: 'partial' }], placedOut: ['m2'] }),
    /correct/,
  )
  assert.throws(() => recordPlacement(ctx, { topic: 'demo', module: 'm2', results: correct(2), placedOut: ['m2'] }), /at least three/)
  assert.throws(() => recordPlacement(ctx, { topic: 'demo', module: 'm2', results: correct(3), placedOut: ['m1'] }), /only its own module, "m2"/)

  assert.equal(recordPlacement(ctx, { topic: 'demo', module: 'm2', results: correct(3), placedOut: ['m2'] }), 'Placement recorded. Placed out: m2.')
  assert.equal(modules()[1]!.status, 'placed-out')
})

test('module entry without placing out asks for the lessons next', () => {
  const message = recordPlacement(ctx, { topic: 'demo', module: 'm2', results: [...correct(2), { question: 'q', grade: 'wrong' }], placedOut: [] })

  assert.match(message, /Plan the lessons of "m2" next: \.\/tutor course add-lessons\./)
  assert.notEqual(modules()[1]!.status, 'placed-out')
})

test('a topic placement places out the modules the learner approved', () => {
  assert.throws(() => recordPlacement(ctx, { topic: 'demo', results: correct(1), placedOut: ['m9'] }), /not a module of demo/)
  assert.throws(() => recordPlacement(ctx, { topic: 'demo', results: [{ question: 'q', grade: 'fine' }] as never, placedOut: [] }), /Each placement result needs/)

  recordPlacement(ctx, { topic: 'demo', results: [{ question: 'q', grade: 'partial' }], placedOut: ['m2'] })
  assert.equal(modules()[1]!.status, 'placed-out')
})

test('course init writes the outline of a topic that has none', () => {
  const course = {
    v: 1,
    topic: 'paused',
    goal: 'Know it.',
    modules: [{ id: 'm1', title: 'Start', goal: 'Begin.', evidence: 'A lab.', reading: [], lessons: [] }],
  }

  assert.equal(courseInit(ctx, { topic: 'paused', course }), 'Course written: 1 module for Paused.')
  assert.deepEqual(loadCourse(ctx.root, 'paused'), course)
  assert.ok(existsSync(path.join(ctx.root, 'notes/paused/curriculum/learning-path.md')))
  assert.deepEqual(sync(ctx.root, { check: true }).changed, [])
})

test('course init refuses an existing outline, a missing topic and an invalid course', () => {
  const before = readFileSync(path.join(ctx.root, 'notes/demo/curriculum/course.json'), 'utf8')

  assert.throws(() => courseInit(ctx, { topic: 'demo', course: { v: 1, topic: 'demo', goal: '', modules: [] } }), /already has a course with 2 modules/)
  assert.equal(readFileSync(path.join(ctx.root, 'notes/demo/curriculum/course.json'), 'utf8'), before)
  assert.throws(() => courseInit(ctx, { topic: 'nope', course: {} }), /no topic notes\/nope\. Create it with: make topic NAME=nope/)
  assert.throws(() => courseInit(ctx, { topic: 'paused', course: { v: 1, topic: 'other', goal: '', modules: [] } }), /course outline is invalid/)
  assert.throws(() => courseInit(ctx, { topic: 'paused', course: 'nope' }), /course outline is invalid/)
  assert.equal(existsSync(path.join(ctx.root, 'notes/paused/curriculum/course.json')), false)
})

test('modules are appended, and a duplicate id is refused', () => {
  const module = { id: 'm3', title: 'Expert', goal: 'Master it.', evidence: 'A design.', reading: [], lessons: [] }

  assert.equal(courseAddModules(ctx, { topic: 'demo', modules: [module] }), 'Added 1 module to demo.')
  assert.deepEqual(
    loadCourse(ctx.root, 'demo')!.modules.map((item) => item.id),
    ['m1', 'm2', 'm3'],
  )
  assert.throws(() => courseAddModules(ctx, { topic: 'demo', modules: [module] }), /course outline is invalid/)
  assert.throws(() => courseAddModules(ctx, { topic: 'demo', modules: [] }), /at least one module/)
})

test('adding lessons to an empty module needs three to six', () => {
  assert.throws(() => courseAddLessons(ctx, { topic: 'demo', module: 'm2', lessons: lessons('a', 'b') }), /three to six lessons/)
  assert.throws(() => courseAddLessons(ctx, { topic: 'demo', module: 'm2', lessons: lessons('a', 'b', 'c', 'd', 'e', 'f', 'g') }), /three to six lessons/)
  assert.throws(() => courseAddLessons(ctx, { topic: 'demo', module: 'm9', lessons: lessons('a', 'b', 'c') }), /not a module of demo/)
  assert.throws(() => courseAddLessons(ctx, { topic: 'demo', module: 'm2', lessons: 'nope' }), /at least one lesson/)

  assert.equal(courseAddLessons(ctx, { topic: 'demo', module: 'm2', lessons: lessons('a', 'b', 'c') }), 'Added 3 lessons to "Advanced".')
  assert.deepEqual(
    loadCourse(ctx.root, 'demo')!.modules[1]!.lessons.map((lesson) => [lesson.id, lesson.note]),
    [
      ['a', 'lessons/m2/a.md'],
      ['b', 'lessons/m2/b.md'],
      ['c', 'lessons/m2/c.md'],
    ],
  )
  assert.equal(courseAddLessons(ctx, { topic: 'demo', module: 'm2', lessons: lessons('d') }), 'Added 1 lesson to "Advanced".')
  assert.deepEqual(sync(ctx.root, { check: true }).changed, [])
})

test('an invalid lesson leaves the outline as it was', () => {
  const file = path.join(ctx.root, 'notes/demo/curriculum/course.json')
  const before = readFileSync(file, 'utf8')

  assert.throws(() => courseAddLessons(ctx, { topic: 'demo', module: 'm2', lessons: [...lessons('a', 'b'), { id: 'c', title: 'C' }] }), /course outline is invalid/)
  assert.throws(() => courseAddLessons(ctx, { topic: 'demo', module: 'm2', lessons: [...lessons('a', 'b'), { ...lessons('c')[0], evidence: 'video' }] }), /course outline is invalid/)
  assert.throws(() => courseAddLessons(ctx, { topic: 'demo', module: 'm1', lessons: lessons('l2') }), /course outline is invalid/)
  assert.equal(readFileSync(file, 'utf8'), before)
})
