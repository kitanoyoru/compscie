import assert from 'node:assert/strict'
import test from 'node:test'

import { collectCards } from './cards.ts'
import { tempRepo } from './testing.ts'

test('fixture cards come out in study order with ids and answers', () => {
  const { cards, snapshot } = collectCards(tempRepo())

  assert.equal(cards.length, 7)
  assert.ok(cards.every((card) => card.id.startsWith('notes/demo/') && card.answer !== ''))
  assert.equal(cards.filter((card) => card.kind === 'interview').length, 2)
  // Newest note first: the lesson (2026-12-02) before the concept note (2026-11-20).
  assert.equal(cards[0]?.id, 'notes/demo/lessons/m1/l1.md::what-does-a-sorted-key-let-a-reader-skip')
  assert.equal(cards.at(-1)?.id, 'notes/demo/concepts/alpha.md::why-does-alpha-come-first')
  assert.deepEqual(
    snapshot.topics.map((topic) => [topic.slug, topic.status]),
    [
      ['demo', 'active'],
      ['paused', 'paused'],
    ],
  )
})
