import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, test } from 'node:test'

import { collectCards } from './cards.ts'
import { CommandError, listCards, openSession, recordReview, sessionEnd, sessionStart, undoReview, type Context } from './commands.ts'
import { LOG_PATH, readEvents } from './events.ts'
import { sync } from './render.ts'
import { reviewsFrom, sessions } from './state.ts'
import { noGit, recordingRun, tempRepo } from './testing.ts'

const now = new Date('2026-12-04T10:00:00Z')
const later = new Date('2026-12-04T10:30:00Z')
const ALPHA = 'notes/demo/concepts/alpha.md::what-is-alpha'

let ctx: Context

beforeEach(() => {
  ctx = { root: tempRepo(), now, run: noGit, git: false }
})

function log(): string {
  return readFileSync(path.join(ctx.root, LOG_PATH), 'utf8')
}

test('a session records start, reviews and end, then syncs', () => {
  sessionStart(ctx, { by: 'claude', type: 'review' })

  const card = collectCards(ctx.root).cards[0]!.id

  assert.match(recordReview(ctx, { card, outcome: 'success' }), /Recorded success\. Next review: 2026-12-\d\d/)
  assert.match(sessionEnd({ ...ctx, now: later }, { summary: 'Reviewed.', handoff: 'Nothing.' }), /Session ended after 30 minutes\./)

  const last = sessions(readEvents(ctx.root).events).at(-1)!

  assert.deepEqual([last.by, last.type, last.closed, last.warmup, last.minutes], ['claude', 'review', true, { asked: 1, success: 1 }, 30])
  assert.deepEqual(sync(ctx.root, { check: true }).changed, [])
})

test('starting over an unclosed session closes the old one as not closed', () => {
  sessionStart(ctx, { by: 'codex', type: 'review' })

  const message = sessionStart({ ...ctx, now: later }, { by: 'claude', type: 'review' })
  const [, , old, fresh] = sessions(readEvents(ctx.root).events)

  assert.match(message, /never ended/)
  assert.equal(old!.summary, '(not closed)')
  assert.equal(old!.closed, true)
  assert.equal(fresh!.closed, false)
  assert.equal(openSession(readEvents(ctx.root).events)!.by, 'claude')
})

test('two sessions started in the same second get different ids', () => {
  sessionStart(ctx, { by: 'codex', type: 'review' })
  sessionStart(ctx, { by: 'claude', type: 'review' })

  const ids = sessions(readEvents(ctx.root).events).map((session) => session.id)

  assert.equal(new Set(ids).size, ids.length)
})

test('only a teaching agent starts a session', () => {
  assert.throws(() => sessionStart(ctx, { by: 'web', type: 'review' }), /claude, codex, hermes/)
  assert.throws(() => sessionStart(ctx, { by: 'retrofit', type: 'review' }), CommandError)
})

test('a session names only topics, lessons and modules that exist', () => {
  assert.throws(() => sessionStart(ctx, { by: 'claude', type: 'core', topic: 'nope' }), /Unknown topic "nope"/)
  assert.throws(() => sessionStart(ctx, { by: 'claude', type: 'core', topic: 'demo', lesson: 'm1/nope' }), /not a lesson of demo\. Lessons: m1\/l1, m1\/l2/)
  assert.throws(() => sessionStart(ctx, { by: 'claude', type: 'exam', topic: 'demo', module: 'm9' }), /not a module of demo/)
  assert.throws(() => sessionStart(ctx, { by: 'claude', type: 'core', lesson: 'm1/l2' }), /need --topic/)
  assert.equal(openSession(readEvents(ctx.root).events), undefined)
})

test('an unknown card is refused with suggestions', () => {
  assert.throws(
    () => recordReview(ctx, { card: 'notes/demo/concepts/alpha.md::nope', outcome: 'success', by: 'claude' }),
    (error: unknown) => error instanceof CommandError && /- notes\/demo\/concepts\/alpha\.md::/.test(error.message),
  )
})

test('a review outside a session needs --by', () => {
  const before = log()

  assert.throws(() => recordReview(ctx, { card: ALPHA, outcome: 'success' }), /pass --by/)
  assert.equal(log(), before)

  recordReview(ctx, { card: ALPHA, outcome: 'success', by: 'web' })
  assert.equal(reviewsFrom(readEvents(ctx.root).events).at(-1)!.cardId, ALPHA)
})

test('ending with no open session is an error', () => {
  assert.throws(() => sessionEnd(ctx, { summary: 'x', handoff: '' }), /No session is open/)
})

test('a session cannot end without a summary', () => {
  sessionStart(ctx, { by: 'claude', type: 'review' })

  assert.throws(() => sessionEnd(ctx, { summary: '  ', handoff: '' }), /--summary/)
  assert.notEqual(openSession(readEvents(ctx.root).events), undefined)
})

