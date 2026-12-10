import type { Course } from './course.ts'
import { findLesson } from './course.ts'
import type { ExamPart } from './events.ts'
import { daysBetween, type ModuleState, type SessionRecord, type TopicState } from './state.ts'

/** Days without a session after which the learner, or a topic, counts as idle. */
export const IDLE_DAYS = 7
/** Due cards at which the day goes to review only. */
export const BACKLOG_CARDS = 15

export type Proposal =
  | { type: 'core' | 'depth' | 'check-in'; topic: string; lesson: string; reason: string }
  | { type: 'exam'; topic: string; module: string; part: ExamPart; reason: string }
  | { type: 'module-entry'; topic: string; module: string; reason: string }
  | { type: 'placement'; topic: string; reason: string }
  | { type: 'review'; reason: string }
  | { type: 'none'; reason: string }

export interface ProposalInput {
  /** The local day the proposal is for, `YYYY-MM-DD`. */
  today: string
  topics: readonly { slug: string; status: string }[]
  courses: readonly Course[]
  states: ReadonlyMap<string, TopicState>
  /** Every session, oldest first. */
  sessions: readonly SessionRecord[]
  dueCount: number
  /** A lesson is closed but its branch is not merged yet. */
  pendingLesson: boolean
  /** Topic of the most recent lesson event, in any topic. */
  lastLessonTopic?: string
}

const NEXT_PHASE = { open: 'core', 'core-done': 'depth', 'depth-done': 'check-in' } as const

function unfinished(module: ModuleState): boolean {
  return module.status !== 'complete' && module.status !== 'placed-out'
}

function exam(course: Course, module: ModuleState): Proposal {
  const title = course.modules.find((candidate) => candidate.id === module.id)?.title ?? module.id

  return {
    type: 'exam',
    topic: course.topic,
    module: module.id,
    part: module.examLab ? 'interview' : 'lab',
    reason: `Every lesson of "${title}" is closed and the module exam is not passed.`,
  }
}

/**
 * The next step inside one topic, ignoring an open lesson: a pending module exam first, then the
 * current module, then the modules after it, wrapping.
 */
export function nextInTopic(course: Course, state: TopicState): Proposal | undefined {
  if (course.modules.length === 0) {
    return { type: 'placement', topic: course.topic, reason: 'The course has no modules yet.' }
  }

  const awaiting = state.modules.find((module) => module.status === 'awaiting-exam')

  if (awaiting !== undefined) {
    return exam(course, awaiting)
  }

  const start = Math.max(
    0,
    state.modules.findIndex((module) => module.id === state.currentModule),
  )

  for (let step = 0; step < state.modules.length; step += 1) {
    const index = (start + step) % state.modules.length
    const module = state.modules[index]!
    const outline = course.modules[index]!

    if (!unfinished(module)) {
      continue
    }

    if (outline.lessons.length === 0) {
      return {
        type: 'module-entry',
        topic: course.topic,
        module: module.id,
        reason: `"${outline.title}" has no lessons yet: a short entry quiz decides whether to skip it or plan them.`,
      }
    }

    const planned = module.lessons.find((lesson) => lesson.status === 'planned')

    if (planned !== undefined) {
      const title = findLesson(course, planned.ref)?.lesson.title ?? planned.ref

      return { type: 'core', topic: course.topic, lesson: planned.ref, reason: `"${title}" is the next lesson of "${outline.title}".` }
    }
  }

  return undefined
}

/** What to do today. The rules run in order and the first that applies wins. */
export function propose(input: ProposalInput): Proposal {
  const active = new Set(input.topics.filter((topic) => topic.status === 'active').map((topic) => topic.slug))
  const courses = input.courses
    .filter((course) => active.has(course.topic) && input.states.has(course.topic))
    .sort((left, right) => left.topic.localeCompare(right.topic))
  const stateOf = (course: Course): TopicState => input.states.get(course.topic)!

  if (input.pendingLesson) {
    return {
      type: 'review',
      reason: 'A closed lesson waits for its pull request to merge. Review only until it lands: run ./tutor lesson land.',
    }
  }

  // An open lesson wins even in a topic that was paused meanwhile: one lesson is open at a time.
  for (const course of input.courses) {
    for (const module of input.states.get(course.topic)?.modules ?? []) {
      for (const lesson of module.lessons) {
        if (lesson.status === 'open' || lesson.status === 'core-done' || lesson.status === 'depth-done') {
          const title = findLesson(course, lesson.ref)?.lesson.title ?? lesson.ref
          const type = NEXT_PHASE[lesson.status]

          return { type, topic: course.topic, lesson: lesson.ref, reason: `"${title}" is open: the ${type} session is next.` }
        }
      }
    }
  }

  const lastSession = input.sessions.at(-1)
  const idle = lastSession === undefined ? 0 : daysBetween(lastSession.day, input.today)

  if (idle >= IDLE_DAYS) {
    return { type: 'review', reason: `${idle} days since the last session: review first, nothing new today.` }
  }

  if (input.dueCount >= BACKLOG_CARDS) {
    return { type: 'review', reason: `${input.dueCount} cards are due: clear the backlog first, nothing new today.` }
  }

  const main = courses.find((course) => course.topic === input.lastLessonTopic)
  const mainFirst = main === undefined ? courses : [main, ...courses.filter((course) => course !== main)]

  for (const course of mainFirst) {
    const awaiting = stateOf(course).modules.find((module) => module.status === 'awaiting-exam')

    if (awaiting !== undefined) {
      return exam(course, awaiting)
    }
  }

  // Stay on the main topic unless another active topic sat idle: then the one idle longest goes first.
  const idleDays = (course: Course): number => {
    const last = stateOf(course).lastSessionDay
    return last === undefined ? Number.POSITIVE_INFINITY : daysBetween(last, input.today)
  }
  const rested = courses
    .filter((course) => course !== main && idleDays(course) >= IDLE_DAYS)
    .sort((left, right) => idleDays(right) - idleDays(left) || left.topic.localeCompare(right.topic))
  const order = [...rested, ...mainFirst.filter((course) => !rested.includes(course))]

  for (const course of order) {
    const next = nextInTopic(course, stateOf(course))

    if (next !== undefined) {
      return rested.includes(course) && main !== undefined
        ? { ...next, reason: `${next.reason} This topic has had no session for ${IDLE_DAYS} days or more.` }
        : next
    }
  }

  return {
    type: 'none',
    reason:
      courses.length === 0
        ? 'No active topic has a course yet. Start one with a placement session.'
        : 'Every module of every active course is complete or placed out.',
  }
}
