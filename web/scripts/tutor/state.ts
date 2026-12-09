import type { CardReview } from '../../src/domain/personal-types.ts'
import type { Course } from './course.ts'
import { lessonRef } from './course.ts'
import { eventDay } from './events.ts'
import type { Agent, CheckInResult, ExamPart, Grade, SessionType, TutorEvent, WeakOrigin } from './events.ts'

export type LessonStatus = 'planned' | 'open' | 'core-done' | 'depth-done' | 'closed'
export type ModuleStatus = 'planned' | 'in-progress' | 'awaiting-exam' | 'complete' | 'placed-out'

export interface LessonState {
  ref: string
  status: LessonStatus
  /** Closed by the one-time migration, without a prediction or a recorded check-in. */
  legacy: boolean
  openedDay?: string
  closedDay?: string
  /** The latest check-in since the lesson was last opened. */
  checkIn?: { pass: boolean; day: string; results: CheckInResult[] }
}

export interface ModuleState {
  id: string
  status: ModuleStatus
  examLab: boolean
  examInterview: boolean
  lessons: LessonState[]
}

export interface TopicState {
  topic: string
  modules: ModuleState[]
  /** The module of the most recent lesson activity. */
  currentModule?: string
  lastLessonDay?: string
  lastSessionDay?: string
}

export interface WeakSpot {
  id: string
  topic: string
  concept: string
  statement: string
  origin: WeakOrigin
  card: string
  openedDay: string
  resolvedDay?: string
}

export interface OpenQuestion {
  id: string
  topic: string
  text: string
  openedDay: string
  answeredDay?: string
  answer?: string
}

export interface SessionRecord {
  id: string
  by: Agent
  type: SessionType
  topic?: string
  lesson?: string
  module?: string
  day: string
  startedAt: string
  minutes?: number
  summary?: string
  handoff?: string
  /** False while the session has a start and no end: the agent may have died mid-session. */
  closed: boolean
  warmup: { asked: number; success: number }
}

export interface MissedAnswer {
  topic: string
  lesson?: string
  module?: string
  question: string
  grade: Grade
  day: string
  source: 'check-in' | 'exam'
}

export interface ExamRecord {
  topic: string
  module: string
  part: ExamPart
  pass: boolean
  day: string
  /** Mean of every score of a mock interview, to one decimal. */
  average?: number
}

/** Whole days from one `YYYY-MM-DD` day to another; positive when `toDay` is later. */
export function daysBetween(fromDay: string, toDay: string): number {
  const utc = (day: string) => {
    const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
    return Date.UTC(year, month - 1, date)
  }

  return Math.round((utc(toDay) - utc(fromDay)) / 86_400_000)
}

function reviewKey(card: string, at: string): string {
  return `${card}\n${at}`
}

/** Review events that no later `review-undo` voided, in file order. */
function liveReviews(events: readonly TutorEvent[]): Extract<TutorEvent, { kind: 'review' }>[] {
  const undone = new Map<string, number>()

  for (const event of events) {
    if (event.kind === 'review-undo') {
      const key = reviewKey(event.card, event.reviewAt)
      undone.set(key, (undone.get(key) ?? 0) + 1)
    }
  }

  return events.flatMap((event) => {
    if (event.kind !== 'review') {
      return []
    }

    const key = reviewKey(event.card, event.at)
    const pending = undone.get(key) ?? 0

    if (pending > 0) {
      undone.set(key, pending - 1)
      return []
    }

    return [event]
  })
}

/**
 * The review record in the shape the shared scheduler reads, oldest first. Reviews are ordered by
 * their own time, not by their place in the log: reviews imported from a browser are appended
 * long after they were made.
 */
export function reviewsFrom(events: readonly TutorEvent[]): CardReview[] {
  return liveReviews(events)
    .map((event, index) => ({ review: { cardId: event.card, reviewedAt: event.at, outcome: event.outcome }, at: Date.parse(event.at), index }))
    .sort((left, right) => left.at - right.at || left.index - right.index)
    .map((item) => item.review)
}

function moduleStatus(lessons: readonly LessonState[], placedOut: boolean, lab: boolean, interview: boolean): ModuleStatus {
  if (placedOut) {
    return 'placed-out'
  }

  if (lab && interview) {
    return 'complete'
  }

  if (lessons.length > 0 && lessons.every((lesson) => lesson.status === 'closed')) {
    return 'awaiting-exam'
  }

  return lessons.some((lesson) => lesson.status !== 'planned') ? 'in-progress' : 'planned'
}

