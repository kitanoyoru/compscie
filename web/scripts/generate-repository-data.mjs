import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { generateNoteContent } from './content/notes.mjs'
import { generateSolutionContent } from './content/solutions.mjs'
import {
  collectRepositorySnapshot,
  loadShikiLanguages,
  renderRepositoryModule,
} from './repository-data.mjs'

const scriptPath = fileURLToPath(import.meta.url)
const repositoryRoot = path.resolve(path.dirname(scriptPath), '..', '..')
const outputPath = path.resolve(
  path.dirname(scriptPath),
  '..',
  'src',
  'data',
  'generated',
  'repository.ts'
)

// The hosted site is built with VITE_APP_SCOPE=leetcode and shows problem solving only: its
// snapshot carries no topics and no notes, and no note is rendered into the build.
const leetcodeOnly = process.env.VITE_APP_SCOPE === 'leetcode'
const full = collectRepositorySnapshot(repositoryRoot)
const snapshot = leetcodeOnly
  ? { ...full, topics: [], notes: [], counts: { ...full.counts, topics: 0, notes: 0 } }
  : full
const moduleText = renderRepositoryModule(snapshot)

mkdirSync(path.dirname(outputPath), { recursive: true })
writeFileSync(outputPath, moduleText)

// Heavy, gitignored content that the app fetches on demand: highlighted solutions.
const webRoot = path.resolve(path.dirname(scriptPath), '..')
const started = performance.now()
const solutions = await generateSolutionContent({
  repoRoot: repositoryRoot,
  problems: snapshot.problems,
  outDir: path.join(webRoot, 'public', 'content', 'solutions'),
  manifestPath: path.join(webRoot, 'node_modules', '.cache', 'compscie', 'solutions-manifest.json'),
  shikiLanguages: loadShikiLanguages(),
})
const seconds = ((performance.now() - started) / 1000).toFixed(1)

console.log(
  `Solutions: ${solutions.written} highlighted, ${solutions.skipped} unchanged, ${solutions.removed} removed (${seconds}s)`
)

const notesOut = path.join(webRoot, 'public', 'content', 'notes')

if (leetcodeOnly) {
  // Notes rendered by an earlier full run would be copied into the build with the rest of public/.
  rmSync(notesOut, { recursive: true, force: true })
  console.log('Notes: left out (LeetCode-only build)')
} else {
  const notes = await generateNoteContent({ repoRoot: repositoryRoot, notes: snapshot.notes, outDir: notesOut })

  console.log(`Notes: ${notes.written} rendered`)
}
