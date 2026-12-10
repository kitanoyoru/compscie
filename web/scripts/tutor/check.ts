import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { extractCards, parseFrontmatter } from '../repository-data.mjs'
import { findLesson, lessonRef, type Course, type Lesson } from './course.ts'
import { eventDay, type TutorEvent } from './events.ts'
import { sync } from './render.ts'
import { loadWorld, type World } from './world.ts'

export interface Problem {
  /** An error fails `./tutor check` and CI. A warning is printed and passes. */
  level: 'error' | 'warning'
  file?: string
  message: string
}

/** Recall and interview cards a closed lesson must have. */
export const MIN_RECALL_CARDS = 3
export const MIN_INTERVIEW_CARDS = 2

/** Lines under the first heading that matches, up to the next heading of the same or a higher level. */
function section(content: string, level: number, title: string): string[] | undefined {
  const lines = content.split(/\r?\n/)
  const heading = new RegExp(`^#{${level}}\\s+${title}\\s*$`, 'i')
  const start = lines.findIndex((line) => heading.test(line))

  if (start === -1) {
    return undefined
  }

  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => new RegExp(`^#{1,${level}}\\s`).test(line))

  return end === -1 ? rest : rest.slice(0, end)
}

function linkTargets(markdown: string): string[] {
  return [...markdown.matchAll(/\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)].map((match) => match[1]!)
}

/** The opening summary: a blockquote before the first `##` that is not the template's placeholder. */
function hasSummary(content: string): boolean {
  const body = content.replace(/^---\r?\n[\s\S]*?\r?\n---/, '')
  const head = body.split(/^##\s/m)[0] ?? ''

  return head.split(/\r?\n/).some((line) => {
    const quote = /^>\s*(.+)$/.exec(line)?.[1]?.trim()
    return quote !== undefined && quote !== '' && !/^_?Summary:/i.test(quote)
  })
}

/**
 * What the note of a closed lesson still lacks. A lesson closed by the one-time migration
 * (`legacy`) is not asked for a prediction or check-in answers, which were never recorded.
 */
export function closedLessonProblems(root: string, topic: string, lesson: Lesson, legacy: boolean): string[] {
  const relative = `notes/${topic}/${lesson.note}`
  const file = path.join(root, relative)

  if (!existsSync(file)) {
    return ['the lesson note does not exist']
  }

  const content = readFileSync(file, 'utf8')
  const cards = extractCards(content)
  const recall = cards.filter((card) => card.kind === 'recall').length
  const interview = cards.filter((card) => card.kind === 'interview').length
  const problems: string[] = []

  if (!hasSummary(content)) {
    problems.push('no opening summary: the learner writes one or two sentences in the blockquote under the title')
  }

  if (recall < MIN_RECALL_CARDS) {
    problems.push(`${recall} recall cards under "Questions this answers", needs ${MIN_RECALL_CARDS}`)
  }

  if (interview < MIN_INTERVIEW_CARDS) {
    problems.push(`${interview} interview cards under "Interview drills", needs ${MIN_INTERVIEW_CARDS}`)
  }

  const evidenceRoot = path.join(root, 'notes', topic, 'labs', ...(lesson.evidence === 'design' ? ['design'] : []))
  const hasEvidence = linkTargets(content).some((target) => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#')) {
      return false
    }

    const resolved = path.resolve(path.dirname(file), target.split('#')[0]!)
    const inside = path.relative(evidenceRoot, resolved)

    return inside !== '' && !inside.startsWith('..') && !path.isAbsolute(inside) && existsSync(resolved)
  })

  if (!hasEvidence) {
    problems.push(
      lesson.evidence === 'design'
        ? `no link to a design artefact under notes/${topic}/labs/design/`
        : `no link to a runnable lab file under notes/${topic}/labs/`,
    )
  }

  if (linkTargets((section(content, 2, 'Sources') ?? []).join('\n')).length === 0) {
    problems.push('no link under "Sources": name the primary source behind the lesson')
  }

  if (!legacy) {
    if (!(section(content, 3, 'My prediction') ?? []).some((line) => line.trim() !== '')) {
      problems.push('nothing under "My prediction": copy the learner\'s prediction there verbatim')
    }

    const rows = (section(content, 2, 'Check-in') ?? []).filter((line) => line.trim().startsWith('|'))

    if (rows.length < 3) {
      problems.push('no answers in the "Check-in" table: copy each answer with its grade and correction')
    }
  }

  return problems
}

function markdownFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    return []
  }

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name)

    if (entry.isDirectory()) {
      return markdownFiles(entryPath)
    }

    return entry.isFile() && entry.name.endsWith('.md') ? [entryPath] : []
  })
}

