import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import type { JSX, PropsWithChildren } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '../App'
import { ToastProvider } from '../components/Toast'
import { repositorySnapshot } from '../data/generated/repository'
import { quizCards } from '../domain/quiz'
import { ReviewPage } from '../pages/ReviewPage'
import { FIXTURE_NOW, seedLearningState, seededState } from '../test/fixtures'
import { stubTutorApi } from '../test/tutor-api'
import { LearningProvider } from './learning-state'
import { STORAGE_KEY, loadPersonalState } from './storage'
import { TutorProvider, useTutor } from './tutor-state'

vi.mock('../data/content', () => ({ loadNote: vi.fn(), loadSolutions: vi.fn() }))

const cards = quizCards(repositorySnapshot)
const first = { cardId: cards[0]!.id, reviewedAt: '2026-11-18T18:00:00.000Z', outcome: 'needs-review' } as const
const second = { cardId: cards[1]!.id, reviewedAt: '2026-11-19T09:00:00.000Z', outcome: 'success' } as const

function Providers({ children }: PropsWithChildren): JSX.Element {
  return (
    <LearningProvider>
      <ToastProvider>
        <TutorProvider>{children}</TutorProvider>
      </ToastProvider>
    </LearningProvider>
  )
}

// With the clock at FIXTURE_NOW one seeded problem is due, and `first` (shaky the day before) is due too.
beforeEach(() => {
  localStorage.clear()
  window.location.hash = '#/review'
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(FIXTURE_NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('the tutor record in the app', () => {
  it('loads reviews from the API', async () => {
    const api = stubTutorApi({ reviews: [first, second], dueCount: 1 })
    const { result } = renderHook(() => useTutor(), { wrapper: Providers })

    expect(result.current.status).toBe('loading')
    expect(result.current.reviews).toEqual([])

    await waitFor(() => expect(result.current.status).toBe('ready'))

    expect(result.current.reviews).toEqual([first, second])
    expect(result.current.state?.dueCount).toBe(1)
    expect(api.calls).toEqual([{ method: 'GET', path: '/state' }])
  })

  it('recording a review posts it and adds it locally', async () => {
    const api = stubTutorApi({ reviews: [first] })
    const { result } = renderHook(() => useTutor(), { wrapper: Providers })

    await waitFor(() => expect(result.current.status).toBe('ready'))

    let at: string | null = null

    await act(async () => {
      at = await result.current.recordReview(cards[1]!.id, 'success')
    })

    expect(api.calls.at(-1)).toEqual({ method: 'POST', path: '/reviews', body: { card: cards[1]!.id, outcome: 'success' } })
    expect(at).toBe(api.state.reviews[1]!.reviewedAt)
    expect(result.current.reviews).toEqual([first, { cardId: cards[1]!.id, reviewedAt: at, outcome: 'success' }])

    await act(async () => {
      await result.current.undoReview(cards[1]!.id, at!)
    })

    expect(api.calls.at(-1)).toEqual({ method: 'POST', path: '/reviews/undo', body: { card: cards[1]!.id, at } })
    expect(result.current.reviews).toEqual([first])
  })

  it('reads the record again when the window regains focus', async () => {
    const api = stubTutorApi({ reviews: [first] })
    const { result } = renderHook(() => useTutor(), { wrapper: Providers })

    await waitFor(() => expect(result.current.status).toBe('ready'))

    // An agent recorded a review from the terminal in the meantime.
    api.state.reviews.push(second)
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })

    await waitFor(() => expect(result.current.reviews).toEqual([first, second]))
  })

  it('is unavailable when the API fails, and says how to start it', async () => {
    seedLearningState()
    stubTutorApi().stop()
    render(<App />)

    const runner = screen.getByRole('region', { name: 'Note questions' })

    await waitFor(() => expect(runner).toHaveTextContent('Note questions need the local platform. Start it with make platform.'))
    expect(within(runner).getByText('make platform').tagName).toBe('CODE')
    expect(screen.getByRole('region', { name: 'Problems due' })).toBeInTheDocument()
    expect(screen.getByText('1 problem due today.')).toBeInTheDocument()
  })

  it('comes back once the API answers again', async () => {
    const api = stubTutorApi({ reviews: [first] })

    api.stop()

    const { result } = renderHook(() => useTutor(), { wrapper: Providers })

    await waitFor(() => expect(result.current.status).toBe('unavailable'))
    expect(result.current.reviews).toEqual([])

    api.start()
    await act(async () => {
      await result.current.refresh()
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.reviews).toEqual([first])
  })

  it('a review that cannot be saved resolves to null and marks the API unavailable', async () => {
    const api = stubTutorApi()
    const { result } = renderHook(() => useTutor(), { wrapper: Providers })

    await waitFor(() => expect(result.current.status).toBe('ready'))
    api.stop()

    let at: string | null = 'unset'

    await act(async () => {
      at = await result.current.recordReview(cards[0]!.id, 'success')
    })

    expect(at).toBeNull()
    expect(result.current.status).toBe('unavailable')
    expect(result.current.reviews).toEqual([])
  })

  it('migrates browser reviews once, then clears them', async () => {
    seedLearningState({ ...seededState(), cardReviews: [first, second] })
    const api = stubTutorApi()
    render(<App />)

    await waitFor(() => expect(loadPersonalState().cardReviews).toEqual([]))

    const imports = api.calls.filter((call) => call.path === '/reviews/import')

    expect(imports).toEqual([{ method: 'POST', path: '/reviews/import', body: { reviews: [first, second] } }])
    expect(await screen.findByText('Moved 2 question answers from this browser to the repository record')).toBeInTheDocument()
    // The moved reviews drive the queue: the shaky card is due.
    expect(await screen.findByText('1 problem and 1 question due today.')).toBeInTheDocument()
    // Tasks and sessions are untouched.
    expect(loadPersonalState()).toEqual(seededState())
    expect(api.calls.filter((call) => call.path === '/reviews/import')).toHaveLength(1)
  })

  it('keeps browser reviews when the repository cannot take them', async () => {
    seedLearningState({ ...seededState(), cardReviews: [first] })
    stubTutorApi().stop()
    render(<App />)

    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Note questions' })).toHaveTextContent('Note questions need the local platform.'),
    )
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toMatchObject({ cardReviews: [first] })
  })

  it('without a provider, pages render with no reviews and no crash', () => {
    const { result } = renderHook(() => useTutor())

    expect(result.current.status).toBe('unavailable')
    expect(result.current.state).toBeNull()
    expect(result.current.reviews).toEqual([])

    render(
      <MemoryRouter>
        <LearningProvider>
          <ToastProvider>
            <ReviewPage />
          </ToastProvider>
        </LearningProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Review' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Note questions' })).toHaveTextContent('Note questions need the local platform.')
  })

  it('answers of a no-op record outside a provider do nothing', async () => {
    const { result } = renderHook(() => useTutor())

    await expect(result.current.recordReview('card', 'success')).resolves.toBeNull()
    await expect(result.current.undoReview('card', 'at')).resolves.toBeUndefined()
    await expect(result.current.refresh()).resolves.toBeUndefined()
  })
})
