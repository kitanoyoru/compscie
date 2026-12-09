import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

/** The one learning record, for every topic: one JSON event per line, appended and never rewritten. */
export const LOG_PATH = 'notes/progress.jsonl'

export const AGENTS = ['claude', 'codex', 'hermes', 'web', 'retrofit'] as const
export type Agent = (typeof AGENTS)[number]

export const SESSION_TYPES = ['core', 'depth', 'check-in', 'exam', 'placement', 'module-entry', 'review'] as const
export type SessionType = (typeof SESSION_TYPES)[number]

export const OUTCOMES = ['success', 'needs-review'] as const
export type Outcome = (typeof OUTCOMES)[number]

export const GRADES = ['correct', 'partial', 'wrong'] as const
export type Grade = (typeof GRADES)[number]

export const WEAK_ORIGINS = ['check-in', 'warm-up', 'exam', 'placement', 'session'] as const
export type WeakOrigin = (typeof WEAK_ORIGINS)[number]

export const LESSON_ACTIONS = ['opened', 'core-done', 'depth-done', 'closed', 'abandoned'] as const
export type LessonAction = (typeof LESSON_ACTIONS)[number]

export const EXAM_PARTS = ['lab', 'interview'] as const
export type ExamPart = (typeof EXAM_PARTS)[number]

export interface CheckInResult {
  question: string
  grade: Grade
  /** An answer that needed a hint counts as partial, whatever its grade. */
  hint: boolean
}

/** One mock-interview answer, each aspect scored 1 (missing) to 4 (senior). */
export interface ExamScore {
  question: string
  correctness: number
  depth: number
  tradeoffs: number
  production: number
}

export interface PlacementResult {
  question: string
  grade: Grade
}

interface Base {
  v: 1
  /** Local time of the writer with its UTC offset, such as `2026-12-10T19:03:11+03:00`. */
  at: string
  by: Agent
}

export type TutorEvent =
  | (Base & { kind: 'session-start'; id: string; type: SessionType; topic?: string; lesson?: string; module?: string })
  | (Base & { kind: 'session-end'; id: string; summary: string; handoff: string })
  | (Base & { kind: 'review'; card: string; outcome: Outcome })
  | (Base & { kind: 'review-undo'; card: string; reviewAt: string })
  | (Base & { kind: 'lesson'; topic: string; lesson: string; action: LessonAction; legacy?: true })
  | (Base & { kind: 'check-in'; topic: string; lesson: string; results: CheckInResult[]; pass: boolean })
  | (Base & {
      kind: 'weak-spot'
      action: 'opened'
      id: string
      topic: string
      concept: string
      statement: string
      origin: WeakOrigin
      card: string
    })
  | (Base & { kind: 'weak-spot'; action: 'resolved'; id: string; reason?: string })
  | (Base & { kind: 'question'; action: 'opened'; id: string; topic: string; text: string })
  | (Base & { kind: 'question'; action: 'answered'; id: string; answer?: string })
  | (Base & {
      kind: 'exam'
      topic: string
      module: string
      part: ExamPart
      pass: boolean
      scores?: ExamScore[]
      notes?: string
    })
  | (Base & { kind: 'placement'; topic: string; module?: string; results: PlacementResult[]; placedOut: string[] })

export const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/
export const LESSON_REF_PATTERN = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/
const AT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/

function pad(part: number, width = 2): string {
  return String(part).padStart(width, '0')
}

