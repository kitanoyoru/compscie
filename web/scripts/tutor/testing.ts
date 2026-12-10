import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { TutorEvent } from './events.ts'
import type { Run } from './git.ts'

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

/** A runner for tests that must not touch git: every command fails, as outside a repository. */
export const noGit = (): { code: number; stdout: string; stderr: string } => ({ code: 1, stdout: '', stderr: 'no git in tests' })

/**
 * A runner that records every command line and succeeds, unless `answer` says otherwise for that
 * line: `recordingRun((line) => (line.startsWith('gh pr checks') ? { code: 1 } : undefined))`.
 */
export function recordingRun(answer: (line: string) => Partial<ReturnType<Run>> | undefined = () => undefined): { calls: string[]; run: Run } {
  const calls: string[] = []

  return {
    calls,
    run(command, args) {
      const line = [command, ...args].join(' ')

      calls.push(line)

      return { code: 0, stdout: '', stderr: '', ...answer(line) }
    },
  }
}

/** A lesson note that passes every check for a closed lesson, with its lab file beside it. */
export function completeLesson(root: string, topic: string, ref: string, title: string): void {
  const [moduleId, lessonId] = ref.split('/') as [string, string]
  const lab = `labs/sql/${lessonId}.sql`

  mkdirSync(path.join(root, 'notes', topic, 'labs/sql'), { recursive: true })
  writeFileSync(path.join(root, 'notes', topic, lab), 'SELECT 1;\n')
  mkdirSync(path.join(root, 'notes', topic, 'lessons', moduleId), { recursive: true })
  writeFileSync(
    path.join(root, 'notes', topic, 'lessons', moduleId, `${lessonId}.md`),
    `---
date: 2026-12-04
concepts: Alpha
lesson: ${ref}
---

# ${title}

> ${title} in one sentence, written by the learner.

## Questions this answers

- What does ${lessonId} show first?
  - The first thing.
- What does ${lessonId} show second?
  - The second thing.
- What does ${lessonId} show third?
  - The third thing.

## Core

### Scenario

A table and one question.

### My prediction

It will read every row.

### Experiment

See [the lab](../../${lab}).

### Results

It read one granule.

### Why

The key is sorted.

## Depth

### Edge cases and failure modes

None that matter here.

### In production

Watch the read rows.

## Interview drills

- When would you use ${lessonId}?
  - When the first thing matters.
- What does ${lessonId} cost?
  - Some write time.

## Check-in

| Question | My answer | Grade | Correction |
| --- | --- | --- | --- |
| What is it? | A thing. | correct | |

## Sources

- [Documentation](https://example.com/docs)
`,
  )
}

/** Runs the CLI against `root` and collects what it prints. */
export async function runCli(
  root: string,
  argv: readonly string[],
  env: Record<string, string> = {},
): Promise<{ code: number; out: string; err: string }> {
  const { main } = await import('./cli.ts')
  const out: string[] = []
  const err: string[] = []
  const code = await main(argv, { out: (text) => out.push(text), err: (text) => err.push(text) }, { ...process.env, TUTOR_ROOT: root, TUTOR_NO_GIT: '1', ...env })

  return { code, out: out.join(''), err: err.join('') }
}
