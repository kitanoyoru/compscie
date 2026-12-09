import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * The repository the tool works on: `TUTOR_ROOT` when set (tests, the local browser suite),
 * otherwise the checkout this file lives in. Never the working directory, so `./tutor` gives
 * the same answer from any folder.
 */
export function repoRoot(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.TUTOR_ROOT

  if (override !== undefined && override !== '') {
    return path.resolve(override)
  }

  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
}
