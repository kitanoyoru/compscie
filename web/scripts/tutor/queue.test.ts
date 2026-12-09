import assert from 'node:assert/strict'
import test from 'node:test'

import type { NoteSummary } from '../../src/data/types.ts'
import type { QuizCard, ScheduledCard } from '../../src/domain/quiz.ts'
import { selectWarmup } from './queue.ts'

function card(id: string, topic: string): QuizCard {
  const note: NoteSummary = {
    topicSlug: topic,
    slug: id,
    title: id,
    filename: `${id}.md`,
    path: `notes/${topic}/${id}.md`,
    date: '2026-12-01',
    concepts: [],
    cards: [],
  }

  return { id, kind: 'recall', question: `${id}?`, answer: `${id}.`, note }
}

const due = (item: QuizCard): ScheduledCard => ({
  card: item,
  schedule: { dueDay: '2026-12-01', intervalDays: 1, lastAttempt: { endedAt: '2026-11-30T10:00:00+00:00', outcome: 'success' } },
})

const all = [card('a1', 'a'), card('a2', 'a'), card('a3', 'a'), card('a4', 'a'), card('b1', 'b'), card('c1', 'c')]
const byId = (id: string) => all.find((item) => item.id === id)!

test('weak card first, then due, then new, capped per topic', () => {
  const picked = selectWarmup({
    due: ['a1', 'a2', 'a3', 'a4', 'b1'].map((id) => due(byId(id))),
    fresh: [byId('c1')],
    weakCardIds: ['b1'],
    cards: all,
    limit: 5,
  })

  assert.deepEqual(
    picked.map((item) => [item.id, item.reason]),
    [
      ['b1', 'weak'],
      ['a1', 'due'],
      ['a2', 'due'],
      ['a3', 'due'],
      ['c1', 'new'],
    ],
  )
  assert.deepEqual([picked[0]!.topic, picked[0]!.notePath, picked[0]!.answer], ['b', 'notes/b/b1.md', 'b1.'])
})

test('a weak card that is not due is pulled in early, unless it was answered today', () => {
  const input = { due: [due(byId('a1'))], fresh: [], weakCardIds: ['c1'], cards: all, limit: 5 }

  assert.deepEqual(
    selectWarmup(input).map((item) => [item.id, item.reason]),
    [
      ['c1', 'weak'],
      ['a1', 'due'],
    ],
  )
  assert.deepEqual(
    selectWarmup({ ...input, reviewedToday: new Set(['c1']) }).map((item) => item.id),
    ['a1'],
  )
})

test('a card that no longer exists is skipped', () => {
  assert.deepEqual(selectWarmup({ due: [due(card('gone', 'a'))], fresh: [], weakCardIds: ['gone'], cards: all, limit: 5 }), [])
})

test('the limit holds and a review session can lift the per-topic cap', () => {
  const input = { due: ['a1', 'a2', 'a3', 'a4'].map((id) => due(byId(id))), fresh: [byId('b1'), byId('c1')], weakCardIds: [], cards: all }

  assert.equal(selectWarmup({ ...input, limit: 2 }).length, 2)
  assert.deepEqual(
    selectWarmup({ ...input, limit: 12, perTopic: 12 }).map((item) => item.id),
    ['a1', 'a2', 'a3', 'a4', 'b1', 'c1'],
  )
})

test('new cards past a full topic come from the next topics, inside the allowance of the day', () => {
  // The backlog in study order: the newest note has five cards, older notes of other topics follow.
  const backlog = [card('a1', 'a'), card('a2', 'a'), card('a3', 'a'), card('a4', 'a'), card('a5', 'a'), card('b1', 'b'), card('c1', 'c')]
  const input = { due: [], fresh: backlog, weakCardIds: [], cards: backlog, limit: 5 }

  // Five new cards are allowed today: three from the first topic, then the other topics fill the warm-up.
  assert.deepEqual(
    selectWarmup({ ...input, newLimit: 5 }).map((item) => item.id),
    ['a1', 'a2', 'a3', 'b1', 'c1'],
  )
  // Three were already introduced today, so two are left.
  assert.deepEqual(
    selectWarmup({ ...input, newLimit: 2 }).map((item) => item.id),
    ['a1', 'a2'],
  )
  assert.deepEqual(selectWarmup({ ...input, newLimit: 0 }), [])
  // Without a limit every card given is allowed, as before.
  assert.equal(selectWarmup(input).length, 5)
})