/** Events that name a topic, module or lesson no course defines. */
function referenceProblems(world: World): Problem[] {
  const courses = new Map(world.courses.map((course) => [course.topic, course]))
  const topics = new Set([...world.index.snapshot.topics.map((topic) => topic.slug), ...courses.keys()])
  const problems: Problem[] = []
  const report = (event: TutorEvent, what: string) =>
    problems.push({ level: 'error', file: 'notes/progress.jsonl', message: `${event.kind} event of ${event.at} names ${what}` })

  for (const event of world.events) {
    if (!('topic' in event) || event.topic === undefined) {
      continue
    }

    const course = courses.get(event.topic)

    if (!topics.has(event.topic)) {
      report(event, `unknown topic "${event.topic}"`)
      continue
    }

    if (course === undefined) {
      // No course file, or one that does not load and is already reported: nothing to compare with.
      if (event.kind === 'lesson' || event.kind === 'check-in' || event.kind === 'exam') {
        report(event, `topic "${event.topic}", which has no valid course`)
      }

      continue
    }

    const modules = new Set(course.modules.map((module) => module.id))

    if ('lesson' in event && event.lesson !== undefined && findLesson(course, event.lesson) === undefined) {
      report(event, `unknown lesson "${event.lesson}" of ${event.topic}`)
    }

    if ('module' in event && event.module !== undefined && !modules.has(event.module)) {
      report(event, `unknown module "${event.module}" of ${event.topic}`)
    }

    if (event.kind === 'placement') {
      for (const moduleId of event.placedOut.filter((candidate) => !modules.has(candidate))) {
        report(event, `unknown module "${moduleId}" of ${event.topic}`)
      }
    }
  }

  return problems
}

/** A lesson closed without a passing check-in since it was last opened. Only the migration may do that. */
function gateProblems(world: World): Problem[] {
  const passed = new Map<string, boolean>()
  const problems: Problem[] = []

  for (const event of world.events) {
    if (event.kind === 'check-in') {
      passed.set(`${event.topic} ${event.lesson}`, event.pass)
    } else if (event.kind === 'lesson') {
      const key = `${event.topic} ${event.lesson}`

      if (event.action === 'opened' || event.action === 'abandoned') {
        passed.delete(key)
      } else if (event.action === 'closed' && event.legacy !== true && passed.get(key) !== true) {
        problems.push({
          level: 'error',
          file: 'notes/progress.jsonl',
          message: `lesson ${key} was closed on ${eventDay(event)} without a passing check-in`,
        })
      }
    }
  }

  return problems
}

function courseProblems(root: string, world: World, course: Course): Problem[] {
  const problems: Problem[] = []
  const state = world.states.get(course.topic)!
  const folder = `notes/${course.topic}`
  const noteOf = new Map<string, string>()

  course.modules.forEach((module, index) => {
    module.lessons.forEach((lesson, position) => {
      const ref = lessonRef(module.id, lesson.id)
      const lessonState = state.modules[index]!.lessons[position]!
      const relative = `${folder}/${lesson.note}`
      const exists = existsSync(path.join(root, relative))

      noteOf.set(lesson.note, ref)

      if (!exists) {
        if (lessonState.status !== 'planned') {
          problems.push({ level: 'error', file: relative, message: `lesson ${ref} is ${lessonState.status} but its note does not exist` })
        }

        return
      }

      const frontmatter = parseFrontmatter(readFileSync(path.join(root, relative), 'utf8')) as Record<string, string | undefined>
      const declared = frontmatter.lesson

      if (declared !== ref) {
        problems.push({
          level: 'error',
          file: relative,
          message: `frontmatter says lesson: ${declared ?? '(missing)'}, the course says ${ref}`,
        })
      }

      if (lessonState.status === 'closed') {
        for (const message of closedLessonProblems(root, course.topic, lesson, lessonState.legacy)) {
          problems.push({ level: 'error', file: relative, message: `closed lesson: ${message}` })
        }
      }
    })
  })

  const lessonsRoot = path.join(root, folder, 'lessons')

  for (const file of markdownFiles(lessonsRoot)) {
    const relative = path.relative(path.join(root, folder), file).split(path.sep).join('/')

    if (!noteOf.has(relative)) {
      problems.push({
        level: 'error',
        file: `${folder}/${relative}`,
        message: 'is under lessons/ but is not a lesson of the course: add it to curriculum/course.json or move it',
      })
    }
  }

  return problems
}

/** Every problem `./tutor check` reports for the repository at `root`. */
export function checkRepository(root: string): Problem[] {
  const world = loadWorld(root)
  const problems: Problem[] = world.problems.map((message) => ({ level: 'error', message }))

  problems.push(...referenceProblems(world), ...gateProblems(world))

  for (const course of world.courses) {
    problems.push(...courseProblems(root, world, course))
  }

  for (const note of world.index.snapshot.notes) {
    const unanswered = note.cards.filter((card) => card.answer === '')

    if (unanswered.length > 0) {
      problems.push({
        level: 'error',
        file: note.path,
        message: `${unanswered.length} ${unanswered.length === 1 ? 'card has' : 'cards have'} no reference answer, first: "${unanswered[0]!.question}"`,
      })
    }
  }

  for (const file of sync(root, { check: true, world }).changed) {
    problems.push({ level: 'error', file, message: 'generated content is stale: run ./tutor sync' })
  }

  const known = new Set(world.index.cards.map((card) => card.id))
  const orphans = new Set(world.events.flatMap((event) => (event.kind === 'review' && !known.has(event.card) ? [event.card] : [])))

  // Only when notes loaded: otherwise every card would look missing.
  if (world.index.snapshot.notes.length > 0) {
    for (const card of orphans) {
      problems.push({
        level: 'warning',
        file: 'notes/progress.jsonl',
        message: `reviews name a card that no note has (reworded or removed question): ${card}`,
      })
    }
  }

  return problems
}

export function formatProblems(problems: readonly Problem[]): string {
  return problems.map((problem) => `${problem.level}: ${problem.file !== undefined ? `${problem.file}: ` : ''}${problem.message}`).join('\n')
}