/** Lesson and module status of one course, replayed from the events of its topic. */
export function topicState(course: Course, events: readonly TutorEvent[]): TopicState {
  const lessons = new Map<string, LessonState>()

  for (const module of course.modules) {
    for (const lesson of module.lessons) {
      const ref = lessonRef(module.id, lesson.id)
      lessons.set(ref, { ref, status: 'planned', legacy: false })
    }
  }

  const placedOut = new Set<string>()
  const passed = new Set<string>()
  let currentModule: string | undefined
  let lastLessonDay: string | undefined
  let lastSessionDay: string | undefined

  for (const event of events) {
    if (event.kind === 'session-start' && event.topic === course.topic) {
      lastSessionDay = eventDay(event)
    } else if (event.kind === 'placement' && event.topic === course.topic) {
      event.placedOut.forEach((moduleId) => placedOut.add(moduleId))
    } else if (event.kind === 'exam' && event.topic === course.topic && event.pass) {
      passed.add(`${event.module}/${event.part}`)
    } else if (event.kind === 'check-in' && event.topic === course.topic) {
      const lesson = lessons.get(event.lesson)

      if (lesson !== undefined) {
        lesson.checkIn = { pass: event.pass, day: eventDay(event), results: event.results }
      }
    } else if (event.kind === 'lesson' && event.topic === course.topic) {
      const lesson = lessons.get(event.lesson)

      if (lesson === undefined) {
        continue
      }

      const day = eventDay(event)
      lastLessonDay = day
      currentModule = event.lesson.split('/')[0]

      if (event.legacy === true) {
        lesson.legacy = true
      }

      switch (event.action) {
        case 'opened':
          lesson.status = 'open'
          lesson.openedDay = day
          delete lesson.closedDay
          delete lesson.checkIn
          break
        case 'core-done':
        case 'depth-done':
          lesson.status = event.action
          break
        case 'closed':
          lesson.status = 'closed'
          lesson.closedDay = day
          break
        case 'abandoned':
          lesson.status = 'planned'
          delete lesson.openedDay
          delete lesson.closedDay
          delete lesson.checkIn
          break
      }
    }
  }

  const modules = course.modules.map((module) => {
    const states = module.lessons.map((lesson) => lessons.get(lessonRef(module.id, lesson.id))!)
    const examLab = passed.has(`${module.id}/lab`)
    const examInterview = passed.has(`${module.id}/interview`)

    return {
      id: module.id,
      status: moduleStatus(states, placedOut.has(module.id), examLab, examInterview),
      examLab,
      examInterview,
      lessons: states,
    }
  })

  return {
    topic: course.topic,
    modules,
    ...(currentModule !== undefined ? { currentModule } : {}),
    ...(lastLessonDay !== undefined ? { lastLessonDay } : {}),
    ...(lastSessionDay !== undefined ? { lastSessionDay } : {}),
  }
}

/** The one lesson that is open, in any topic. The tool never opens a second one. */
export function openLesson(courses: readonly Course[], events: readonly TutorEvent[]): { topic: string; ref: string; status: LessonStatus } | undefined {
  for (const course of courses) {
    for (const module of topicState(course, events).modules) {
      const lesson = module.lessons.find((candidate) => candidate.status !== 'planned' && candidate.status !== 'closed')

      if (lesson !== undefined) {
        return { topic: course.topic, ref: lesson.ref, status: lesson.status }
      }
    }
  }

  return undefined
}

/**
 * Every weak spot, oldest first. One resolves on a `resolved` event, or by itself once its card
 * has two clean reviews on different days after it was opened; a shaky review starts the count over.
 */
export function weakSpots(events: readonly TutorEvent[]): WeakSpot[] {
  const live = new Set(liveReviews(events))
  const spots: (WeakSpot & { cleanDays: Set<string>; openedAt: number })[] = []

  for (const event of events) {
    if (event.kind === 'weak-spot' && event.action === 'opened') {
      spots.push({
        id: event.id,
        topic: event.topic,
        concept: event.concept,
        statement: event.statement,
        origin: event.origin,
        card: event.card,
        openedDay: eventDay(event),
        cleanDays: new Set(),
        openedAt: Date.parse(event.at),
      })
    } else if (event.kind === 'weak-spot') {
      const spot = spots.find((candidate) => candidate.id === event.id && candidate.resolvedDay === undefined)

      if (spot !== undefined) {
        spot.resolvedDay = eventDay(event)
      }
    } else if (event.kind === 'review' && live.has(event)) {
      for (const spot of spots) {
        // A review made before the spot was opened says nothing about it, wherever it sits in the log.
        if (spot.card !== event.card || spot.resolvedDay !== undefined || Date.parse(event.at) < spot.openedAt) {
          continue
        }

        if (event.outcome === 'needs-review') {
          spot.cleanDays.clear()
          continue
        }

        spot.cleanDays.add(eventDay(event))

        if (spot.cleanDays.size >= 2) {
          spot.resolvedDay = eventDay(event)
        }
      }
    }
  }

  return spots.map(({ cleanDays: _cleanDays, openedAt: _openedAt, ...spot }) => spot)
}