/** `now` as local time to the second with a numeric UTC offset. */
export function timestamp(now: Date): string {
  const offset = -now.getTimezoneOffset()
  const sign = offset < 0 ? '-' : '+'
  const minutes = Math.abs(offset)
  const day = `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`

  return `${day}T${time}${sign}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/**
 * The calendar day an event belongs to: the date written in its timestamp. It does not depend
 * on the reader's time zone, so generated pages are the same on this machine and in CI.
 */
export function eventDay(event: { at: string }): string {
  return event.at.slice(0, 10)
}

type Fields = Record<string, unknown>
type Rule = (value: unknown) => boolean

const text: Rule = (value) => typeof value === 'string'
const filled: Rule = (value) => typeof value === 'string' && value.trim() !== ''
const id: Rule = (value) => typeof value === 'string' && ID_PATTERN.test(value)
const lessonRef: Rule = (value) => typeof value === 'string' && LESSON_REF_PATTERN.test(value)
const flag: Rule = (value) => typeof value === 'boolean'
const at: Rule = (value) => typeof value === 'string' && AT_PATTERN.test(value) && !Number.isNaN(Date.parse(value))
const oneOf =
  (values: readonly string[]): Rule =>
  (value) =>
    typeof value === 'string' && values.includes(value)
const listOf =
  (rule: Rule): Rule =>
  (value) =>
    Array.isArray(value) && value.every(rule)
const record =
  (rules: Record<string, Rule>): Rule =>
  (value) =>
    typeof value === 'object' && value !== null && Object.entries(rules).every(([key, rule]) => rule((value as Fields)[key]))
const score: Rule = (value) => typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 4

const checkInResult = record({ question: filled, grade: oneOf(GRADES), hint: flag })
const examScore = record({ question: filled, correctness: score, depth: score, tradeoffs: score, production: score })
const placementResult = record({ question: filled, grade: oneOf(GRADES) })

interface Shape {
  required: Record<string, Rule>
  optional?: Record<string, Rule>
}

function shapeOf(event: Fields): Shape | string {
  switch (event.kind) {
    case 'session-start':
      return { required: { id: filled, type: oneOf(SESSION_TYPES) }, optional: { topic: id, lesson: lessonRef, module: id } }
    case 'session-end':
      return { required: { id: filled, summary: text, handoff: text } }
    case 'review':
      return { required: { card: filled, outcome: oneOf(OUTCOMES) } }
    case 'review-undo':
      return { required: { card: filled, reviewAt: at } }
    case 'lesson':
      return {
        required: { topic: id, lesson: lessonRef, action: oneOf(LESSON_ACTIONS) },
        optional: { legacy: (value) => value === true },
      }
    case 'check-in':
      return { required: { topic: id, lesson: lessonRef, results: listOf(checkInResult), pass: flag } }
    case 'weak-spot':
      if (event.action === 'opened') {
        return {
          required: { id: filled, topic: id, concept: filled, statement: filled, origin: oneOf(WEAK_ORIGINS), card: filled },
        }
      }

      return event.action === 'resolved'
        ? { required: { id: filled }, optional: { reason: text } }
        : `unknown weak-spot action: ${String(event.action)}`
    case 'question':
      if (event.action === 'opened') {
        return { required: { id: filled, topic: id, text: filled } }
      }

      return event.action === 'answered'
        ? { required: { id: filled }, optional: { answer: text } }
        : `unknown question action: ${String(event.action)}`
    case 'exam':
      return {
        required: { topic: id, module: id, part: oneOf(EXAM_PARTS), pass: flag },
        optional: { scores: listOf(examScore), notes: text },
      }
    case 'placement':
      return {
        required: { topic: id, results: listOf(placementResult), placedOut: listOf(id) },
        optional: { module: id },
      }
    default:
      return `unknown kind: ${String(event.kind)}`
  }
}

/** `null` when `value` is a well-formed event, otherwise what is wrong with it. */
export function validateEvent(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return 'not a JSON object'
  }

  const event = value as Fields

  if (event.v !== 1) {
    return 'v must be 1'
  }

  if (!at(event.at)) {
    return 'at must be a timestamp with a UTC offset, such as 2026-12-10T19:03:11+03:00'
  }

  if (!oneOf(AGENTS)(event.by)) {
    return `unknown by: ${String(event.by)}`
  }

  const shape = shapeOf(event)

  if (typeof shape === 'string') {
    return shape
  }

  for (const [key, rule] of Object.entries(shape.required)) {
    if (!rule(event[key])) {
      return `${String(event.kind)}: ${key} is missing or invalid`
    }
  }

  for (const [key, rule] of Object.entries(shape.optional ?? {})) {
    if (event[key] !== undefined && !rule(event[key])) {
      return `${String(event.kind)}: ${key} is invalid`
    }
  }

  return null
}

/** Every valid event in file order. A blank line is skipped; a bad line is reported as `line N: reason`. */
export function parseEvents(content: string): { events: TutorEvent[]; problems: string[] } {
  const events: TutorEvent[] = []
  const problems: string[] = []

  content.split('\n').forEach((raw, index) => {
    const line = raw.trim()

    if (line === '') {
      return
    }

    let value: unknown

    try {
      value = JSON.parse(line)
    } catch {
      problems.push(`line ${index + 1}: not valid JSON`)
      return
    }

    const problem = validateEvent(value)

    if (problem === null) {
      events.push(value as TutorEvent)
    } else {
      problems.push(`line ${index + 1}: ${problem}`)
    }
  })

  return { events, problems }
}

/** The event log of the repository at `root`. A missing file is an empty log. */
export function readEvents(root: string): { events: TutorEvent[]; problems: string[] } {
  const file = path.join(root, LOG_PATH)

  return existsSync(file) ? parseEvents(readFileSync(file, 'utf8')) : { events: [], problems: [] }
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\./,
  /\b[0-9a-fA-F]{40,}\b/,
]
const LONG_TOKEN = /[A-Za-z0-9+/=]{40,}/g

/**
 * True for text that looks like a key, token or other credential. The repository is public,
 * so such text never goes into the log. Tuned for prose: a false alarm costs a rewording.
 */
export function looksLikeSecret(value: string): boolean {
  if (SECRET_PATTERNS.some((pattern) => pattern.test(value))) {
    return true
  }

  return (value.match(LONG_TOKEN) ?? []).some((token) => /\d/.test(token) && /[a-z]/.test(token) && /[A-Z]/.test(token))
}

/** The fields people type freely. Card ids, lesson refs and ids are structured and not scanned. */
function freeText(event: TutorEvent): string[] {
  switch (event.kind) {
    case 'session-end':
      return [event.summary, event.handoff]
    case 'check-in':
      return event.results.map((result) => result.question)
    case 'weak-spot':
      return event.action === 'opened' ? [event.concept, event.statement] : [event.reason ?? '']
    case 'question':
      return event.action === 'opened' ? [event.text] : [event.answer ?? '']
    case 'exam':
      return [event.notes ?? '', ...(event.scores ?? []).map((item) => item.question)]
    case 'placement':
      return event.results.map((result) => result.question)
    default:
      return []
  }
}

/** Appends one event as one line. Refuses a malformed event and credential-like free text. */
export function appendEvent(root: string, event: TutorEvent): void {
  const problem = validateEvent(event)

  if (problem !== null) {
    throw new Error(`Refusing to record an invalid event: ${problem}`)
  }

  if (freeText(event).some(looksLikeSecret)) {
    throw new Error(
      'Refusing to record text that looks like a credential. This repository is public: reword it without keys, tokens or hashes.',
    )
  }

  const file = path.join(root, LOG_PATH)
  mkdirSync(path.dirname(file), { recursive: true })

  // A crash mid-append can leave a line without its newline; start the new event on its own line.
  const current = existsSync(file) ? readFileSync(file, 'utf8') : ''
  const separator = current === '' || current.endsWith('\n') ? '' : '\n'

  appendFileSync(file, `${separator}${JSON.stringify(event)}\n`)
}

/** Pass means no wrong answer and at most one partial, where a hinted answer counts as partial. */
export function checkInPasses(results: readonly CheckInResult[]): boolean {
  if (results.length === 0 || results.some((result) => result.grade === 'wrong')) {
    return false
  }

  return results.filter((result) => result.grade === 'partial' || result.hint).length <= 1
}

/** Pass means an average of at least 3 over every score and no correctness score of 1. */
export function interviewPasses(scores: readonly ExamScore[]): boolean {
  if (scores.length === 0 || scores.some((item) => item.correctness === 1)) {
    return false
  }

  const all = scores.flatMap((item) => [item.correctness, item.depth, item.tradeoffs, item.production])

  return all.reduce((sum, value) => sum + value, 0) / all.length >= 3
}
