import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, test } from 'node:test'

import { checkRepository } from './check.ts'
import { checkIn, CommandError, lessonAbandon, lessonClose, lessonLand, lessonOpen, lessonPhase, sessionEnd, sessionStart, type Context } from './commands.ts'
import { loadCourse } from './course.ts'
import { LOG_PATH, readEvents, type CheckInResult } from './events.ts'
import { lessonBranch } from './git.ts'
import { sync } from './render.ts'
import { topicState } from './state.ts'
import { completeLesson, noGit, recordingRun, tempRepo } from './testing.ts'

const now = new Date('2026-12-04T10:00:00Z')
const NOTE = 'notes/demo/lessons/m1/l2.md'
const answer = (grade: CheckInResult['grade'], hint = false): CheckInResult => ({ question: `Question ${grade}?`, grade, hint })
const fourCorrect = [answer('correct'), answer('correct'), answer('correct'), answer('correct')]

let ctx: Context

beforeEach(() => {
  ctx = { root: tempRepo(), now, run: noGit, git: false, agent: 'claude' }
})

function lesson(ref = 'm1/l2') {
  const state = topicState(loadCourse(ctx.root, 'demo')!, readEvents(ctx.root).events)

  return { module: state.modules[0]!, lesson: state.modules.flatMap((module) => module.lessons).find((item) => item.ref === ref)! }
}

function log(): string {
  return readFileSync(path.join(ctx.root, LOG_PATH), 'utf8')
}

/** Brings `m1/l2` to the point where only the note and the close are missing. */
function throughCheckIn(context: Context = ctx, results: CheckInResult[] = fourCorrect): void {
  lessonOpen(context, { topic: 'demo', ref: 'm1/l2' })
  lessonPhase(context, { phase: 'core' })
  lessonPhase(context, { phase: 'depth' })
  checkIn(context, { results })
}

