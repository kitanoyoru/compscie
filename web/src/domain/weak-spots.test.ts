import { describe, expect, it } from 'vitest'

import { repositorySnapshot } from '../data/generated/repository'
import type { TutorMissedAnswer, TutorWeakSpot } from '../data/tutor-types'
import { quizCards } from './quiz'
import { NO_CONCEPT, VISIBLE_MISSED, countWeakSpots, groupWeakSpots } from './weak-spots'

const cards = quizCards(repositorySnapshot)
const go = repositorySnapshot.topics.find((topic) => topic.slug === 'go')!
const goCards = cards.filter((card) => card.note.topicSlug === 'go')
const [first, second] = goCards
const empty = { weakSpots: [], shakyCards: [], staleConcepts: [], missedAnswers: [] }

function spot(overrides: Partial<TutorWeakSpot> = {}): TutorWeakSpot {
  return { id: 'ws-1', topic: 'go', concept: go.concepts[1]!, statement: 'Mixes two things up.', origin: 'warm-up', card: first!.id, openedDay: '2026-12-01', ...overrides }
}

function missed(day: string, question: string): TutorMissedAnswer {
  return { topic: 'go', lesson: 'm1/l1', question, grade: 'partial', day, source: 'check-in' }
}

describe('groupWeakSpots', () => {
  it('has nothing to show for an empty record', () => {
    expect(groupWeakSpots(empty, cards, repositorySnapshot.topics)).toEqual([])
  })

  it('groups open weak spots by topic and concept, with the card when the note still has it', () => {
    const groups = groupWeakSpots(
      {
        ...empty,
        weakSpots: [spot(), spot({ id: 'ws-2', concept: go.concepts[0]!, card: 'notes/go/gone.md::gone' }), spot({ id: 'ws-3', resolvedDay: '2026-12-03' })],
      },
      cards,
      repositorySnapshot.topics,
    )

    expect(groups.map((group) => group.topic)).toEqual(['go'])
    // Concepts follow the topic's own order, not the order of the record.
    expect(groups[0]!.concepts.map((concept) => [concept.concept, concept.spots.map((item) => item.id)])).toEqual([
      [go.concepts[0], ['ws-2']],
      [go.concepts[1], ['ws-1']],
    ])
    expect(groups[0]!.concepts[1]!.spots[0]!.cardRef).toBe(first)
    expect(groups[0]!.concepts[0]!.spots[0]!.cardRef).toBeUndefined()
  })

  it('lists a shaky card under the concept of its note, unless a weak spot already covers it', () => {
    const groups = groupWeakSpots({ ...empty, weakSpots: [spot()], shakyCards: [first!.id, second!.id, 'notes/go/gone.md::gone'] }, cards, repositorySnapshot.topics)
    const shaky = groups.flatMap((group) => group.concepts).flatMap((concept) => concept.shaky)

    expect(shaky).toEqual([second])
    expect(groups[0]!.concepts.some((concept) => concept.concept === (second!.note.concepts[0] ?? NO_CONCEPT))).toBe(true)
  })

  it('keeps stale concepts and missed answers with their topic, newest answers first', () => {
    const answers = Array.from({ length: VISIBLE_MISSED + 2 }, (_, index) => missed(`2026-12-0${index + 1}`, `Question ${index + 1}`))
    const groups = groupWeakSpots(
      { ...empty, staleConcepts: [{ topic: 'ethereum', concept: 'Ledger', lastDay: null }], missedAnswers: answers },
      cards,
      repositorySnapshot.topics,
    )
    const goGroup = groups.find((group) => group.topic === 'go')!

    expect(groups.map((group) => group.topic).sort()).toEqual(['ethereum', 'go'])
    expect(goGroup.concepts).toEqual([])
    expect(goGroup.missed.map((answer) => answer.question)).toEqual(['Question 8', 'Question 7', 'Question 6', 'Question 5', 'Question 4', 'Question 3'])
    expect(goGroup.olderMissed).toBe(2)
    expect(groups.find((group) => group.topic === 'ethereum')!.concepts).toEqual([
      { concept: 'Ledger', spots: [], shaky: [], stale: { topic: 'ethereum', concept: 'Ledger', lastDay: null } },
    ])
  })

  it('counts what it lists', () => {
    const groups = groupWeakSpots(
      {
        weakSpots: [spot()],
        shakyCards: [second!.id],
        staleConcepts: [{ topic: 'go', concept: go.concepts[0]!, lastDay: '2026-10-01' }],
        missedAnswers: Array.from({ length: VISIBLE_MISSED + 1 }, (_, index) => missed('2026-12-01', `Q${index}`)),
      },
      cards,
      repositorySnapshot.topics,
    )

    expect(countWeakSpots(groups)).toEqual({ spots: 1, shaky: 1, stale: 1, missed: VISIBLE_MISSED + 1 })
  })
})
