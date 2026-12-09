import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { loadCourse } from './course.ts'
import { appendEvent, readEvents } from './events.ts'
import { BLOCK_END, BLOCK_START, nextStep, sync } from './render.ts'
import { topicState } from './state.ts'
import { event, runCli, tempRepo } from './testing.ts'

const PAGES = [
  'notes/demo/README.md',
  'notes/demo/curriculum/learner.md',
  'notes/demo/curriculum/learning-log.md',
  'notes/demo/curriculum/learning-path.md',
]
const text = (root: string, relative: string) => readFileSync(path.join(root, relative), 'utf8')

test('sync writes the three pages and the README keys, then is idempotent', () => {
  const root = tempRepo()

  assert.deepEqual(sync(root).changed, PAGES)
  assert.deepEqual(sync(root).changed, [])

  const readme = text(root, 'notes/demo/README.md')

  assert.match(readme, /^focus: Basics: Explain what a sorted key lets a reader skip\.$/m)
  assert.match(readme, /^next: Lesson "Second lesson": core session\.$/m)
  assert.match(readme, /^concepts: Alpha, Beta$/m)
  assert.match(readme, /^# Demo$/m)
})

test('the learning path lists modules, lessons and reading', () => {
  const root = tempRepo()
  sync(root)

  const page = text(root, 'notes/demo/curriculum/learning-path.md')

  assert.ok(page.startsWith('# Demo learning path\n\n'))
  assert.match(page, /\| Basics \| Explain what a sorted key lets a reader skip\. \| .* \| In progress \(1 of 2 lessons closed\) \|/)
  assert.match(page, /\| Advanced \| .* \| Planned \|/)
  assert.match(page, /- \[x\] \[First lesson\]\(\.\.\/lessons\/m1\/l1\.md\)/)
  assert.match(page, /- \[ \] Second lesson \(planned\)/)
  assert.match(page, /Reading: \[Alpha\]\(\.\.\/concepts\/alpha\.md\)/)
  assert.match(page, /\*\*Next:\*\* Lesson "Second lesson": core session\./)
})

test('the log and the learner record come from events', () => {
  const root = tempRepo()
  appendEvent(
    root,
    event('2026-12-04', {
      kind: 'weak-spot',
      action: 'opened',
      id: 'ws-20261204-1',
      topic: 'demo',
      concept: 'Alpha',
      statement: 'Mixes up alpha and beta.',
      origin: 'warm-up',
      card: 'notes/demo/concepts/alpha.md::what-is-alpha',
    }),
  )
  appendEvent(root, event('2026-12-04', { kind: 'question', action: 'opened', id: 'q-20261204-1', topic: 'demo', text: 'Why two keys?' }))
  sync(root)

  const log = text(root, 'notes/demo/curriculum/learning-log.md')
  const learner = text(root, 'notes/demo/curriculum/learner.md')

  assert.match(log, /\| 2026-12-02 \| codex \| depth · First lesson \| 1\/1 \| Depth and check-in passed\. \| Second lesson next\. \|/)
  assert.ok(log.indexOf('| 2026-12-02 | codex') < log.indexOf('| 2026-12-01 | codex'), 'newest session first')
  assert.match(log, /\| 2026-12-02 \| \[First lesson\]\(\.\.\/lessons\/m1\/l1\.md\) \| Passed: 4 of 4 clean \|/)
  assert.match(learner, /### Open weak spots\n\n- \*\*Alpha\*\*: Mixes up alpha and beta\. \(warm-up, opened 2026-12-04/)
  assert.match(learner, /### Shaky cards\n\n- What is alpha\? \(\[Alpha\]\(\.\.\/concepts\/alpha\.md\)\)/)
  assert.match(learner, /### Exams\n\nNone\./)
  assert.match(learner, /### Open questions\n\n- Why two keys\? \(`q-20261204-1`, opened 2026-12-04\)/)
})

test('hand-written text around the block survives', () => {
  const root = tempRepo()
  const file = path.join(root, 'notes/demo/curriculum/learning-path.md')

  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, `# Path\n\nMine above.\n\n${BLOCK_START}\nold\n${BLOCK_END}\n\nMine below.\n`)
  sync(root)

  const page = readFileSync(file, 'utf8')

  assert.ok(page.startsWith('# Path\n\nMine above.\n\n'))
  assert.ok(page.endsWith('\n\nMine below.\n'))
  assert.ok(!page.includes('\nold\n'))
})

test('a page without markers gets the block appended', () => {
  const root = tempRepo()
  const file = path.join(root, 'notes/demo/curriculum/learning-log.md')

  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, '# Log\n\nHand-written history.\n')
  sync(root)

  const page = readFileSync(file, 'utf8')

  assert.ok(page.startsWith('# Log\n\nHand-written history.\n\n<!-- tutor:start'))
  assert.deepEqual(sync(root).changed, [])
})

test('check mode reports stale pages and writes nothing', () => {
  const root = tempRepo()
  sync(root)
  appendEvent(root, event('2026-12-04', { kind: 'lesson', topic: 'demo', lesson: 'm1/l2', action: 'opened' }))

  const before = text(root, 'notes/demo/README.md')

  assert.ok(sync(root, { check: true }).changed.includes('notes/demo/README.md'))
  assert.equal(text(root, 'notes/demo/README.md'), before)
})

test('pipes and newlines in free text do not break tables', () => {
  const root = tempRepo()
  appendEvent(root, event('2026-12-04', { kind: 'session-start', id: 's3', type: 'review', topic: 'demo' }))
  appendEvent(root, event('2026-12-04', { kind: 'session-end', id: 's3', summary: 'a | b\nc', handoff: 'd' }, { time: '10:20:00' }))
  sync(root)

  const row = text(root, 'notes/demo/curriculum/learning-log.md')
    .split('\n')
    .find((line) => line.includes('a \\| b c'))

  assert.ok(row)
  assert.equal(row.split(/(?<!\\)\|/).length, 8)
})

test('the same files come out in any time zone', () => {
  const here = tempRepo()
  const there = tempRepo()
  const previous = process.env.TZ

  sync(here)
  process.env.TZ = 'Asia/Tokyo'

  try {
    sync(there)
  } finally {
    process.env.TZ = previous
  }

  for (const page of PAGES) {
    assert.equal(text(there, page), text(here, page), page)
  }
})

test('topics without a course are left alone', () => {
  const root = tempRepo()
  const before = text(root, 'notes/paused/README.md')

  sync(root)

  assert.equal(text(root, 'notes/paused/README.md'), before)
})

test('the next step follows the lesson and module state', () => {
  const root = tempRepo()
  const course = loadCourse(root, 'demo')!
  const base = readEvents(root).events
  const lesson = (ref: string, action: string) => event('2026-12-04', { kind: 'lesson', topic: 'demo', lesson: ref, action } as never)
  const step = (...extra: ReturnType<typeof lesson>[]) => nextStep(course, topicState(course, [...base, ...extra]))
  const exam = (part: 'lab' | 'interview') => event('2026-12-05', { kind: 'exam', topic: 'demo', module: 'm1', part, pass: true })

  assert.equal(step(lesson('m1/l2', 'opened')), 'Finish lesson "Second lesson": core session.')
  assert.equal(step(lesson('m1/l2', 'opened'), lesson('m1/l2', 'core-done')), 'Finish lesson "Second lesson": depth session.')
  assert.equal(step(lesson('m1/l2', 'opened'), lesson('m1/l2', 'depth-done')), 'Check-in for lesson "Second lesson".')
  assert.equal(step(lesson('m1/l2', 'opened'), lesson('m1/l2', 'closed')), 'Exam for module "Basics": lab.')
  assert.equal(step(lesson('m1/l2', 'opened'), lesson('m1/l2', 'closed'), exam('lab')), 'Exam for module "Basics": interview.')
  assert.equal(step(lesson('m1/l2', 'opened'), lesson('m1/l2', 'closed'), exam('lab'), exam('interview')), 'Module entry for "Advanced".')
  assert.equal(nextStep({ v: 1, topic: 'demo', goal: '', modules: [] }, topicState({ v: 1, topic: 'demo', goal: '', modules: [] }, [])), 'Placement quiz and syllabus.')
})

test('./tutor sync --check exits 1 when a page is stale', async () => {
  const root = tempRepo()

  assert.equal((await runCli(root, ['sync', '--check'])).code, 1)
  assert.equal((await runCli(root, ['sync'])).code, 0)

  const clean = await runCli(root, ['sync', '--check'])

  assert.equal(clean.code, 0)
  assert.match(clean.out, /up to date/)
})
