/**
 * What the local platform reads from the tutor API (`GET <base>api/tutor/state`). The tool in
 * `scripts/tutor/` builds it from the course outlines and `notes/progress.jsonl`; the app only
 * displays it. Types only: this file is shared by both and must not import runtime code.
 */

export type TutorLessonStatus = 'planned' | 'open' | 'core-done' | 'depth-done' | 'closed'

export type TutorModuleStatus = 'planned' | 'in-progress' | 'awaiting-exam' | 'complete' | 'placed-out'

export interface TutorLesson {
  /** `<module id>/<lesson id>`. */
  ref: string
  title: string
  idea: string
  status: TutorLessonStatus
  /** Taught before the tutor kept records: no prediction and no check-in answers exist. */
  legacy: boolean
  /** Slug of the lesson note on the platform, once the note exists. */
  noteSlug?: string
}

export interface TutorReading {
  /** Path inside the topic folder, as the course outline gives it. */
  path: string
  title: string
  /** Slug of the note on the platform; absent when the path is not a note. */
  noteSlug?: string
}

export interface TutorModule {
  id: string
  title: string
  goal: string
  evidence: string
  status: TutorModuleStatus
  examLab: boolean
  examInterview: boolean
  reading: TutorReading[]
  lessons: TutorLesson[]
}

export interface TutorCourse {
  topic: string
  title: string
  goal: string
  /** The next step in this topic, as one sentence. */
  next: string
  modules: TutorModule[]
}

export interface TutorReview {
  cardId: string
  reviewedAt: string
  outcome: 'success' | 'needs-review'
}

export interface TutorWeakSpot {
  id: string
  topic: string
  concept: string
  statement: string
  origin: string
  card: string
  openedDay: string
  resolvedDay?: string
}

export interface TutorMissedAnswer {
  topic: string
  lesson?: string
  module?: string
  question: string
  grade: string
  day: string
  source: 'check-in' | 'exam'
}

export interface TutorStaleConcept {
  topic: string
  concept: string
  /** The last day a card of the concept was reviewed or a lesson covering it closed; `null` when never. */
  lastDay: string | null
}

export interface TutorQuestion {
  id: string
  topic: string
  text: string
  openedDay: string
}

export interface TutorSession {
  id: string
  by: string
  type: string
  topic?: string
  lesson?: string
  module?: string
  day: string
  minutes?: number
  summary?: string
  handoff?: string
  /** False while the session has a start and no end. */
  closed: boolean
  warmup: { asked: number; success: number }
  /** What the session decided, such as "check-in passed" or "exam lab failed". */
  result?: string
}

export interface TutorProposal {
  type: string
  topic?: string
  lesson?: string
  module?: string
  part?: string
  title: string
  reason: string
}

export interface TutorState {
  proposal: TutorProposal
  dueCount: number
  /** Every live card review, oldest first. */
  reviews: TutorReview[]
  courses: TutorCourse[]
  weakSpots: TutorWeakSpot[]
  shakyCards: string[]
  missedAnswers: TutorMissedAnswer[]
  staleConcepts: TutorStaleConcept[]
  /** Questions the learner parked that are not answered yet. */
  questions: TutorQuestion[]
  /** Every session, oldest first. */
  sessions: TutorSession[]
  logProblems: string[]
}
