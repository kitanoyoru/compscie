import assert from 'node:assert/strict'
import { appendFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { buildBrief, renderBrief, type Brief } from './brief.ts'
import { coursePath } from './course.ts'
import { appendEvent, LOG_PATH } from './events.ts'
import type { Run } from './git.ts'
import { event, noGit, runCli, tempRepo } from './testing.ts'

const now = new Date('2026-12-03T09:00:00Z')
const onBranch =
  (name: string): Run =>
  (_command, args) =>
    args[0] === 'branch' ? { code: 0, stdout: `${name}\n`, stderr: '' } : { code: 1, stdout: '', stderr: '' }

test('the fixture brief proposes the next lesson with a warm-up', () => {
  const brief = buildBrief(tempRepo(), now, { run: noGit })

  assert.deepEqual(brief.proposal, { type: 'core', topic: 'demo', lesson: 'm1/l2', reason: brief.proposal.reason })
  assert.equal(brief.proposalTitle, 'Demo · lesson "Second lesson" · core session')
  assert.equal(brief.today, '2026-12-03')
  assert.equal(brief.lastSession?.id, 's2')
  assert.equal(brief.lastSession?.daysAgo, 1)
  assert.equal(brief.unclosedSession, undefined)
  // Five new cards are allowed today, and at most three come from one topic.
  assert.equal(brief.warmup.length, 3)
  assert.ok(brief.warmup.every((card) => card.answer !== '' && card.reason === 'new'))
  assert.deepEqual(brief.start, [
    './tutor lesson open demo m1/l2',
    './tutor session start --by <agent> --type core --topic demo --lesson m1/l2',
  ])
  assert.ok(brief.context.includes('Lesson note: notes/demo/lessons/m1/l2.md'))
})

test('the text carries the proposal, the cards with answers, and the steps', () => {
  const text = renderBrief(buildBrief(tempRepo(), now, { run: noGit }))

  for (const part of [
    'Proposal: Demo · lesson "Second lesson" · core session',
    '## Warm-up (about 5 minutes): 3 cards',
    'Card: notes/demo/lessons/m1/l1.md::what-does-a-sorted-key-let-a-reader-skip',
    'Reference: Every block whose key range cannot contain the filter value.',
    './tutor lesson phase core',
    './tutor session end',
    'Hand-off: Second lesson next.',
  ]) {
    assert.ok(text.includes(part), part)
  }
})

test('a due card and an open weak spot lead the warm-up', () => {
  const root = tempRepo()
  appendEvent(
    root,
    event('2026-12-03', {
      kind: 'weak-spot',
      action: 'opened',
      id: 'ws-20261203-1',
      topic: 'demo',
      concept: 'Alpha',
      statement: 'Cannot say what alpha is.',
      origin: 'warm-up',
      card: 'notes/demo/concepts/alpha.md::what-is-alpha',
    }),
  )

  const brief = buildBrief(root, new Date('2026-12-04T09:00:00Z'), { run: noGit })

  assert.equal(brief.dueCount, 1)
  assert.deepEqual([brief.warmup[0]?.id, brief.warmup[0]?.reason], ['notes/demo/concepts/alpha.md::what-is-alpha', 'weak'])
  assert.equal(brief.weakSpots.length, 1)
  assert.match(renderBrief(brief), /## Open weak spots\n\n- ws-20261203-1 \[demo · Alpha\] Cannot say what alpha is\./)
})

test('a broken log line is reported and the brief still builds', () => {
  const root = tempRepo()
  appendFileSync(path.join(root, LOG_PATH), '{"v":1,\n')

  const brief = buildBrief(root, now, { run: noGit })

  assert.deepEqual(brief.logProblems, ['notes/progress.jsonl line 12: not valid JSON'])
  assert.equal(brief.proposal.type, 'core')
  assert.match(renderBrief(brief), /Problems to fix first/)
})

test('a course file that does not load is reported and the brief still builds', () => {
  const root = tempRepo()
  writeFileSync(path.join(root, coursePath('demo')), '{ nope')

  const brief = buildBrief(root, now, { run: noGit })

  assert.match(brief.logProblems.join('\n'), /course\.json is not valid JSON/)
  assert.equal(brief.proposal.type, 'none')
})

test('a session that was never ended is reported', () => {
  const root = tempRepo()
  appendEvent(root, event('2026-12-03', { kind: 'session-start', id: 's3', type: 'review' }, { by: 'claude', time: '08:30:00' }))

  const brief = buildBrief(root, now, { run: noGit })

  assert.equal(brief.unclosedSession?.id, 's3')
  assert.match(renderBrief(brief), /Warning: the claude session started 2026-12-03T08:30:00\+00:00 was never ended/)
})

test('a closed lesson on its own branch is a pending lesson', () => {
  const brief = buildBrief(tempRepo(), now, { run: onBranch('lesson/demo-l1') })

  assert.deepEqual(brief.pendingLesson, { branch: 'lesson/demo-l1', topic: 'demo', lesson: 'm1/l1' })
  assert.equal(brief.proposal.type, 'review')
  assert.equal(brief.start[0], './tutor lesson land')
  // An open lesson on its own branch is the normal state, not a pending one.
  assert.equal(buildBrief(tempRepo(), now, { run: onBranch('lesson/demo-l2') }).pendingLesson, undefined)
})

test('a review-only day asks up to twelve cards from any topic', () => {
  const brief = buildBrief(tempRepo(), new Date('2026-12-20T09:00:00Z'), { run: noGit })

  assert.equal(brief.proposal.type, 'review')
  assert.equal(brief.warmup.length, 6)
  assert.equal(brief.warmup[0]?.reason, 'due')
  assert.match(renderBrief(brief), /## Review: 6 cards, 1 due in total/)
})

test('--topic limits the proposal to one topic', () => {
  assert.equal(buildBrief(tempRepo(), now, { run: noGit, topic: 'paused' }).proposal.type, 'none')
  assert.equal(buildBrief(tempRepo(), now, { run: noGit, topic: 'demo' }).proposal.type, 'core')
})

test('./tutor brief --json prints the Brief', async () => {
  const root = tempRepo()
  const result = await runCli(root, ['brief', '--json'])

  assert.equal(result.code, 0)
  assert.equal((JSON.parse(result.out) as Brief).logProblems.length, 0)

  const text = await runCli(root, ['brief'])

  assert.match(text.out, /^# Tutor brief for \d{4}-\d{2}-\d{2}\n/)
  assert.equal((await runCli(root, ['brief', '--nope'])).code, 2)
})
