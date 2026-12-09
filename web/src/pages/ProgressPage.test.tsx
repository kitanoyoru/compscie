import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '../App'
import { repositorySnapshot } from '../data/generated/repository'
import { notePath } from '../data/notes'
import type { TutorSession } from '../data/tutor-types'
import { quizCards } from '../domain/quiz'
import { cleanTitle } from '../lib/format'
import { FIXTURE_NOW } from '../test/fixtures'
import { demoCourse, stubTutorApi } from '../test/tutor-api'

vi.mock('../data/content', () => ({ loadNote: vi.fn(), loadSolutions: vi.fn(), loadNoteHeadings: vi.fn(async () => []) }))

const go = repositorySnapshot.topics.find((topic) => topic.slug === 'go')!
const [first, second] = quizCards(repositorySnapshot).filter((card) => card.note.topicSlug === 'go')

function session(overrides: Partial<TutorSession>): TutorSession {
  return { id: 's1', by: 'claude', type: 'core', day: '2026-11-17', closed: true, warmup: { asked: 0, success: 0 }, ...overrides }
}

beforeEach(() => {
  localStorage.clear()
  window.location.hash = '#/progress'
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(FIXTURE_NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Progress', () => {
  it('groups weak spots by topic and concept', async () => {
    stubTutorApi({
      weakSpots: [
        { id: 'ws-1', topic: 'go', concept: go.concepts[0]!, statement: 'Confuses a closed channel with a nil one.', origin: 'check-in', card: first!.id, openedDay: '2026-11-17' },
        { id: 'ws-2', topic: 'go', concept: go.concepts[0]!, statement: 'Already fixed.', origin: 'warm-up', card: second!.id, openedDay: '2026-11-10', resolvedDay: '2026-11-15' },
      ],
      staleConcepts: [{ topic: 'go', concept: go.concepts[1]!, lastDay: '2026-10-01' }],
      missedAnswers: [{ topic: 'demo', lesson: 'm1/l1', question: 'Why does the key come first?', grade: 'wrong', day: '2026-11-18', source: 'check-in' }],
      courses: [demoCourse()],
    })
    render(<App />)

    const card = await screen.findByRole('region', { name: 'Weak spots' })

    expect(card).toHaveTextContent('1 open · 1 missed answer · 1 stale concept')

    const goGroup = within(card).getByRole('region', { name: 'Go' })
    const concept = within(goGroup).getByRole('list', { name: `Go: ${go.concepts[0]}` })

    expect(concept).toHaveTextContent('Weak spot')
    expect(concept).toHaveTextContent('Confuses a closed channel with a nil one.')
    expect(concept).toHaveTextContent('From a check-in, opened Nov 17')
    expect(within(concept).getByRole('link', { name: cleanTitle(first!.note.title) })).toHaveAttribute('href', `#${notePath(first!.note)}`)
    expect(card).not.toHaveTextContent('Already fixed.')

    const stale = within(goGroup).getByRole('list', { name: `Go: ${go.concepts[1]}` })

    expect(stale).toHaveTextContent('No lesson or review for 30+ days')
    expect(stale).toHaveTextContent('Last touched Oct 1')

    const demo = within(card).getByRole('region', { name: 'Demo' })

    expect(within(demo).getByRole('list', { name: 'Demo: missed answers' })).toHaveTextContent(
      'WrongWhy does the key come first?Check-in, First lesson, Nov 18',
    )
  })

  it('lists shaky cards by their question text', async () => {
    stubTutorApi({ shakyCards: [first!.id, 'notes/go/gone.md::gone'] })
    render(<App />)

    const card = await screen.findByRole('region', { name: 'Weak spots' })

    expect(card).toHaveTextContent('1 shaky card')
    expect(within(card).getByText(first!.question)).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: cleanTitle(first!.note.title) })).toHaveAttribute('href', `#${notePath(first!.note)}`)
    expect(within(card).getAllByText('Shaky card')).toHaveLength(1)
  })

  it('shows sessions newest first with warm-up score and hand-off', async () => {
    stubTutorApi({
      courses: [demoCourse()],
      sessions: [
        session({ id: 's1', topic: 'demo', lesson: 'm1/l1', minutes: 32, warmup: { asked: 4, success: 3 }, summary: 'Predicted the skip and measured it.' }),
        session({
          id: 's2',
          by: 'codex',
          type: 'check-in',
          topic: 'demo',
          lesson: 'm1/l1',
          day: '2026-11-18',
          minutes: 21,
          result: 'check-in passed, lesson closed',
          handoff: 'Start the second lesson with the cardinality question.',
        }),
        session({ id: 's3', by: 'hermes', type: 'exam', topic: 'demo', module: 'm1', day: '2026-11-19', closed: false }),
        session({ id: 's4', by: 'claude', type: 'review', day: '2026-11-19', minutes: 9, warmup: { asked: 6, success: 6 } }),
      ],
    })
    render(<App />)

    const items = within(await screen.findByRole('list', { name: 'Sessions, newest first' })).getAllByRole('listitem')

    expect(screen.getByRole('region', { name: 'Sessions' })).toHaveTextContent('4 sessions recorded, newest first')
    expect(items).toHaveLength(4)
    expect(items[0]).toHaveTextContent('Nov 19ReviewClaude Code9 min · Warm-up 6/6')
    expect(items[1]).toHaveTextContent('Nov 19Module examNot closedHermesDemo · First module')
    expect(items[2]).toHaveTextContent('Nov 18Check-inCodexDemo · First lesson21 min · check-in passed, lesson closed')
    expect(items[2]).toHaveTextContent('Hand-off Start the second lesson with the cardinality question.')
    expect(items[3]).toHaveTextContent('Nov 17CoreClaude CodeDemo · First lesson32 min · Warm-up 3/4Predicted the skip and measured it.')
    expect(items[3]).not.toHaveTextContent('Not closed')
  })

  it('shows the latest sessions first and the rest on demand', async () => {
    const user = userEvent.setup()

    stubTutorApi({ sessions: Array.from({ length: 14 }, (_, index) => session({ id: `s${index + 1}`, minutes: index + 1 })) })
    render(<App />)

    const list = await screen.findByRole('list', { name: 'Sessions, newest first' })

    expect(within(list).getAllByRole('listitem')).toHaveLength(12)
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('14 min')

    await user.click(screen.getByRole('button', { name: 'Show all 14 sessions' }))

    expect(within(list).getAllByRole('listitem')).toHaveLength(14)
    expect(screen.getByRole('button', { name: 'Show recent sessions only' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('lists parked questions and warns about unreadable record lines', async () => {
    stubTutorApi({
      questions: [{ id: 'q-1', topic: 'go', text: 'Why is the run queue per P?', openedDay: '2026-11-18' }],
      logProblems: ['line 12: not valid JSON'],
    })
    render(<App />)

    const questions = await screen.findByRole('region', { name: 'Open questions' })

    expect(questions).toHaveTextContent('1 question parked for a later session')
    expect(within(questions).getByRole('list', { name: 'Open questions' })).toHaveTextContent('GoWhy is the run queue per P?Asked Nov 18')
    expect(screen.getByRole('alert')).toHaveTextContent('1 line of notes/progress.jsonl could not be read and is left out. Run ./tutor check to see it.')
  })

  it('says so when there is nothing to show', async () => {
    stubTutorApi()
    render(<App />)

    expect(await screen.findByRole('region', { name: 'Weak spots' })).toHaveTextContent('No weak spots recorded.')
    expect(screen.getByRole('region', { name: 'Sessions' })).toHaveTextContent('No sessions recorded.')
    expect(screen.queryByRole('region', { name: 'Open questions' })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the start notice when the API is unavailable, and is in the navigation', async () => {
    render(<App />)

    await waitFor(() =>
      expect(screen.getByRole('main')).toHaveTextContent('Progress needs the local platform. Start it with make platform.'),
    )
    expect(within(screen.getByRole('navigation', { name: 'Primary' })).getByRole('link', { name: 'Progress' })).toHaveAttribute('aria-current', 'page')
    expect(
      within(screen.getByRole('navigation', { name: 'Primary' }))
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Today', 'Review', 'Courses', 'Progress', 'Knowledge Map', 'LeetCode'])
  })
})