/** Every question the learner parked for later, oldest first. */
export function questions(events: readonly TutorEvent[]): OpenQuestion[] {
  const list: OpenQuestion[] = []

  for (const event of events) {
    if (event.kind !== 'question') {
      continue
    }

    if (event.action === 'opened') {
      list.push({ id: event.id, topic: event.topic, text: event.text, openedDay: eventDay(event) })
      continue
    }

    const question = list.find((candidate) => candidate.id === event.id && candidate.answeredDay === undefined)

    if (question !== undefined) {
      question.answeredDay = eventDay(event)

      if (event.answer !== undefined && event.answer !== '') {
        question.answer = event.answer
      }
    }
  }

  return list
}

/** Every session, oldest first, with the warm-up reviews its agent recorded while it was open. */
export function sessions(events: readonly TutorEvent[]): SessionRecord[] {
  const live = new Set(liveReviews(events))
  const list: SessionRecord[] = []
  const open = new Map<string, SessionRecord>()

  for (const event of events) {
    if (event.kind === 'session-start') {
      const record: SessionRecord = {
        id: event.id,
        by: event.by,
        type: event.type,
        ...(event.topic !== undefined ? { topic: event.topic } : {}),
        ...(event.lesson !== undefined ? { lesson: event.lesson } : {}),
        ...(event.module !== undefined ? { module: event.module } : {}),
        day: eventDay(event),
        startedAt: event.at,
        closed: false,
        warmup: { asked: 0, success: 0 },
      }

      list.push(record)
      open.set(event.id, record)
    } else if (event.kind === 'session-end') {
      const record = open.get(event.id)

      if (record !== undefined) {
        record.closed = true
        record.summary = event.summary
        record.handoff = event.handoff
        record.minutes = Math.max(0, Math.round((Date.parse(event.at) - Date.parse(record.startedAt)) / 60_000))
        open.delete(event.id)
      }
    } else if (event.kind === 'review' && live.has(event)) {
      for (const record of open.values()) {
        if (record.by === event.by) {
          record.warmup.asked += 1
          record.warmup.success += event.outcome === 'success' ? 1 : 0
        }
      }
    }
  }

  return list
}

/** Cards whose last answer was shaky, or that lapsed at least twice in their last five reviews. */
export function shakyCards(events: readonly TutorEvent[]): string[] {
  const byCard = new Map<string, CardReview[]>()

  for (const review of reviewsFrom(events)) {
    const list = byCard.get(review.cardId) ?? []
    list.push(review)
    byCard.set(review.cardId, list)
  }

  return [...byCard]
    .filter(([, list]) => {
      const recent = list.slice(-5)

      return recent.at(-1)?.outcome === 'needs-review' || recent.filter((review) => review.outcome === 'needs-review').length >= 2
    })
    .map(([card]) => card)
}

/** Check-in answers that were not clean and mock-interview answers scored 2 or lower on correctness. */
export function missedAnswers(events: readonly TutorEvent[]): MissedAnswer[] {
  return events.flatMap((event): MissedAnswer[] => {
    if (event.kind === 'check-in') {
      return event.results
        .filter((result) => result.grade !== 'correct' || result.hint)
        .map((result) => ({
          topic: event.topic,
          lesson: event.lesson,
          question: result.question,
          grade: result.grade === 'correct' ? 'partial' : result.grade,
          day: eventDay(event),
          source: 'check-in',
        }))
    }

    if (event.kind === 'exam') {
      return (event.scores ?? [])
        .filter((item) => item.correctness <= 2)
        .map((item) => ({
          topic: event.topic,
          module: event.module,
          question: item.question,
          grade: item.correctness === 1 ? 'wrong' : 'partial',
          day: eventDay(event),
          source: 'exam',
        }))
    }

    return []
  })
}

/** Every exam attempt, oldest first. */
export function exams(events: readonly TutorEvent[]): ExamRecord[] {
  return events.flatMap((event): ExamRecord[] => {
    if (event.kind !== 'exam') {
      return []
    }

    const all = (event.scores ?? []).flatMap((item) => [item.correctness, item.depth, item.tradeoffs, item.production])

    return [
      {
        topic: event.topic,
        module: event.module,
        part: event.part,
        pass: event.pass,
        day: eventDay(event),
        ...(all.length > 0 ? { average: Math.round((all.reduce((sum, value) => sum + value, 0) / all.length) * 10) / 10 } : {}),
      },
    ]
  })
}
