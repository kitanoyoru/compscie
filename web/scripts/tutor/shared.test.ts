import assert from 'node:assert/strict'
import test from 'node:test'

import { cardId } from '../../src/domain/quiz.ts'
import { scheduleFrom } from '../../src/domain/review-schedule.ts'

test('the review ladder runs under Node', () => {
  const schedule = scheduleFrom([{ endedAt: '2026-12-01T10:00:00+00:00', outcome: 'success' }])

  assert.equal(schedule?.intervalDays, 3)
  assert.equal(schedule?.dueDay, '2026-12-04')
})

test('card ids keep their form', () => {
  assert.equal(cardId({ path: 'notes/go/slices.md' }, 'Why is `x` slow?'), 'notes/go/slices.md::why-is-x-slow')
})
