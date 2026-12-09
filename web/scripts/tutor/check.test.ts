import assert from 'node:assert/strict'
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { checkRepository, type Problem } from './check.ts'
import { coursePath } from './course.ts'
import { appendEvent, LOG_PATH, type TutorEvent } from './events.ts'
import { sync } from './render.ts'
import { event, runCli, tempRepo } from './testing.ts'

const L1 = 'notes/demo/lessons/m1/l1.md'

/** A synced fixture with one thing changed, then synced again so staleness is not what the test sees. */
function broken(change: (root: string) => void, options: { resync?: boolean } = {}): Problem[] {
  const root = tempRepo()
  sync(root)
  change(root)

  if (options.resync !== false) {
    try {
      sync(root)
    } catch {
      // A change that breaks loading leaves the pages as they were.
    }
  }

  return checkRepository(root)
}

function edit(root: string, relative: string, replace: (content: string) => string): void {
  const file = path.join(root, relative)
  writeFileSync(file, replace(readFileSync(file, 'utf8')))
}

const errors = (problems: Problem[]) => problems.filter((problem) => problem.level === 'error')
const lesson = (ref: string, action: string, extra: object = {}): TutorEvent =>
  event('2026-12-04', { kind: 'lesson', topic: 'demo', lesson: ref, action, ...extra } as never)

test('the fixture is clean after sync', () => {
  assert.deepEqual(broken(() => {}), [])
})

test('a broken log line fails the check with its line number', () => {
  const problems = broken((root) => appendFileSync(path.join(root, LOG_PATH), '{"v":1,\n'))

  assert.equal(errors(problems).length, 1)
  assert.match(problems[0]!.message, /notes\/progress\.jsonl line 12: not valid JSON/)
})

test('an invalid course file is an error', () => {
  const problems = broken((root) => edit(root, coursePath('demo'), (content) => content.replace('"evidence": "sql"', '"evidence": "video"')))

  assert.match(errors(problems)[0]!.message, /course\.json is invalid[\s\S]*video/)
})

test('an event that names an unknown lesson, module or topic is an error', () => {
  const problems = broken((root) => {
    appendEvent(root, lesson('m1/nope', 'opened'))
    appendEvent(root, event('2026-12-04', { kind: 'exam', topic: 'demo', module: 'zz', part: 'lab', pass: true }))
    appendEvent(root, event('2026-12-04', { kind: 'question', action: 'opened', id: 'q-20261204-1', topic: 'ghost', text: 'Why?' }))
  })

  assert.deepEqual(
    errors(problems).map((problem) => problem.message.replace(/^.* names /, '')),
    ['unknown lesson "m1/nope" of demo', 'unknown module "zz" of demo', 'unknown topic "ghost"'],
  )
})

test('a lesson closed without a passing check-in is an error', () => {
  const problems = broken((root) => {
    appendEvent(root, lesson('m1/l2', 'opened'))
    appendEvent(root, lesson('m1/l2', 'closed'))
    writeFileSync(path.join(root, 'notes/demo/lessons/m1/l2.md'), readFileSync(path.join(root, L1), 'utf8').replace('lesson: m1/l1', 'lesson: m1/l2'))
  })

  assert.deepEqual(
    errors(problems).map((problem) => problem.message),
    ['lesson demo m1/l2 was closed on 2026-12-04 without a passing check-in'],
  )
})

test('an open lesson without its note is an error', () => {
  const problems = broken((root) => appendEvent(root, lesson('m1/l2', 'opened')))

  assert.deepEqual(
    errors(problems).map((problem) => [problem.file, problem.message]),
    [['notes/demo/lessons/m1/l2.md', 'lesson m1/l2 is open but its note does not exist']],
  )
})

test('a stray note under lessons/ is an error', () => {
  const problems = broken((root) => {
    mkdirSync(path.join(root, 'notes/demo/lessons/extra'), { recursive: true })
    writeFileSync(path.join(root, 'notes/demo/lessons/extra/stray.md'), '---\ndate: 2026-12-04\nconcepts: Beta\n---\n\n# Stray\n')
  })

  assert.deepEqual(
    errors(problems).map((problem) => problem.file),
    ['notes/demo/lessons/extra/stray.md'],
  )
  assert.match(errors(problems)[0]!.message, /not a lesson of the course/)
})

test('a lesson note that names another lesson is an error', () => {
  const problems = broken((root) => edit(root, L1, (content) => content.replace('lesson: m1/l1', 'lesson: m1/l9')))

  assert.match(errors(problems)[0]!.message, /frontmatter says lesson: m1\/l9, the course says m1\/l1/)
})

test('a card without a reference answer is an error, in any note', () => {
  const problems = broken((root) => edit(root, 'notes/demo/concepts/alpha.md', (content) => content.replace('  - The first idea of the demo topic.\n', '')))

  assert.deepEqual(
    errors(problems).map((problem) => [problem.file, problem.message]),
    [['notes/demo/concepts/alpha.md', '1 card has no reference answer, first: "What is alpha?"']],
  )
})

