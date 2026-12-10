import type { PersonalLearningState } from '../domain/personal-types'
import { localDayKey } from '../lib/calendar'
import { parsePersonalState } from './storage'

export const MAX_BACKUP_BYTES = 5 * 1024 * 1024
export const MAX_BACKUP_ITEMS = 10_000

export const BACKUP_APP_ID = 'compscie-learning-platform'

export type BackupReadResult =
  | { readonly ok: true; readonly state: PersonalLearningState }
  | { readonly ok: false; readonly error: string }

/** Answers to note questions live in the repository now; only a list not yet moved there is kept. */
export function createBackup(state: PersonalLearningState, now: Date): string {
  const { cardReviews, ...rest } = state

  return JSON.stringify(
    { app: BACKUP_APP_ID, version: 1, exportedAt: now.toISOString(), state: cardReviews.length > 0 ? state : rest },
    null,
    2,
  )
}

export function backupFilename(now: Date): string {
  return `compscie-learning-${localDayKey(now) ?? 'backup'}.json`
}

export function readBackup(text: string): BackupReadResult {
  let parsed: unknown

  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('app' in parsed) ||
    parsed.app !== BACKUP_APP_ID ||
    !('version' in parsed) ||
    parsed.version !== 1
  ) {
    return { ok: false, error: 'This file is not a Compscie learning backup.' }
  }

  const state = parsePersonalState('state' in parsed ? parsed.state : undefined)

  const malformed = { ok: false, error: 'This backup’s tasks or sessions are malformed.' } as const

  if (
    state === null ||
    state.tasks.length > MAX_BACKUP_ITEMS ||
    state.sessions.length > MAX_BACKUP_ITEMS ||
    state.cardReviews.length > MAX_BACKUP_ITEMS ||
    new Set(state.tasks.map((task) => task.id)).size !== state.tasks.length
  ) {
    return malformed
  }

  return { ok: true, state }
}
