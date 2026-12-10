// The one flow of the local platform that writes: answering a note question appends to the
// record of the repository the dev server serves. It runs after `local.spec.ts` (see
// `playwright.config.ts`), because every open page reads the record again when it changes.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { expect, test } from '@playwright/test'

import { LOCAL_ROOT, navigate } from './helpers'

interface RecordLine {
  readonly by: string
  readonly kind: string
  readonly card?: string
  readonly outcome?: string
  readonly reviewAt?: string
  readonly at: string
}

function record(): RecordLine[] {
  return readFileSync(path.join(LOCAL_ROOT, 'notes', 'progress.jsonl'), 'utf8')
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line) as RecordLine)
}

test('grading a note question appends to the record, and Undo voids it', async ({ page }) => {
  const before = record()

  await navigate(page, '#/review')
  const runner = page.getByRole('region', { name: 'Note questions' })

  await expect(runner).toContainText('2 questions due')
  const question = await page.locator('#quiz-question').textContent()

  await runner.getByRole('button', { name: 'Got it' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(runner).toContainText('1 question due')
  await expect(page.locator('#quiz-question')).not.toHaveText(question ?? '')

  const graded = record()

  expect(graded).toHaveLength(before.length + 1)
  expect(graded.at(-1)).toMatchObject({ by: 'web', kind: 'review', outcome: 'success' })
  expect(graded.at(-1)!.card).toContain('::')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(runner).toContainText('2 questions due')
  await expect(page.locator('#quiz-question')).toHaveText(question ?? '')

  const undone = record()

  expect(undone).toHaveLength(before.length + 2)
  expect(undone.at(-1)).toMatchObject({ by: 'web', kind: 'review-undo', card: graded.at(-1)!.card })
})
