import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { TutorEvent } from './events.ts'

/** The miniature repository every tool test starts from. Tests never touch the real `notes/`. */
export const FIXTURE_ROOT = fileURLToPath(new URL('./fixtures/repo', import.meta.url))

const created: string[] = []

process.on('exit', () => {
  for (const directory of created) {
    rmSync(directory, { recursive: true, force: true })
  }
})

/** A fresh, writable copy of the fixture repository, removed when the process exits. */
export function tempRepo(): string {
  const root = mkdtempSync(path.join(os.tmpdir(), 'tutor-'))
  created.push(root)

  if (existsSync(FIXTURE_ROOT)) {
    cpSync(FIXTURE_ROOT, root, { recursive: true })
  } else {
    mkdirSync(path.join(root, 'notes'), { recursive: true })
  }

  return root
}

/** Builds an event with the common fields filled in: `event('2026-12-04', { kind: 'review', ... })`. */
export function event<T extends Omit<TutorEvent, 'v' | 'at' | 'by'>>(
  day: string,
  fields: T,
  options: { by?: TutorEvent['by']; time?: string } = {},
): TutorEvent {
  return { v: 1, at: `${day}T${options.time ?? '10:00:00'}+00:00`, by: options.by ?? 'codex', ...fields } as unknown as TutorEvent
}
