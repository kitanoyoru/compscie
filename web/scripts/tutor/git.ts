import { spawnSync } from 'node:child_process'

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