test('a full lesson: open, core, depth, check-in, close', () => {
  assert.match(lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' }), /Lesson opened: Second lesson\.\nNote: notes\/demo\/lessons\/m1\/l2\.md \(from the template\)/)

  const note = readFileSync(path.join(ctx.root, NOTE), 'utf8')

  assert.match(note, /^---\ndate: 2026-12-04\nconcepts:\nlesson: m1\/l2\n---\n\n# Second lesson\n/)
  assert.equal(lesson().lesson.status, 'open')

  assert.match(lessonPhase(ctx, { phase: 'core' }), /depth session is next/)
  assert.match(lessonPhase(ctx, { phase: 'depth' }), /check-in is next/)
  assert.match(checkIn(ctx, { results: fourCorrect }), /Check-in passed: 4 of 4 clean/)

  completeLesson(ctx.root, 'demo', 'm1/l2', 'Second lesson')
  assert.match(lessonClose(ctx), /Lesson closed: Second lesson\./)

  assert.equal(lesson().lesson.status, 'closed')
  assert.equal(lesson().module.status, 'awaiting-exam')
  assert.deepEqual(sync(ctx.root, { check: true }).changed, [])
  assert.deepEqual(
    checkRepository(ctx.root).filter((problem) => problem.level === 'error'),
    [],
  )
})

test('opening keeps a note that already exists', () => {
  completeLesson(ctx.root, 'demo', 'm1/l2', 'Second lesson')

  const before = readFileSync(path.join(ctx.root, NOTE), 'utf8')

  assert.doesNotMatch(lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' }), /from the template/)
  assert.equal(readFileSync(path.join(ctx.root, NOTE), 'utf8'), before)
})

test('transitions out of order are refused', () => {
  assert.throws(() => lessonPhase(ctx, { phase: 'core' }), /no lesson is open/i)
  assert.throws(() => checkIn(ctx, { results: fourCorrect }), /no lesson is open/i)
  assert.throws(() => lessonClose(ctx), /no lesson is open/i)
  assert.throws(() => lessonAbandon(ctx), /no lesson is open/i)

  lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' })

  assert.throws(() => lessonPhase(ctx, { phase: 'depth' }), /core/)
  assert.throws(() => lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' }), /already open/)
  assert.throws(() => checkIn(ctx, { results: fourCorrect }), /depth/)
  assert.throws(() => lessonClose(ctx), /core phase, the depth phase and a passed check-in/)

  lessonPhase(ctx, { phase: 'core' })

  assert.throws(() => lessonPhase(ctx, { phase: 'core' }), /already recorded/)
})

test('only a planned lesson of the course opens', () => {
  assert.throws(() => lessonOpen(ctx, { topic: 'demo', ref: 'm1/l1' }), /already closed/)
  assert.throws(() => lessonOpen(ctx, { topic: 'demo', ref: 'm1/nope' }), /not a lesson of demo/)
  assert.throws(() => lessonOpen(ctx, { topic: 'paused', ref: 'm1/l1' }), /no valid course/)
  assert.equal(existsSync(path.join(ctx.root, NOTE)), false)
})

test('who opens a lesson comes from the open session', () => {
  const anonymous: Context = { root: ctx.root, now, run: noGit, git: false }

  assert.throws(() => lessonOpen(anonymous, { topic: 'demo', ref: 'm1/l2' }), /No session is open/)
  assert.equal(existsSync(path.join(ctx.root, NOTE)), false)

  sessionStart(anonymous, { by: 'hermes', type: 'core', topic: 'demo', lesson: 'm1/l2' })
  lessonOpen(anonymous, { topic: 'demo', ref: 'm1/l2' })

  assert.equal(readEvents(ctx.root).events.at(-1)!.by, 'hermes')
})

test('a check-in takes four to six well-formed results', () => {
  lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' })
  lessonPhase(ctx, { phase: 'core' })
  lessonPhase(ctx, { phase: 'depth' })

  const before = log()

  assert.throws(() => checkIn(ctx, { results: fourCorrect.slice(0, 3) }), /four to six/)
  assert.throws(() => checkIn(ctx, { results: [...fourCorrect, ...fourCorrect] }), /four to six/)
  assert.throws(() => checkIn(ctx, { results: [{ question: 'q', grade: 'good' }] as never }), /"grade": "correct" \| "partial" \| "wrong"/)
  assert.throws(() => checkIn(ctx, { results: 'nope' as never }), /Each check-in result needs/)
  assert.equal(log(), before)
})

test('close is refused without a passing check-in', () => {
  lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' })
  lessonPhase(ctx, { phase: 'core' })
  lessonPhase(ctx, { phase: 'depth' })
  completeLesson(ctx.root, 'demo', 'm1/l2', 'Second lesson')

  assert.throws(() => lessonClose(ctx), /no passed check-in: a lesson closes only through the gate/)
})

test('a failed check-in is recorded and close stays refused, until a retry passes', () => {
  lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' })
  lessonPhase(ctx, { phase: 'core' })
  lessonPhase(ctx, { phase: 'depth' })

  const message = checkIn(ctx, { results: [answer('correct'), answer('partial'), answer('correct', true), answer('wrong')] })

  assert.match(message, /Check-in failed: 1 of 4 clean/)
  assert.match(message, /- Question partial\? \(partial\)\n- Question correct\? \(hinted\)\n- Question wrong\? \(wrong\)/)
  assert.deepEqual(lesson().lesson.checkIn?.pass, false)

  completeLesson(ctx.root, 'demo', 'm1/l2', 'Second lesson')
  assert.throws(() => lessonClose(ctx), /the last one failed/)

  checkIn(ctx, { results: [answer('correct'), answer('partial'), answer('correct'), answer('correct')] })
  lessonClose(ctx)
  assert.equal(lesson().lesson.status, 'closed')
})

test('close is refused while the note is incomplete, and names what is missing', () => {
  throughCheckIn()

  const before = log()

  assert.throws(
    () => lessonClose(ctx),
    (error: unknown) =>
      error instanceof Error &&
      /notes\/demo\/lessons\/m1\/l2\.md is not complete/.test(error.message) &&
      /summary/.test(error.message) &&
      /recall/.test(error.message) &&
      /My prediction/.test(error.message),
  )
  assert.equal(log(), before)
  assert.equal(lesson().lesson.status, 'depth-done')
})

test('abandon returns the lesson to planned, and it can be opened again', () => {
  throughCheckIn()

  assert.match(lessonAbandon(ctx), /Second lesson is planned again/)
  assert.equal(lesson().lesson.status, 'planned')
  assert.equal(lesson().lesson.checkIn, undefined)
  assert.deepEqual(sync(ctx.root, { check: true }).changed, [])

  lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' })
  assert.equal(lesson().lesson.status, 'open')
})

/** A runner for a clean repository on `branch`, where something is always staged. */
function gitRun(branch: { name: string }, answer: (line: string) => { code: number; stdout?: string; stderr?: string } | undefined = () => undefined) {
  return recordingRun((line) => {
    const custom = answer(line)

    if (custom !== undefined) {
      return custom
    }

    if (line.startsWith('git switch -c ')) {
      branch.name = line.slice('git switch -c '.length)
    } else if (line.startsWith('git switch ')) {
      branch.name = line.slice('git switch '.length)
    }

    // No branch exists besides the current one, unless a test answers otherwise.
    if (line.startsWith('git rev-parse --verify')) {
      return { code: 1 }
    }

    return line === 'git branch --show-current' ? { stdout: `${branch.name}\n` } : line === 'git diff --cached --quiet' ? { code: 1 } : undefined
  })
}

test('git flow runs the expected commands', () => {
  const branch = { name: 'main' }
  const { calls, run } = gitRun(branch, (line) => (line.startsWith('gh pr create') ? { code: 0, stdout: 'https://example.com/pull/7\n' } : undefined))
  const git: Context = { ...ctx, run, git: true }

  assert.equal(lessonBranch('demo', 'm1/l2'), 'lesson/demo-l2')
  assert.match(lessonOpen(git, { topic: 'demo', ref: 'm1/l2' }), /Branch: lesson\/demo-l2/)
  assert.deepEqual(calls, [
    'git branch --show-current',
    'git switch main',
    'git pull --ff-only',
    'git rev-parse --verify --quiet refs/heads/lesson/demo-l2',
    'git rev-parse --verify --quiet refs/remotes/origin/lesson/demo-l2',
    'git switch -c lesson/demo-l2',
  ])

  lessonPhase(git, { phase: 'core' })
  lessonPhase(git, { phase: 'depth' })
  checkIn(git, { results: fourCorrect })
  completeLesson(ctx.root, 'demo', 'm1/l2', 'Second lesson')
  calls.length = 0

  const message = lessonClose(git)

  assert.deepEqual(calls, [
    'git add -- notes',
    'git diff --cached --quiet',
    'git commit -m docs(demo): add second lesson lesson',
    'git push -u origin HEAD',
    'gh pr create --base main --title docs(demo): add second lesson lesson --body Lesson m1/l2: Key column order decides which filters skip data.',
    'git branch --show-current',
    'git push -u origin HEAD',
    'gh pr checks --watch --fail-fast',
    'gh pr merge --squash --delete-branch',
    'git switch main',
    'git pull --ff-only',
  ])
  assert.match(message, /Pull request: https:\/\/example\.com\/pull\/7\nLesson landed: lesson\/demo-l2 is merged into main\./)
})

test('a lesson does not open from an unmerged lesson branch', () => {
  const { run } = gitRun({ name: 'lesson/demo-l1' })

  assert.throws(() => lessonOpen({ ...ctx, run, git: true }, { topic: 'demo', ref: 'm1/l2' }), /lesson\/demo-l1, a lesson that has not landed\. Run \.\/tutor lesson land first/)
  assert.equal(existsSync(path.join(ctx.root, NOTE)), false)
  assert.equal(lesson().lesson.status, 'planned')
})

test('a failed pull warns and the lesson still opens', () => {
  const { run } = gitRun({ name: 'main' }, (line) => (line === 'git pull --ff-only' ? { code: 1 } : undefined))

  assert.match(lessonOpen({ ...ctx, run, git: true }, { topic: 'demo', ref: 'm1/l2' }), /Warning: git pull --ff-only failed/)
  assert.equal(lesson().lesson.status, 'open')
})

test('land leaves the branch when checks fail, and session end tries again', () => {
  const branch = { name: 'main' }
  let green = false
  const { calls, run } = gitRun(branch, (line) => (line.startsWith('gh pr checks') && !green ? { code: 1, stderr: 'X  validate  fail' } : undefined))
  const git: Context = { ...ctx, run, git: true }

  sessionStart(git, { by: 'claude', type: 'check-in', topic: 'demo', lesson: 'm1/l2' })
  throughCheckIn(git)
  completeLesson(ctx.root, 'demo', 'm1/l2', 'Second lesson')

  const message = lessonClose(git)

  assert.match(message, /checks did not pass:\nX {2}validate {2}fail\nThe tree stays on lesson\/demo-l2\. Fix what failed there, then run \.\/tutor lesson land\./)
  assert.equal(calls.some((line) => line.startsWith('gh pr merge')), false)
  assert.equal(branch.name, 'lesson/demo-l2')
  assert.equal(lessonLand(git).landed, false)

  green = true
  calls.length = 0

  assert.match(sessionEnd(git, { summary: 'Closed.', handoff: '' }), /Lesson landed: lesson\/demo-l2 is merged into main\./)
  assert.ok(calls.indexOf('git commit -m docs(demo): check-in session, Second lesson') < calls.indexOf('gh pr merge --squash --delete-branch'))
  assert.equal(branch.name, 'main')
})

test('land waits for checks to appear, and does nothing off a lesson branch', () => {
  let polls = 0
  const waits: number[] = []
  const { calls, run } = gitRun({ name: 'lesson/demo-l2' }, (line) => {
    if (line.startsWith('gh pr checks')) {
      polls += 1
      return polls < 3 ? { code: 1, stderr: "no checks reported on the 'lesson/demo-l2' branch" } : { code: 0 }
    }

    return undefined
  })

  assert.equal(lessonLand({ ...ctx, run, git: true, sleep: (milliseconds) => waits.push(milliseconds) }).landed, true)
  assert.equal(calls.filter((line) => line.startsWith('gh pr checks')).length, 3)
  assert.equal(waits.length, 2)

  const onMain = gitRun({ name: 'main' })

  assert.deepEqual(lessonLand({ ...ctx, run: onMain.run, git: true }), { landed: false, message: 'Not on a lesson branch (on main): nothing to land.' })
  assert.equal(lessonLand(ctx).landed, false)
})

test('abandon with git moves the record to main and leaves the note on the branch', () => {
  const branch = { name: 'main' }
  const { calls, run } = gitRun(branch)
  const git: Context = { ...ctx, run, git: true }

  lessonOpen(git, { topic: 'demo', ref: 'm1/l2' })
  calls.length = 0

  const message = lessonAbandon(git)

  assert.deepEqual(
    calls.filter((line) => !line.startsWith('git add') && !line.startsWith('git diff') && line !== 'git branch --show-current'),
    [
      'git commit -m chore(demo): abandon lesson m1/l2',
      'git push -u origin HEAD',
      'git switch main',
      'git checkout lesson/demo-l2 -- notes/progress.jsonl',
      'git commit -m chore(progress): abandon lesson m1/l2',
      'git push -u origin HEAD',
    ],
  )
  assert.match(message, /The note and lab stay on lesson\/demo-l2\./)
})

/** A repository where the branch of lesson m1/l2 is left from an abandoned attempt and the tree has uncommitted changes. */
function leftoverBranch(answer: (line: string) => { code: number; stdout?: string; stderr?: string } | undefined = () => undefined) {
  return gitRun({ name: 'main' }, (line) => {
    const custom = answer(line)

    if (custom !== undefined) {
      return custom
    }

    if (line === 'git rev-parse --verify --quiet refs/heads/lesson/demo-l2') {
      return { code: 0 }
    }

    return line === 'git status --porcelain --untracked-files=no' ? { code: 0, stdout: ' M notes/progress.jsonl\n' } : undefined
  })
}

test('opening a lesson whose branch is left from an abandoned attempt resumes that branch', () => {
  const { calls, run } = leftoverBranch()
  const message = lessonOpen({ ...ctx, run, git: true }, { topic: 'demo', ref: 'm1/l2' })

  assert.deepEqual(calls, [
    'git branch --show-current',
    'git switch main',
    'git pull --ff-only',
    'git rev-parse --verify --quiet refs/heads/lesson/demo-l2',
    // This session's start is not committed yet: it travels in a stash.
    'git status --porcelain --untracked-files=no',
    'git stash push -m tutor: before resuming lesson/demo-l2',
    'git switch lesson/demo-l2',
    // Where both sides changed the same lines, main wins: it holds the later record.
    'git merge --no-edit -X theirs main',
    'git stash pop',
  ])
  assert.match(message, /Branch: lesson\/demo-l2 \(resumed, with main merged in\)/)
  assert.equal(lesson().lesson.status, 'open')
})

test('a clean tree is not stashed, and a branch known only on the remote is resumed too', () => {
  const { calls, run } = gitRun({ name: 'main' }, (line) =>
    line === 'git rev-parse --verify --quiet refs/remotes/origin/lesson/demo-l2' ? { code: 0 } : undefined,
  )

  lessonOpen({ ...ctx, run, git: true }, { topic: 'demo', ref: 'm1/l2' })

  assert.deepEqual(calls.slice(3), [
    'git rev-parse --verify --quiet refs/heads/lesson/demo-l2',
    'git rev-parse --verify --quiet refs/remotes/origin/lesson/demo-l2',
    'git status --porcelain --untracked-files=no',
    'git switch lesson/demo-l2',
    'git merge --no-edit -X theirs main',
  ])
})

test('when main does not merge into the leftover branch, the tree goes back to main and nothing is recorded', () => {
  const { calls, run } = leftoverBranch((line) => (line.startsWith('git merge --no-edit') ? { code: 1, stderr: 'CONFLICT (content): notes/demo/labs/sql/l2.sql' } : undefined))

  assert.throws(
    () => lessonOpen({ ...ctx, run, git: true }, { topic: 'demo', ref: 'm1/l2' }),
    (error: unknown) =>
      error instanceof CommandError &&
      /lesson\/demo-l2 is left from an earlier attempt and main does not merge into it/.test(error.message) &&
      /CONFLICT \(content\): notes\/demo\/labs\/sql\/l2\.sql/.test(error.message),
  )
  assert.deepEqual(calls.slice(-4), ['git merge --no-edit -X theirs main', 'git merge --abort', 'git switch main', 'git stash pop'])
  assert.equal(lesson().lesson.status, 'planned')
})

test('a lesson can be opened from its own branch, as after a resume that was finished by hand', () => {
  const { calls, run } = gitRun({ name: 'lesson/demo-l2' })
  const message = lessonOpen({ ...ctx, run, git: true }, { topic: 'demo', ref: 'm1/l2' })

  assert.deepEqual(calls, ['git branch --show-current'])
  assert.match(message, /Branch: lesson\/demo-l2/)

})

test('the branch of another lesson still blocks an open', () => {
  assert.throws(
    () => lessonOpen({ ...ctx, run: gitRun({ name: 'lesson/demo-l9' }).run, git: true }, { topic: 'demo', ref: 'm1/l2' }),
    /The tree is on lesson\/demo-l9, a lesson that has not landed/,
  )
  assert.equal(lesson().lesson.status, 'planned')
})
