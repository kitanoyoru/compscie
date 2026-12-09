import type { QuizCard, ScheduledCard } from '../../src/domain/quiz.ts'

/** Cards in the warm-up of a teaching session. */
export const WARMUP_LIMIT = 5
/** Cards in a review-only session. */
export const REVIEW_SESSION_LIMIT = 12
/** Most warm-up cards from one topic, so topics interleave. */
export const PER_TOPIC_LIMIT = 3

export interface WarmupCard {
  id: string
  kind: 'recall' | 'interview'
  question: string
  /** The reference answer the tutor grades against. Never shown before the learner answers. */
  answer: string
  topic: string
  notePath: string
  reason: 'due' | 'weak' | 'new'
}

export interface WarmupInput {
  /** Due cards, most overdue first. */
  due: readonly ScheduledCard[]
  /** Never-reviewed cards in study order. With `newLimit`, pass all of them, not only today's. */
  fresh: readonly QuizCard[]
  /**
   * How many new cards may still be introduced today. Give it together with the whole backlog in
   * `fresh`: when one topic is full, the warm-up then goes on to the next topics instead of
   * staying short. Without it every card in `fresh` is allowed.
   */
  newLimit?: number
  /** Cards of open weak spots, oldest weak spot first. */
  weakCardIds: readonly string[]
  /** Every card that exists now; an id outside this list is skipped. */
  cards: readonly QuizCard[]
  limit: number
  /** Defaults to `PER_TOPIC_LIMIT`. A review-only session passes its own limit to lift the cap. */
  perTopic?: number
  /** Cards already answered today: a weak card among them is not pulled in early again. */
  reviewedToday?: ReadonlySet<string>
}

/**
 * The cards to ask, in order: one card tied to an open weak spot, then due cards, then new
 * ones, never more than the per-topic limit from one topic.
 */
export function selectWarmup(input: WarmupInput): WarmupCard[] {
  const perTopic = input.perTopic ?? PER_TOPIC_LIMIT
  const known = new Map(input.cards.map((card) => [card.id, card]))
  const picked: WarmupCard[] = []
  const fromTopic = new Map<string, number>()

  const add = (card: QuizCard, reason: WarmupCard['reason']): boolean => {
    const topic = card.note.topicSlug
    const count = fromTopic.get(topic) ?? 0

    if (picked.length >= input.limit || count >= perTopic || picked.some((item) => item.id === card.id)) {
      return false
    }

    fromTopic.set(topic, count + 1)
    picked.push({
      id: card.id,
      kind: card.kind,
      question: card.question,
      answer: card.answer,
      topic,
      notePath: card.note.path,
      reason,
    })

    return true
  }

  const weak = new Set(input.weakCardIds)
  const dueWeak = input.due.find((item) => weak.has(item.card.id) && known.has(item.card.id))?.card
  const earlyWeak = input.weakCardIds
    .filter((cardId) => input.reviewedToday?.has(cardId) !== true)
    .map((cardId) => known.get(cardId))
    .find((card) => card !== undefined)
  const weakCard = dueWeak ?? earlyWeak

  if (weakCard !== undefined) {
    add(weakCard, 'weak')
  }

  for (const item of input.due) {
    if (known.has(item.card.id)) {
      add(item.card, 'due')
    }
  }

  let allowed = input.newLimit ?? input.fresh.length

  for (const card of input.fresh) {
    if (allowed <= 0 || picked.length >= input.limit) {
      break
    }

    if (add(card, 'new')) {
      allowed -= 1
    }
  }

  return picked
}
