// Builds the site GitHub Pages serves: the LeetCode workspace only. The snapshot is generated
// without topics and notes for the build, and generated in full again afterwards, so a local
// run leaves `src/data/generated/repository.ts` and `public/content/` as `make platform`
// expects them. Type-checking is not part of this build: `yarn run check` covers the code
// against the full snapshot, which is what the code is written for.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const generator = path.join(webRoot, 'scripts', 'generate-repository-data.mjs')
const vite = path.join(webRoot, 'node_modules', 'vite', 'bin', 'vite.js')

function run(args, env) {
  const result = spawnSync(process.execPath, args, { cwd: webRoot, stdio: 'inherit', env: { ...process.env, ...env } })

  return result.status ?? 1
}

const hosted = { VITE_APP_SCOPE: 'leetcode' }
let status = run([generator], hosted)

try {
  if (status === 0) {
    status = run([vite, 'build'], hosted)
  }
} finally {
  // Always put the full snapshot back, also when the build failed.
  const restored = run([generator], { VITE_APP_SCOPE: '' })

  status = status === 0 ? restored : status
}

process.exit(status)
