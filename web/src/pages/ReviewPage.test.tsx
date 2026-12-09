import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '../App'
import { loadNote } from '../data/content'
import { repositorySnapshot } from '../data/generated/repository'
import { NEW_CARDS_PER_DAY, quizCards } from '../domain/quiz'
import { STORAGE_KEY } from '../state/storage'
import { FIXTURE_NOW, seedLearningState } from '../test/fixtures'
import { sampleNote } from '../test/note-content'
import { stubTutorApi } from '../test/tutor-api'

vi.mock('../data/content', () => ({ loadNote: vi.fn(), loadSolutions: vi.fn() }))

// Seeded sessions, read in America/Los_Angeles with the clock at FIXTURE_NOW (Thursday, Nov 19):
// the first problem was flagged "needs review" on Nov 18, so it is due today; the second was
// solved cleanly on Nov 19, so it comes back on Nov 22.
const [flagged, solved] = repositorySnapshot.problems

describe('review schedule in the workspace', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(FIXTURE_NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('Review page', () => {
    beforeEach(() => {
      window.location.hash = '#/review'
    })

    it('lists due problems, the coming week, and recent reflections', () => {
      seedLearningState()
      render(<App />)

      expect(screen.getByRole('heading', { level: 1, name: 'Review' })).toBeInTheDocument()
      expect(screen.getByText('1 problem due today.')).toBeInTheDocument()

      const due = screen.getByRole('list', { name: 'Problems due' })
      expect(within(due).getByRole('link', { name: new RegExp(flagged!.title) })).toHaveAttribute(
        'href',
        `#/leetcode?problem=${flagged!.id}`,
      )
      expect(due).toHaveTextContent('Due today')

      const upcoming = screen.getByRole('list', { name: 'Problems coming up' })
      expect(within(upcoming).getByRole('link', { name: new RegExp(solved!.title) })).toBeInTheDocument()
      expect(upcoming).toHaveTextContent('In 3 days')

      const reflections = screen.getByRole('region', { name: /recent reflections/i })
      expect(within(reflections).getByText('Missed the edge case with empty input.')).toBeInTheDocument()
      expect(within(reflections).getByRole('link', { name: new RegExp(flagged!.title) })).toHaveAttribute(
        'href',
        `#/leetcode?problem=${flagged!.id}`,
      )
    })

    it('explains how to start a schedule when nothing has been practiced', () => {
      render(<App />)

      const due = screen.getByRole('region', { name: 'Problems due' })
      expect(due).toHaveTextContent(/nothing due\./i)
      expect(within(due).getByRole('link', { name: /leetcode page/i })).toHaveAttribute('href', '#/leetcode')
      expect(screen.getByRole('region', { name: 'Coming up' })).toHaveTextContent(/nothing scheduled this week/i)
    })
  })

  describe('navigation badge', () => {
    beforeEach(() => {
      window.location.hash = '#/'
    })

    it('counts due problems on the Review link', () => {
      seedLearningState()
      render(<App />)

      const link = screen.getByRole('link', { name: 'Review, 1 due' })
      expect(link.querySelector('.nav-badge')).toHaveTextContent('1')
    })

    it('shows no badge when nothing is due', () => {
      render(<App />)

      expect(screen.getByRole('link', { name: 'Review' }).querySelector('.nav-badge')).toBeNull()
    })
  })

  describe('Today card', () => {
    beforeEach(() => {
      window.location.hash = '#/'
    })

    it('shows problems due today and links to the Review page', () => {
      seedLearningState()
      render(<App />)

      const card = screen.getByRole('region', { name: 'Due for review' })
      expect(within(card).getByRole('link', { name: new RegExp(flagged!.title) })).toBeInTheDocument()
      expect(within(card).queryByRole('link', { name: new RegExp(solved!.title) })).not.toBeInTheDocument()
      expect(within(card).getByRole('link', { name: /review all/i })).toHaveAttribute('href', '#/review')
    })

    it('explains the schedule when nothing is due', () => {
      render(<App />)

      expect(screen.getByRole('region', { name: 'Due for review' })).toHaveTextContent(
        /nothing due\. problems come back 1 day after “needs review”, and 3, 7, 14, 30, then 60 days/i,
      )
    })
  })

  describe('LeetCode workspace', () => {
    it('suggests the due problem first and marks its row', () => {
      seedLearningState()
      window.location.hash = '#/leetcode'
      render(<App />)

      expect(screen.getByRole('heading', { level: 2, name: new RegExp(flagged!.title) })).toBeInTheDocument()
      expect(screen.getByText('Due for review today.')).toBeInTheDocument()
      expect(screen.getByText(/1 due for review/)).toBeInTheDocument()

      const row = screen.getByRole('button', { name: new RegExp(`^${flagged!.title}, problem ${flagged!.id},.*due for review`, 'i') })
      expect(within(row).getByText('Due')).toBeInTheDocument()
    })

    it('tells when a selected problem comes back', () => {
      seedLearningState()
      window.location.hash = `#/leetcode?problem=${solved!.id}`
      render(<App />)

      expect(screen.getByText('Next review Nov 22.')).toBeInTheDocument()
    })
  })

  describe('note questions', () => {
    const cards = quizCards(repositorySnapshot)
    // Yesterday (Nov 18, Los Angeles): one "Shaky" answer, so that card is due today.
    const shaky = { cardId: cards[0]!.id, reviewedAt: '2026-11-18T18:00:00.000Z', outcome: 'needs-review' } as const

    beforeEach(() => {
      vi.mocked(loadNote).mockImplementation(async (topic, slug) => sampleNote(`notes/${topic}/${slug}.md`))
      window.location.hash = '#/review'
    })

    it('starts with the first new question and opens its note on demand', async () => {
      stubTutorApi()
      const user = userEvent.setup()
      render(<App />)
      const runner = screen.getByRole('region', { name: 'Note questions' })

      expect(await within(runner).findByText(cards[0]!.question)).toBeInTheDocument()
      expect(runner).toHaveTextContent(`0 questions due · ${NEW_CARDS_PER_DAY} new today`)
      expect(within(runner).getByText('New')).toBeInTheDocument()
      expect(loadNote).not.toHaveBeenCalled()

      await user.click(within(runner).getByRole('button', { name: /show note/i }))

      expect(await within(runner).findByText('A short summary.')).toBeInTheDocument()
      expect(loadNote).toHaveBeenCalledWith(cards[0]!.note.topicSlug, cards[0]!.note.slug)
    })

    it('saves a grade to the repository, moves to the next card, and undoes the grade', async () => {
      const api = stubTutorApi()
      const user = userEvent.setup()
      render(<App />)
      const runner = screen.getByRole('region', { name: 'Note questions' })

      await user.click(await within(runner).findByRole('button', { name: /got it/i }))

      expect(await within(runner).findByText(cards[1]!.question)).toBeInTheDocument()
      expect(api.calls.at(-1)).toEqual({ method: 'POST', path: '/reviews', body: { card: cards[0]!.id, outcome: 'success' } })
      expect(api.state.reviews).toMatchObject([{ cardId: cards[0]!.id, outcome: 'success' }])
      // Nothing about note questions is kept in the browser any more.
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toMatchObject({ cardReviews: [] })

      const savedAt = api.state.reviews[0]!.reviewedAt

      await user.click(screen.getByRole('button', { name: 'Undo' }))

      expect(await within(runner).findByText(cards[0]!.question)).toBeInTheDocument()
      expect(api.calls.at(-1)).toEqual({ method: 'POST', path: '/reviews/undo', body: { card: cards[0]!.id, at: savedAt } })
      expect(api.state.reviews).toEqual([])
    })

    it('stops after the daily allowance of new questions', async () => {
      stubTutorApi()
      const user = userEvent.setup()
      render(<App />)
      const runner = screen.getByRole('region', { name: 'Note questions' })

      for (let index = 0; index < NEW_CARDS_PER_DAY; index += 1) {
        expect(await within(runner).findByText(cards[index]!.question)).toBeInTheDocument()
        await user.click(within(runner).getByRole('button', { name: /shaky/i }))
      }

      await waitFor(() => expect(runner).toHaveTextContent(/all caught up\. new questions unlock tomorrow\./i))
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Note questions' })).toHaveFocus())
    })

    it('puts due questions first and counts them on the Today card and the nav badge', async () => {
      stubTutorApi({ reviews: [shaky] })
      seedLearningState()
      window.location.hash = '#/'
      render(<App />)

      // One problem and one question are due.
      expect(await screen.findByRole('link', { name: 'Review, 2 due' })).toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'Due for review' })).toHaveTextContent('1 problem · 1 question due')
    })

    it('shows a due question as due on the Review page', async () => {
      stubTutorApi({ reviews: [shaky] })
      seedLearningState()
      render(<App />)
      const runner = screen.getByRole('region', { name: 'Note questions' })

      expect(await screen.findByText('1 problem and 1 question due today.')).toBeInTheDocument()
      expect(within(runner).getByText(cards[0]!.question)).toBeInTheDocument()
      expect(within(runner).getByText('Due', { selector: '.badge' })).toBeInTheDocument()
    })

    it('says what note questions need when there is no local platform, and keeps problems working', async () => {
      seedLearningState()
      render(<App />)
      const runner = screen.getByRole('region', { name: 'Note questions' })

      await waitFor(() =>
        expect(runner).toHaveTextContent('Note questions need the local platform. Start it with make platform.'),
      )
      expect(within(runner).queryByRole('button', { name: /got it/i })).not.toBeInTheDocument()
      expect(screen.getByText('1 problem due today.')).toBeInTheDocument()
      expect(screen.getByRole('list', { name: 'Problems due' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Review, 1 due' })).toBeInTheDocument()
    })

    it('keeps the card and tells the learner when an answer could not be saved', async () => {
      const api = stubTutorApi()
      const user = userEvent.setup()
      render(<App />)
      const runner = screen.getByRole('region', { name: 'Note questions' })
      const gotIt = await within(runner).findByRole('button', { name: /got it/i })

      api.stop()
      await user.click(gotIt)

      expect(await screen.findByText('The answer was not saved: the local platform did not respond')).toBeInTheDocument()
      expect(api.state.reviews).toEqual([])
      expect(runner).toHaveTextContent('Note questions need the local platform.')
    })
  })
})
