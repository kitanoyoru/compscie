import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

/** Runs one external command and reports its exit code and output. Injected in tests. */
export type Run = (command: string, args: readonly string[], cwd: string) => { code: number; stdout: string; stderr: string }

/** Never throws: a missing binary comes back as a non-zero code with the reason in `stderr`. */
export const realRun: Run = (command, args, cwd) => {
  const result = spawnSync(command, [...args], { cwd, encoding: 'utf8' })

  return {
    code: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.error !== undefined ? result.error.message : (result.stderr ?? ''),
  }
}

/** The branch every lesson is taught on, from open to merge. */
export function lessonBranch(topic: string, ref: string): string {
  return `lesson/${topic}-${ref.split('/')[1] ?? ref}`
}

/** The checked-out branch, or `null` outside a git repository or on a detached head. */
export function currentBranch(root: string, run: Run = realRun): string | null {
  const result = run('git', ['branch', '--show-current'], root)
  const name = result.stdout.trim()

  return result.code === 0 && name !== '' ? name : null
}

/** What a session or lesson commit may contain: the notes, and the READMEs the pre-commit hook rebuilds. */
export const COMMIT_PATHS = [
  'notes',
  'README.md',
  'leetcode/README.md',
  'docs/leetcode-languages.svg',
  'web/src/data/generated/repository.ts',
] as const

const SNAPSHOT_SCRIPT = 'web/scripts/generate-repository-data.mjs'
const NOTES_SCRIPT = 'tools/notes.py'

/**
 * Rebuilds what a commit of learning content must carry besides the tutor's own pages: the
 * READMEs `tools/notes.py` writes and the platform's tracked snapshot of the notes. With these in
 * the commit, CI has nothing left to regenerate on `main`. Each step is skipped quietly when its
 * script or its dependencies are missing.
 */
export function refreshDerived(root: string, run: Run = realRun): void {
  if (existsSync(path.join(root, NOTES_SCRIPT))) {
    run('python3', [NOTES_SCRIPT, 'sync'], root)
  }

  if (existsSync(path.join(root, SNAPSHOT_SCRIPT)) && existsSync(path.join(root, 'web/node_modules/markdown-it'))) {
    run('node', [SNAPSHOT_SCRIPT], root)
  }
}

/** Stages the learning content and commits it. Returns false when there was nothing to commit. */
export function commitAll(root: string, message: string, run: Run = realRun): boolean {
  const paths = COMMIT_PATHS.filter((relative) => existsSync(path.join(root, relative)))

  if (paths.length === 0) {
    return false
  }

  run('git', ['add', '--', ...paths], root)

  // `git diff --cached --quiet` exits 1 when something is staged.
  if (run('git', ['diff', '--cached', '--quiet'], root).code === 0) {
    return false
  }

  const result = run('git', ['commit', '-m', message], root)

  if (result.code !== 0) {
    throw new Error(`git commit failed:\n${(result.stderr || result.stdout).trim()}`)
  }

  return true
}

/**
 * Pushes the current branch and sets its upstream. When the remote has moved on (CI commits
 * refreshed READMEs to `main`), rebases onto it once and tries again. Returns false when the
 * push still failed; the commit then stays local.
 */
export function push(root: string, run: Run = realRun): boolean {
  const args = ['push', '-u', 'origin', 'HEAD']

  if (run('git', args, root).code === 0) {
    return true
  }

  if (run('git', ['pull', '--rebase', '--autostash'], root).code !== 0) {
    run('git', ['rebase', '--abort'], root)
    return false
  }

  return run('git', args, root).code === 0
}