const closedLessonCases: [string, (content: string) => string, RegExp][] = [
  ['summary', (content) => content.replace(/^> A sorted key.*$/m, '> _Summary: the learner writes this at lesson close._'), /no opening summary/],
  ['recall cards', (content) => content.replace(/- When is a sorted key useless\?\n {2}- .*\n/, ''), /2 recall cards .* needs 3/],
  ['interview cards', (content) => content.replace(/- What breaks when the key has too many columns\?\n {2}- .*\n/, ''), /1 interview cards .* needs 2/],
  ['lab link', (content) => content.replace('(../../labs/sql/01-l1.sql)', '(../../labs/sql/missing.sql)'), /no link to a runnable lab file/],
  ['source link', (content) => content.replace('- [Demo source](https://example.com/sorted-keys)', '- The docs.'), /no link under "Sources"/],
  ['prediction', (content) => content.replace('It reads the whole table.\n', ''), /nothing under "My prediction"/],
  ['check-in answers', (content) => content.replace(/\| What does the key skip\? .*\n/, ''), /no answers in the "Check-in" table/],
]

for (const [name, change, expected] of closedLessonCases) {
  test(`a closed lesson without its ${name} is an error`, () => {
    const found = errors(broken((root) => edit(root, L1, change)))

    assert.equal(found.length, 1, JSON.stringify(found))
    assert.equal(found[0]!.file, L1)
    assert.match(found[0]!.message, expected)
  })
}

test('a design lesson needs an artefact under labs/design', () => {
  const problems = broken((root) => edit(root, coursePath('demo'), (content) => content.replace('"evidence": "sql"', '"evidence": "design"')))

  assert.match(errors(problems)[0]!.message, /no link to a design artefact under notes\/demo\/labs\/design\//)
})

test('a legacy lesson needs cards and a lab link but no prediction or check-in answers', () => {
  const legacy = (root: string) => {
    appendEvent(root, lesson('m1/l2', 'opened', { legacy: true }))
    appendEvent(root, lesson('m1/l2', 'closed', { legacy: true }))
    writeFileSync(
      path.join(root, 'notes/demo/lessons/m1/l2.md'),
      readFileSync(path.join(root, L1), 'utf8')
        .replace('lesson: m1/l1', 'lesson: m1/l2')
        .replace('It reads the whole table.\n', '')
        .replace(/\| What does the key skip\? .*\n/, ''),
    )
  }

  assert.deepEqual(broken(legacy), [])

  const withoutLab = broken((root) => {
    legacy(root)
    edit(root, 'notes/demo/lessons/m1/l2.md', (content) => content.replace('(../../labs/sql/01-l1.sql)', '(nowhere.sql)'))
  })

  assert.match(errors(withoutLab)[0]!.message, /no link to a runnable lab file/)
})

test('stale generated pages are an error', () => {
  const problems = broken((root) => appendEvent(root, event('2026-12-04', { kind: 'question', action: 'opened', id: 'q-20261204-1', topic: 'demo', text: 'Why?' })), {
    resync: false,
  })

  assert.deepEqual(
    errors(problems).map((problem) => [problem.file, problem.message]),
    [['notes/demo/curriculum/learner.md', 'generated content is stale: run ./tutor sync']],
  )
})

test('a review of a card that no longer exists only warns', () => {
  const problems = broken((root) =>
    appendEvent(root, event('2026-12-04', { kind: 'review', card: 'notes/demo/concepts/alpha.md::gone', outcome: 'success' }, { by: 'web' })),
  )

  assert.deepEqual(
    problems.map((problem) => problem.level),
    ['warning'],
  )
  assert.match(problems[0]!.message, /notes\/demo\/concepts\/alpha\.md::gone/)
})

test('notes the parser rejects fail the check without a flood of card warnings', () => {
  const problems = broken((root) => rmSync(path.join(root, 'notes/paused/README.md')))

  assert.equal(problems.filter((problem) => problem.level === 'warning').length, 0)
  assert.match(errors(problems)[0]!.message, /Missing topic README: notes\/paused\/README\.md/)
})

test('./tutor check exits 1 on errors and 0 with warnings only', async () => {
  const root = tempRepo()

  const stale = await runCli(root, ['check'])

  assert.equal(stale.code, 1)
  assert.match(stale.err, /4 errors\./)

  sync(root)
  appendEvent(root, event('2026-12-04', { kind: 'review', card: 'notes/demo/concepts/alpha.md::gone', outcome: 'success' }, { by: 'web' }))
  sync(root)

  const warned = await runCli(root, ['check'])

  assert.equal(warned.code, 0)
  assert.match(warned.out, /^warning: notes\/progress\.jsonl: .*\n\nTutor check passed\.\n$/)
})
