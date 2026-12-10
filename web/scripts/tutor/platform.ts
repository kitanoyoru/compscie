import type {
  TutorCourse,
  TutorSession,
  TutorStaleConcept,
  TutorState,
} from '../../src/data/tutor-types.ts'
import { dayKeyOf } from '../../src/lib/calendar.ts'
import { buildBrief } from './brief.ts'
import { lessonRef } from './course.ts'
import { eventDay, type TutorEvent } from './events.ts'
import type { Run } from './git.ts'
import { nextStep } from './render.ts'
import { daysBetween, missedAnswers, questions, reviewsFrom, sessions, shakyCards, weakSpots } from './state.ts'
import { loadWorld, topicTitle, type World } from './world.ts'

/** A concept with cards is stale when nothing touched it for this many days. */
export const STALE_AFTER_DAYS = 30

function courses(world: World): TutorCourse[] {
  const notes = new Map(world.index.snapshot.notes.map((note) => [note.path, note]))

  return world.courses.map((course) => {
    const state = world.states.get(course.topic)!
    const noteAt = (relative: string) => notes.get(`notes/${course.topic}/${relative}`)

    return {
      topic: course.topic,
      title: topicTitle(world, course.topic),
      goal: course.goal,
      next: nextStep(course, state),
      modules: course.modules.map((module, index) => {
        const moduleState = state.modules[index]!

        return {
          id: module.id,
          title: module.title,
          goal: module.goal,
          evidence: module.evidence,
          status: moduleState.status,
          examLab: moduleState.examLab,
          examInterview: moduleState.examInterview,
          reading: module.reading.map((relative) => {
            const note = noteAt(relative)

            return { path: relative, title: note?.title ?? relative, ...(note !== undefined ? { noteSlug: note.slug } : {}) }
          }),
          lessons: module.lessons.map((lesson, position) => {
            const lessonState = moduleState.lessons[position]!
            const note = noteAt(lesson.note)

            return {
              ref: lessonRef(module.id, lesson.id),
              title: lesson.title,
              idea: lesson.idea,
              status: lessonState.status,
              legacy: lessonState.legacy,
              ...(note !== undefined ? { noteSlug: note.slug } : {}),
            }
          }),
        }
      }),
    }
  })
}

/** What each session decided, from the events recorded between its start and its end. */
function sessionResults(events: readonly TutorEvent[]): Map<string, string> {
  const results = new Map<string, string[]>()
  const open = new Set<string>()

  for (const event of events) {
    if (event.kind === 'session-start') {
      open.add(event.id)
      continue
    }

    if (event.kind === 'session-end') {
      open.delete(event.id)
      continue
    }

    const result =
      event.kind === 'check-in'
        ? `check-in ${event.pass ? 'passed' : 'failed'}`
        : event.kind === 'exam'
          ? `exam ${event.part} ${event.pass ? 'passed' : 'failed'}`
          : event.kind === 'lesson' && (event.action === 'closed' || event.action === 'abandoned')
            ? `lesson ${event.action}`
            : event.kind === 'placement' && event.placedOut.length > 0
              ? `placed out: ${event.placedOut.join(', ')}`
              : undefined

    if (result !== undefined) {
      for (const id of open) {
        results.set(id, [...(results.get(id) ?? []), result])
      }
    }
  }

  return new Map([...results].map(([id, list]) => [id, list.join(', ')]))
}

function staleConcepts(world: World, today: string): TutorStaleConcept[] {
  const lastReview = new Map<string, string>()

  for (const review of reviewsFrom(world.events)) {
    lastReview.set(review.cardId, eventDay({ at: review.reviewedAt }))
  }

  const cardsByNote = new Map<string, string[]>()

  for (const card of world.index.cards) {
    cardsByNote.set(card.note.path, [...(cardsByNote.get(card.note.path) ?? []), card.id])
  }

  const closedDay = new Map<string, string>()

  for (const course of world.courses) {
    const state = world.states.get(course.topic)!

    course.modules.forEach((module, index) => {
      module.lessons.forEach((lesson, position) => {
        const day = state.modules[index]!.lessons[position]!.closedDay

        if (day !== undefined) {
          closedDay.set(`notes/${course.topic}/${lesson.note}`, day)
        }
      })
    })
  }

  const stale: TutorStaleConcept[] = []

  for (const topic of world.index.snapshot.topics) {
    if (topic.status !== 'active') {
      continue
    }

    for (const concept of topic.concepts) {
      const notes = world.index.snapshot.notes.filter((note) => note.topicSlug === topic.slug && note.concepts.includes(concept))
      const cards = notes.flatMap((note) => cardsByNote.get(note.path) ?? [])

      if (cards.length === 0) {
        continue
      }

      const days = [...cards.map((card) => lastReview.get(card)), ...notes.map((note) => closedDay.get(note.path))].filter(
        (day): day is string => day !== undefined,
      )
      const lastDay = days.sort().at(-1) ?? null

      if (lastDay === null || daysBetween(lastDay, today) > STALE_AFTER_DAYS) {
        stale.push({ topic: topic.slug, concept, lastDay })
      }
    }
  }

  return stale
}

/** Everything the local platform shows about the tutor's record, in one answer. */
export function platformState(root: string, now: Date, options: { run?: Run } = {}): TutorState {
  const world = loadWorld(root)
  const brief = buildBrief(root, now, options.run !== undefined ? { run: options.run } : {})
  const results = sessionResults(world.events)
  const { reason, ...proposal } = brief.proposal

  return {
    proposal: { ...proposal, title: brief.proposalTitle, reason },
    dueCount: brief.dueCount,
    reviews: reviewsFrom(world.events),
    courses: courses(world),
    weakSpots: weakSpots(world.events),
    shakyCards: shakyCards(world.events),
    missedAnswers: missedAnswers(world.events),
    staleConcepts: staleConcepts(world, dayKeyOf(now)),
    questions: questions(world.events)
      .filter((question) => question.answeredDay === undefined)
      .map(({ id, topic, text, openedDay }) => ({ id, topic, text, openedDay })),
    sessions: sessions(world.events).map((session): TutorSession => {
      const { startedAt: _startedAt, ...rest } = session
      const result = results.get(session.id)

      return { ...rest, ...(result !== undefined ? { result } : {}) }
    }),
    logProblems: brief.logProblems,
  }
}
