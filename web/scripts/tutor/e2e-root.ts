/**
 * Builds the repository that the browser suite's dev server serves through the tutor API: a
 * temporary copy of the real notes and course outlines with a small, fixed learning record.
 * The real `notes/progress.jsonl` is never read or written by the suite, so tests do not change
 * with the learner's own progress and cannot leave test answers in it.
 *
 * Run by Playwright before the dev server starts: `TUTOR_ROOT=<temporary folder> node e2e-root.ts`.
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { collectCards } from './cards.ts'
import { questionOpen, recordReview, sessionEnd, sessionStart, weakOpen, type Context } from './commands.ts'
import { lessonRef } from './course.ts'
import { appendEvent, LOG_PATH, timestamp } from './events.ts'
import { repoRoot } from './root.ts'
import { loadWorld } from './world.ts'

/** The folder name the suite uses; anything else is refused, because the folder is deleted first. */
const E2E_ROOT_NAME = 'compscie-e2e-root'

const source = repoRoot({})
const target = path.resolve(process.env.TUTOR_ROOT ?? '')
const temporary = path.resolve(os.tmpdir())

if (path.basename(target) !== E2E_ROOT_NAME || !target.startsWith(`${temporary}${path.sep}`)) {
  console.error(`e2e-root: TUTOR_ROOT must be ${path.join(temporary, E2E_ROOT_NAME)}, not "${process.env.TUTOR_ROOT ?? ''}".`)
  process.exit(2)
}

rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })
cpSync(path.join(source, 'notes'), path.join(target, 'notes'), { recursive: true })
writeFileSync(path.join(target, LOG_PATH), '')

const at = (time: string): Context => ({
  root: target,
  now: new Date(time),
  run: () => ({ code: 1, stdout: '', stderr: 'no git in the browser suite' }),
  git: false,
})

// One lesson taught before records were kept, so a course shows a closed lesson.
const course = loadWorld(target).courses.find((candidate) => candidate.modules.some((module) => module.lessons.length > 0))
const module = course?.modules.find((candidate) => candidate.lessons.length > 0)

if (course !== undefined && module !== undefined) {
  for (const action of ['opened', 'closed'] as const) {
    appendEvent(target, {
      v: 1,
      at: timestamp(new Date('2026-11-10T12:00:00Z')),
      by: 'retrofit',
      kind: 'lesson',
      topic: course.topic,
      lesson: lessonRef(module.id, module.lessons[0]!.id),
      action,
      legacy: true,
    })
  }
}

// Two review sessions: a shaky answer (due again the next day), a clean one, a weak spot and a
// parked question. The browser suite runs with its clock on 2026-11-19.
const cards = collectCards(target).cards
const withConcept = cards.find((card) => card.note.concepts.length > 0)
const [shaky, clean, later] = cards.filter((card) => card !== withConcept)

if (shaky === undefined || clean === undefined || later === undefined || withConcept === undefined) {
  console.error('e2e-root: the notes need at least four question cards, one in a note that names a concept.')
  process.exit(1)
}

sessionStart(at('2026-11-17T17:00:00Z'), { by: 'codex', type: 'review' })
recordReview(at('2026-11-17T17:05:00Z'), { card: shaky.id, outcome: 'needs-review' })
recordReview(at('2026-11-17T17:07:00Z'), { card: clean.id, outcome: 'success' })
weakOpen(at('2026-11-17T17:10:00Z'), {
  topic: withConcept.note.topicSlug,
  concept: withConcept.note.concepts[0]!,
  card: withConcept.id,
  origin: 'warm-up',
  statement: 'Browser suite: explained the mechanism, but not when it stops applying.',
})
questionOpen(at('2026-11-17T17:12:00Z'), { topic: shaky.note.topicSlug, text: 'Browser suite: what changes when the data no longer fits in memory?' })
sessionEnd(at('2026-11-17T17:25:00Z'), {
  summary: 'Browser suite: warm-up over old cards, one weak spot opened.',
  handoff: 'Browser suite: start with the weak spot, then the next planned lesson.',
})

sessionStart(at('2026-11-18T17:00:00Z'), { by: 'claude', type: 'review' })
recordReview(at('2026-11-18T17:04:00Z'), { card: later.id, outcome: 'success' })
sessionEnd(at('2026-11-18T17:10:00Z'), { summary: 'Browser suite: one clean review.', handoff: '' })

console.log(`e2e-root: ${target}`)