test('free text with quotes, newlines and pipes survives the log and the generated pages', () => {
  const summary = 'He said "it reads | all rows".\nThen measured: 1 | 2.'

  sessionStart(ctx, { by: 'claude', type: 'review' })
  sessionEnd(ctx, { summary, handoff: 'Line one.\nLine "two" | three.' })

  const { events, problems } = readEvents(ctx.root)
  const page = readFileSync(path.join(ctx.root, 'notes/demo/curriculum/learning-log.md'), 'utf8')

  assert.deepEqual(problems, [])
  assert.equal(sessions(events).at(-1)!.summary, summary)
  assert.equal(log().trimEnd().split('\n').length, events.length)
  assert.doesNotMatch(page, /\| all rows"\.\n/)
})

test('a summary that looks like a credential is refused', () => {
  sessionStart(ctx, { by: 'claude', type: 'review' })

  assert.throws(() => sessionEnd(ctx, { summary: 'token ghp_abcdefghijklmnopqrstuvwxyz0123456789', handoff: '' }), CommandError)
  assert.notEqual(openSession(readEvents(ctx.root).events), undefined)
})

test('undoing a review voids it, and undoing one that does not exist changes nothing', () => {
  const last = reviewsFrom(readEvents(ctx.root).events).at(-1)!

  assert.equal(undoReview(ctx, { card: last.cardId, reviewAt: '2020-01-01T00:00:00+00:00', by: 'web' }), 'Nothing to undo: no such review.')

  const before = log()

  assert.equal(undoReview(ctx, { card: last.cardId, reviewAt: last.reviewedAt, by: 'web' }), 'Review undone.')
  assert.notEqual(log(), before)
  assert.equal(
    reviewsFrom(readEvents(ctx.root).events).some((review) => review.reviewedAt === last.reviewedAt && review.cardId === last.cardId),
    false,
  )
  assert.equal(undoReview(ctx, { card: last.cardId, reviewAt: last.reviewedAt, by: 'web' }), 'Nothing to undo: no such review.')
})

test('cards lists the ids of one note', () => {
  const listing = listCards(ctx, { note: 'notes/demo/concepts/alpha.md' })

  assert.match(listing, /^notes\/demo\/concepts\/alpha\.md::what-is-alpha\n {2}\[recall\] What is alpha\?/)
  assert.equal(listing.split('\n').filter((line) => line.includes('::')).length, 2)
  assert.throws(() => listCards(ctx, { note: 'notes/demo/nope.md' }), /No cards found/)
})

test('with git on, session end commits the learning content and pushes', () => {
  const { calls, run } = recordingRun((line) => (line === 'git diff --cached --quiet' ? { code: 1 } : line === 'git branch --show-current' ? { stdout: 'main\n' } : undefined))
  const git: Context = { ...ctx, run, git: true }

  sessionStart(git, { by: 'claude', type: 'review' })

  const message = sessionEnd(git, { summary: 'Reviewed.', handoff: '' })

  assert.deepEqual(calls, ['git add -- notes', 'git diff --cached --quiet', 'git commit -m docs(progress): review session', 'git push -u origin HEAD', 'git branch --show-current'])
  assert.match(message, /Committed: docs\(progress\): review session\nPushed\./)
})

test('a session with a lesson names it in the commit, and a failed push keeps the commit local', () => {
  const { calls, run } = recordingRun((line) =>
    line === 'git diff --cached --quiet' || line.startsWith('git push') || line.startsWith('git pull') ? { code: 1 } : line === 'git branch --show-current' ? { stdout: 'main\n' } : undefined,
  )
  const git: Context = { ...ctx, run, git: true }

  sessionStart(git, { by: 'claude', type: 'exam', topic: 'demo', module: 'm1' })

  const message = sessionEnd(git, { summary: 'Exam.', handoff: '' })

  assert.ok(calls.includes('git commit -m docs(demo): exam session, Basics'))
  assert.ok(calls.includes('git rebase --abort'))
  assert.match(message, /Push failed: the commit is local/)
})

test('nothing staged means no commit', () => {
  const { calls, run } = recordingRun((line) => (line === 'git branch --show-current' ? { stdout: 'main\n' } : undefined))
  const git: Context = { ...ctx, run, git: true }

  sessionStart(git, { by: 'claude', type: 'review' })
  assert.match(sessionEnd(git, { summary: 'Reviewed.', handoff: '' }), /Nothing new to commit\./)
  assert.equal(
    calls.some((line) => line.startsWith('git commit') || line.startsWith('git push')),
    false,
  )
})
