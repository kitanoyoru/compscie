import type { NoteSummary, TopicSummary } from '../../src/data/types.ts'
import { quizCards, type QuizCard } from '../../src/domain/quiz.ts'
import { collectNotesSnapshot } from '../repository-data.mjs'

export interface NotesSnapshot {
  topics: TopicSummary[]
  notes: NoteSummary[]
}

export interface CardIndex {
  snapshot: NotesSnapshot
  /** Every card in study order, with the same ids the platform uses. */
  cards: QuizCard[]
}

/**
 * Topics, notes and cards of the repository at `root`, read with the platform's own parser so a
 * card has one id everywhere. Throws what the parser throws: a missing README, an unknown concept.
 */
export function collectCards(root: string): CardIndex {
  const snapshot = collectNotesSnapshot(root) as NotesSnapshot

  return { snapshot, cards: quizCards(snapshot) }
}
