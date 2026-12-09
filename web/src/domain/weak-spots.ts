import type { TopicSummary } from '../data/types'
import type { TutorMissedAnswer, TutorStaleConcept, TutorState, TutorWeakSpot } from '../data/tutor-types'
import type { QuizCard } from './quiz'

/** Concept of a shaky card whose note names none. */
export const NO_CONCEPT = 'Other'

/** Missed answers shown per topic; older ones are counted, not listed. */
export const VISIBLE_MISSED = 6

export interface OpenWeakSpot extends TutorWeakSpot {
  /** The card that tests the weak spot, when its note still has it. */
  readonly cardRef?: QuizCard
}

export interface ConceptWeakness {
  readonly concept: string
  readonly spots: readonly OpenWeakSpot[]
  /** Cards answered shakily that no open weak spot already covers. */
  readonly shaky: readonly QuizCard[]
  readonly stale?: TutorStaleConcept
}

export interface TopicWeakness {
  readonly topic: string
  readonly concepts: readonly ConceptWeakness[]
  /** Newest first, at most `VISIBLE_MISSED`. */
  readonly missed: readonly TutorMissedAnswer[]
  readonly olderMissed: number
}

type Mutable = { spots: OpenWeakSpot[]; shaky: QuizCard[]; stale?: TutorStaleConcept }

/**
 * Everything the record says the learner is unsure about, by topic and then by concept: open
 * weak spots, shaky cards, concepts nothing has touched for a while, and missed answers.
 * A topic with nothing to show is left out.
 */
export function groupWeakSpots(
  state: Pick<TutorState, 'weakSpots' | 'shakyCards' | 'staleConcepts' | 'missedAnswers'>,
  cards: readonly QuizCard[],
  topics: readonly Pick<TopicSummary, 'slug' | 'title' | 'concepts'>[],
): TopicWeakness[] {
  const cardsById = new Map(cards.map((card) => [card.id, card]))
  const byTopic = new Map<string, Map<string, Mutable>>()

  function group(topic: string, concept: string): Mutable {
    const concepts = byTopic.get(topic) ?? new Map<string, Mutable>()
    const entry = concepts.get(concept) ?? { spots: [], shaky: [] }

    byTopic.set(topic, concepts)
    concepts.set(concept, entry)

    return entry
  }

  const covered = new Set<string>()

  for (const spot of state.weakSpots) {
    if (spot.resolvedDay !== undefined) {
      continue
    }

    const cardRef = cardsById.get(spot.card)

    covered.add(spot.card)
    group(spot.topic, spot.concept).spots.push(cardRef === undefined ? spot : { ...spot, cardRef })
  }

  for (const id of state.shakyCards) {
    const card = cardsById.get(id)

    if (card !== undefined && !covered.has(id)) {
      group(card.note.topicSlug, card.note.concepts[0] ?? NO_CONCEPT).shaky.push(card)
    }
  }

  for (const stale of state.staleConcepts) {
    group(stale.topic, stale.concept).stale = stale
  }

  const missedByTopic = new Map<string, TutorMissedAnswer[]>()

  for (const answer of state.missedAnswers) {
    missedByTopic.set(answer.topic, [...(missedByTopic.get(answer.topic) ?? []), answer])
  }

  const order = new Map(topics.map((topic, index) => [topic.slug, { index, concepts: topic.concepts }]))
  const slugs = [...new Set([...byTopic.keys(), ...missedByTopic.keys()])].sort(
    (left, right) => (order.get(left)?.index ?? Infinity) - (order.get(right)?.index ?? Infinity) || left.localeCompare(right),
  )

  return slugs.map((topic) => {
    const known = order.get(topic)?.concepts ?? []
    const rank = (concept: string): number => {
      const index = known.indexOf(concept)

      return index === -1 ? known.length : index
    }
    const concepts = [...(byTopic.get(topic) ?? new Map<string, Mutable>())]
      .sort(([left], [right]) => rank(left) - rank(right) || left.localeCompare(right))
      .map(([concept, entry]) => ({ concept, ...entry }))
    // The record is oldest first; equal days keep their order, so the latest answer leads.
    const missed = [...(missedByTopic.get(topic) ?? [])].reverse().sort((left, right) => right.day.localeCompare(left.day))

    return { topic, concepts, missed: missed.slice(0, VISIBLE_MISSED), olderMissed: Math.max(0, missed.length - VISIBLE_MISSED) }
  })
}

/** How many separate things the groups list, for the card's summary line. */
export function countWeakSpots(groups: readonly TopicWeakness[]): { spots: number; shaky: number; stale: number; missed: number } {
  const concepts = groups.flatMap((group) => group.concepts)

  return {
    spots: concepts.reduce((sum, concept) => sum + concept.spots.length, 0),
    shaky: concepts.reduce((sum, concept) => sum + concept.shaky.length, 0),
    stale: concepts.filter((concept) => concept.stale !== undefined).length,
    missed: groups.reduce((sum, group) => sum + group.missed.length + group.olderMissed, 0),
  }
}
