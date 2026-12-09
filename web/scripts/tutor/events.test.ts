import assert from 'node:assert/strict'
import { appendFileSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import {
  appendEvent,
  checkInPasses,
  eventDay,
  interviewPasses,
  LOG_PATH,
  looksLikeSecret,
  parseEvents,
  readEvents,
  timestamp,
  validateEvent,
  type Grade,
} from './events.ts'
import { tempRepo } from './testing.ts'

const base = { v: 1 as const, at: '2026-12-10T10:00:00+00:00', by: 'codex' as const }

test('timestamp carries the local offset', () => {
  assert.match(timestamp(new Date('2026-12-10T16:03:11Z')), /^2026-12-10T16:03:11\+00:00$/)
})

test('an event day is the date written in its timestamp', () => {
  assert.equal(eventDay({ at: '2026-12-10T23:30:00-08:00' }), '2026-12-10')
})

test('a broken line is reported by number and the rest still loads', () => {
  const good = JSON.stringify({ ...base, kind: 'review', card: 'notes/a.md::q', outcome: 'success' })
  const { events, problems } = parseEvents(`${good}\n{"v":1,"at":\n\r\n${good}\r\n`)

  assert.equal(events.length, 2)
  assert.deepEqual(
    problems.map((problem) => problem.slice(0, 7)),
    ['line 2:'],
  )
})

test('validation names what is wrong', () => {
  assert.match(validateEvent({ ...base, v: 2, kind: 'review' }) ?? '', /v must be 1/)
  assert.match(validateEvent({ ...base, at: '2026-12-10T10:00:00Z', kind: 'review' }) ?? '', /UTC offset/)
  assert.match(validateEvent({ ...base, by: 'someone', kind: 'review' }) ?? '', /unknown by/)
  assert.match(validateEvent({ ...base, kind: 'review', card: 'c', outcome: 'maybe' }) ?? '', /outcome/)
  assert.match(validateEvent({ ...base, kind: 'lesson', topic: 'demo', lesson: 'm1', action: 'opened' }) ?? '', /lesson/)
  assert.match(
    validateEvent({
      ...base,
      kind: 'exam',
      topic: 'demo',
      module: 'm1',
      part: 'interview',
      pass: true,
      scores: [{ question: 'q', correctness: 5, depth: 3, tradeoffs: 3, production: 3 }],
    }) ?? '',
    /scores/,
  )
  assert.equal(validateEvent({ ...base, kind: 'weak-spot', action: 'resolved', id: 'ws-20261210-1' }), null)
})

test('a missing log is an empty log', () => {
  const root = tempRepo()
  assert.equal(readEvents(root).events.length, 11)
  assert.deepEqual(readEvents(path.join(root, 'nowhere')), { events: [], problems: [] })
})

test('free text with quotes, pipes and newlines stays on one line', () => {
  const root = tempRepo()
  const before = readEvents(root).events.length

  appendEvent(root, { ...base, kind: 'session-end', id: 's1', summary: 'He said "a | b"\nthen `c`', handoff: 'x' })

  const lines = readFileSync(path.join(root, LOG_PATH), 'utf8').trimEnd().split('\n')
  const { events, problems } = readEvents(root)

  assert.equal(lines.length, before + 1)
  assert.equal(events.length, before + 1)
  assert.deepEqual(problems, [])
  const last = events.at(-1)

  assert.equal(last?.kind === 'session-end' ? last.summary : undefined, 'He said "a | b"\nthen `c`')
})

test('an append after a half-written line starts on its own line', () => {
  const root = tempRepo()
  appendFileSync(path.join(root, LOG_PATH), '{"v":1,"at":')
  appendEvent(root, { ...base, kind: 'review', card: 'notes/a.md::q', outcome: 'success' })

  const { events, problems } = readEvents(root)

  assert.equal(events.length, 12)
  assert.deepEqual(problems, ['line 12: not valid JSON'])
})

test('append refuses unknown kinds and credential-like text', () => {
  const root = tempRepo()

  assert.throws(() => appendEvent(root, { ...base, kind: 'nope' } as never), /kind/)
  assert.throws(
    () => appendEvent(root, { ...base, kind: 'session-end', id: 's', summary: `key ghp_${'a'.repeat(36)}`, handoff: '' }),
    /credential/,
  )
  assert.doesNotThrow(() =>
    appendEvent(root, {
      ...base,
      kind: 'review',
      card: 'notes/clickhouse/concepts/merge-tree/granule.md::why-does-a-point-lookup-still-read-thousands-of-rows',
      outcome: 'success',
    }),
  )
})

test('the credential guard leaves ordinary prose alone', () => {
  assert.equal(looksLikeSecret('Covered ORDER BY (tenant_id, event_time) and index_granularity = 8192.'), false)
  assert.equal(looksLikeSecret('See https://clickhouse.com/docs/engines/table-engines/mergetree-family/mergetree'), false)
  assert.equal(looksLikeSecret('-----BEGIN OPENSSH PRIVATE KEY-----'), true)
  assert.equal(looksLikeSecret('AKIAIOSFODNN7EXAMPLE'), true)
  assert.equal(looksLikeSecret(`token ${'aB3'.repeat(14)}`), true)
  assert.equal(looksLikeSecret('da39a3ee5e6b4b0d3255bfef95601890afd80709'), true)
})

test('check-in pass rule', () => {
  const r = (grade: Grade, hint = false) => ({ question: 'q', grade, hint })

  assert.equal(checkInPasses([r('correct'), r('correct'), r('partial'), r('correct')]), true)
  assert.equal(checkInPasses([r('correct'), r('partial'), r('partial'), r('correct')]), false)
  assert.equal(checkInPasses([r('correct'), r('correct', true), r('partial'), r('correct')]), false)
  assert.equal(checkInPasses([r('correct'), r('wrong'), r('correct'), r('correct')]), false)
  assert.equal(checkInPasses([]), false)
})

test('mock interview pass rule', () => {
  const s = (correctness: number, rest = 3) => ({ question: 'q', correctness, depth: rest, tradeoffs: rest, production: rest })

  assert.equal(interviewPasses([s(3), s(4), s(3)]), true)
  assert.equal(interviewPasses([s(2, 2), s(3), s(3)]), false)
  assert.equal(interviewPasses([s(1, 4), s(4, 4), s(4, 4)]), false)
  assert.equal(interviewPasses([]), false)
})
