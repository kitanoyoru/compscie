import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, test } from 'node:test'

import type { TutorState } from '../../src/data/tutor-types.ts'
import { createTutorApi } from './api.ts'
import { collectCards } from './cards.ts'
import { appendEvent, readEvents } from './events.ts'
import { platformState, STALE_AFTER_DAYS } from './platform.ts'
import { reviewsFrom } from './state.ts'
import { event, noGit, tempRepo } from './testing.ts'

const NOW = new Date('2026-12-04T10:00:00Z')
const ALPHA = 'notes/demo/concepts/alpha.md::what-is-alpha'
const WHY = 'notes/demo/concepts/alpha.md::why-does-alpha-come-first'

let root = ''
let server: Server
let base = ''

before(async () => {
  // The handler reads `root` on every request, so each test gets a fresh repository.
  server = createServer((req, res) => {
    createTutorApi({ root, now: () => NOW })(req, res, () => {
      res.statusCode = 404
      res.end('not found')
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

after(() => {
  server.close()
})

beforeEach(() => {
  root = tempRepo()
})

async function raw(method: string, path: string, body?: string, headers: Record<string, string> = {}) {
  const response = await fetch(`${base}${path}`, { method, headers, ...(body !== undefined ? { body } : {}) })

  return { status: response.status, text: await response.text() }
}

async function get(path: string): Promise<TutorState> {
  const response = await raw('GET', path)

  assert.equal(response.status, 200, response.text)

  return JSON.parse(response.text) as TutorState
}

async function post(path: string, body: unknown, expected = 200) {
  const response = await raw('POST', path, JSON.stringify(body), { 'content-type': 'application/json' })

  assert.equal(response.status, expected, response.text)

  return JSON.parse(response.text) as Record<string, unknown>
}

test('state carries courses, reviews, proposal and timeline', async () => {
  const state = await get('/state')
  const course = state.courses[0]!

  assert.deepEqual([course.topic, course.title, course.next], ['demo', 'Demo', 'Lesson "Second lesson": core session.'])
  assert.deepEqual(
    course.modules.map((module) => [module.id, module.status, module.lessons.length]),
    [
      ['m1', 'in-progress', 2],
      ['m2', 'planned', 0],
    ],
  )
  assert.deepEqual(course.modules[0]!.lessons[0], { ref: 'm1/l1', title: 'First lesson', idea: 'A sorted key lets a reader skip blocks.', status: 'closed', legacy: false, noteSlug: 'l1' })
  assert.deepEqual(course.modules[0]!.lessons[1]!.noteSlug, undefined)
  assert.deepEqual(course.modules[0]!.reading, [{ path: 'concepts/alpha.md', title: 'Alpha', noteSlug: 'alpha' }])

  assert.deepEqual([state.proposal.type, state.proposal.topic, state.proposal.lesson], ['core', 'demo', 'm1/l2'])
  assert.match(state.proposal.title, /Second lesson/)
  assert.equal(state.reviews.length, 2)
  assert.equal(state.dueCount, 1)
  assert.deepEqual(
    state.sessions.map((session) => [session.id, session.type, session.closed, session.result]),
    [
      ['s1', 'core', true, undefined],
      ['s2', 'depth', true, 'check-in passed, lesson closed'],
    ],
  )
  assert.deepEqual(state.logProblems, [])
  assert.deepEqual(state.shakyCards, [ALPHA])
})

test('state lists open weak spots, missed answers, open questions and stale concepts', () => {
  appendEvent(root, event('2026-12-03', { kind: 'weak-spot', action: 'opened', id: 'ws-1', topic: 'demo', concept: 'Alpha', statement: 'Mixes them up.', origin: 'warm-up', card: ALPHA }))
  appendEvent(root, event('2026-12-03', { kind: 'question', action: 'opened', id: 'q-1', topic: 'demo', text: 'Why?' }))
  appendEvent(root, event('2026-12-03', { kind: 'question', action: 'opened', id: 'q-2', topic: 'demo', text: 'Answered?' }))
  appendEvent(root, event('2026-12-03', { kind: 'question', action: 'answered', id: 'q-2' }))

  const state = platformState(root, NOW, { run: noGit })

  assert.deepEqual(
    state.weakSpots.map((spot) => [spot.id, spot.card, spot.resolvedDay]),
    [['ws-1', ALPHA, undefined]],
  )
  assert.deepEqual(state.questions, [{ id: 'q-1', topic: 'demo', text: 'Why?', openedDay: '2026-12-03' }])
  assert.deepEqual(state.staleConcepts, [])

  // Forty days on, nothing has touched either concept.
  const later = platformState(root, new Date(NOW.getTime() + (STALE_AFTER_DAYS + 10) * 86_400_000), { run: noGit })

  assert.deepEqual(later.staleConcepts, [
    { topic: 'demo', concept: 'Alpha', lastDay: '2026-12-03' },
    { topic: 'demo', concept: 'Beta', lastDay: '2026-12-02' },
  ])
})

test('a broken log line is reported and the state still builds', async () => {
  const { appendFileSync } = await import('node:fs')

  appendFileSync(`${root}/notes/progress.jsonl`, '{"v":1,"at":"2026-12-03T09:00:00+00:00","by":"codex","kind":"rev\n')

  const state = await get('/state')

  assert.equal(state.logProblems.length, 1)
  assert.match(state.logProblems[0]!, /line 12/)
  assert.equal(state.reviews.length, 2)
})

test('posting a review appends one event by web', async () => {
  const firstCard = collectCards(root).cards[0]!.id
  const before = readEvents(root).events.length
  const { at } = await post('/reviews', { card: firstCard, outcome: 'success' })
  const events = readEvents(root).events

  assert.equal(events.length, before + 1)
  assert.deepEqual([events.at(-1)!.by, events.at(-1)!.kind, events.at(-1)!.at], ['web', 'review', at])
  assert.equal((await get('/state')).reviews.length, 3)
})

test('undo voids that review', async () => {
  const { at } = await post('/reviews', { card: WHY, outcome: 'needs-review' })

  assert.equal((await get('/state')).reviews.length, 3)
  assert.deepEqual(await post('/reviews/undo', { card: WHY, at }), { undone: true })
  assert.equal((await get('/state')).reviews.length, 2)
  assert.deepEqual(await post('/reviews/undo', { card: WHY, at }), { undone: false })
})

test('import skips reviews already in the log and unknown cards', async () => {
  const existing = reviewsFrom(readEvents(root).events)[0]!
  const sameInstantInUtc = new Date(Date.parse(existing.reviewedAt)).toISOString()
  const result = await post('/reviews/import', {
    reviews: [
      { cardId: existing.cardId, reviewedAt: sameInstantInUtc, outcome: existing.outcome },
      { cardId: WHY, reviewedAt: '2026-11-20T18:00:00.000Z', outcome: 'success' },
      { cardId: WHY, reviewedAt: '2026-11-20T18:00:00.000Z', outcome: 'success' },
      { cardId: 'notes/demo/gone.md::old-card', reviewedAt: '2026-11-21T18:00:00.000Z', outcome: 'success' },
      { cardId: WHY, reviewedAt: '2026-11-10T18:00:00.000Z', outcome: 'needs-review' },
    ],
  })

  assert.deepEqual(result, { imported: 2, skipped: 3 })

  const events = readEvents(root).events.slice(-2)

  assert.deepEqual(
    events.map((item) => [item.by, item.kind, item.at]),
    [
      ['web', 'review', '2026-11-10T18:00:00+00:00'],
      ['web', 'review', '2026-11-20T18:00:00+00:00'],
    ],
  )
  assert.deepEqual(await post('/reviews/import', { reviews: [{ cardId: WHY, reviewedAt: '2026-11-20T18:00:00.000Z', outcome: 'success' }] }), { imported: 0, skipped: 1 })
  assert.deepEqual(
    reviewsFrom(readEvents(root).events)
      .slice(0, 2)
      .map((review) => review.reviewedAt.slice(0, 10)),
    ['2026-11-10', '2026-11-20'],
  )
})

test('cross-origin and non-JSON writes are refused', async () => {
  const before = readEvents(root).events.length
  const body = JSON.stringify({ card: ALPHA, outcome: 'success' })

  assert.equal((await raw('POST', '/reviews', body, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await raw('POST', '/reviews', body)).status, 415)
  assert.equal((await raw('POST', '/reviews', body, { 'content-type': 'application/json', origin: 'https://evil.example' })).status, 403)
  assert.equal((await raw('POST', '/reviews', body, { 'content-type': 'application/json', origin: 'null' })).status, 403)
  assert.equal((await raw('POST', '/reviews/import', '{"reviews":[]}', { 'content-type': 'application/json', origin: 'http://127.0.0.1:1' })).status, 403)
  assert.equal(readEvents(root).events.length, before)

  assert.equal((await raw('POST', '/reviews', body, { 'content-type': 'application/json; charset=utf-8', origin: base })).status, 200)
  assert.equal(readEvents(root).events.length, before + 1)
})

test('a bad body is a 400, an unknown card too', async () => {
  const before = readEvents(root).events.length

  assert.equal((await raw('POST', '/reviews', '{not json', { 'content-type': 'application/json' })).status, 400)
  assert.match(String((await post('/reviews', { card: ALPHA }, 400)).error), /"outcome" must be one of: success, needs-review/)
  assert.match(String((await post('/reviews', { outcome: 'success' }, 400)).error), /"card" must be text/)
  assert.match(String((await post('/reviews', { card: 'notes/demo/nope.md::nope', outcome: 'success' }, 400)).error), /No note has the card/)
  assert.match(String((await post('/reviews/undo', { card: ALPHA }, 400)).error), /"at" must be text/)
  assert.match(String((await post('/reviews/import', { reviews: 'all' }, 400)).error), /"reviews" must be a list/)
  assert.match(String((await post('/reviews/import', { reviews: [{ cardId: ALPHA, reviewedAt: 'yesterday', outcome: 'success' }] }, 400)).error), /not a time/)
  assert.match(String((await post('/reviews/import', { reviews: [{ cardId: ALPHA, reviewedAt: '2026-11-20T18:00:00Z', outcome: 'fine' }] }, 400)).error), /"outcome"/)
  assert.equal(readEvents(root).events.length, before)
})

test('a body over the limit is refused', async () => {
  const response = await raw('POST', '/reviews', JSON.stringify({ card: 'x'.repeat(1024 * 1024 + 10), outcome: 'success' }), { 'content-type': 'application/json' }).catch(
    () => ({ status: 413, text: '' }),
  )

  assert.equal(response.status, 413)
})

test('unknown paths and methods fall through', async () => {
  assert.equal((await raw('GET', '/nope')).status, 404)
  assert.equal((await raw('GET', '/reviews')).status, 404)
  assert.equal((await raw('POST', '/state', '{}', { 'content-type': 'application/json' })).status, 404)
  assert.equal((await raw('DELETE', '/reviews')).status, 404)
  assert.equal((await raw('GET', '/state/')).status, 200)
  assert.equal((await raw('GET', '/state?x=1')).status, 200)
})
