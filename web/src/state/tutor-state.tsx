import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type JSX,
  type PropsWithChildren,
} from 'react'

import { useToast } from '../components/Toast'
import { fetchTutorState, importReviews, postReview, undoReview as postUndo } from '../data/tutor'
import type { TutorState } from '../data/tutor-types'
import type { CardReview, SolveOutcome } from '../domain/personal-types'
import { plural } from '../lib/format'
import { useLearningDispatch, useLearningState } from './learning-state'

/** `unavailable`: this page is not served by the local platform, or its API stopped answering. */
export type TutorStatus = 'loading' | 'ready' | 'unavailable'

export interface TutorContextValue {
  readonly status: TutorStatus
  /** The tutor's record as the repository holds it; `null` until it loads. */
  readonly state: TutorState | null
  /** Every answer to a note question, oldest first. Empty unless `status` is `ready`. */
  readonly reviews: readonly CardReview[]
  /** Saves one answer to the repository. Resolves to its timestamp, or `null` when it was not saved. */
  recordReview(cardId: string, outcome: SolveOutcome): Promise<string | null>
  undoReview(cardId: string, at: string): Promise<void>
  refresh(): Promise<void>
}

const UNAVAILABLE: TutorContextValue = {
  status: 'unavailable',
  state: null,
  reviews: [],
  recordReview: () => Promise.resolve(null),
  undoReview: () => Promise.resolve(),
  refresh: () => Promise.resolve(),
}

const TutorContext = createContext<TutorContextValue>(UNAVAILABLE)

/** The dev server sends this when the record or a course outline changes on disk. */
const CHANGED_EVENT = 'tutor:changed'

/**
 * Loads the tutor's record from the local platform's API and writes note reviews back to it.
 * The record lives in the repository (`notes/progress.jsonl`), not in this browser, so every
 * agent and the platform read the same one.
 */
export function TutorProvider({ children }: PropsWithChildren): JSX.Element {
  const [status, setStatus] = useState<TutorStatus>('loading')
  const [state, setState] = useState<TutorState | null>(null)
  const [reviews, setReviews] = useState<readonly CardReview[]>([])
  const { cardReviews: browserReviews } = useLearningState()
  const dispatch = useLearningDispatch()
  const showToast = useToast()
  // Only the answer to the latest request is applied: an older one may predate a review just saved.
  const request = useRef(0)
  const mounted = useRef(true)

  const refresh = useCallback(async (): Promise<void> => {
    request.current += 1
    const id = request.current

    try {
      const next = await fetchTutorState()

      if (mounted.current && id === request.current) {
        setState(next)
        setReviews(next.reviews)
        setStatus('ready')
      }
    } catch {
      if (mounted.current && id === request.current) {
        setStatus('unavailable')
      }
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    void refresh()

    const onFocus = (): void => void refresh()
    const hot = import.meta.hot

    // An agent teaching in a terminal changes the record while this page stays open.
    window.addEventListener('focus', onFocus)
    hot?.on(CHANGED_EVENT, onFocus)

    return () => {
      mounted.current = false
      window.removeEventListener('focus', onFocus)
      hot?.off(CHANGED_EVENT, onFocus)
    }
  }, [refresh])

  // Reviews an older version kept in this browser move to the repository once. A list that
  // failed to move is not sent again until the page loads again or a backup brings a new one.
  const attempted = useRef<readonly CardReview[] | null>(null)

  useEffect(() => {
    if (status !== 'ready' || browserReviews.length === 0 || attempted.current === browserReviews) {
      return
    }

    attempted.current = browserReviews

    importReviews(browserReviews).then(
      ({ imported }) => {
        if (!mounted.current) {
          return
        }

        dispatch({ type: 'cardReviewsMigrated' })

        if (imported > 0) {
          showToast({ message: `Moved ${plural(imported, 'question answer')} from this browser to the repository record` })
        }

        void refresh()
      },
      () => {
        // They stay in this browser and move on a later load.
      },
    )
  }, [status, browserReviews, dispatch, refresh, showToast])

  const recordReview = useCallback(async (cardId: string, outcome: SolveOutcome): Promise<string | null> => {
    try {
      const { at } = await postReview(cardId, outcome)

      request.current += 1
      setReviews((current) => [...current, { cardId, reviewedAt: at, outcome }])

      return at
    } catch {
      setStatus('unavailable')

      return null
    }
  }, [])

  const undoReview = useCallback(
    async (cardId: string, at: string): Promise<void> => {
      try {
        await postUndo(cardId, at)
        request.current += 1
        setReviews((current) => current.filter((review) => !(review.cardId === cardId && review.reviewedAt === at)))
      } catch {
        await refresh()
      }
    },
    [refresh],
  )

  const value = useMemo<TutorContextValue>(
    () => ({ status, state, reviews: status === 'ready' ? reviews : [], recordReview, undoReview, refresh }),
    [status, state, reviews, recordReview, undoReview, refresh],
  )

  return <TutorContext.Provider value={value}>{children}</TutorContext.Provider>
}

/** The tutor's record. Outside a `TutorProvider` (the hosted site) it is `unavailable` and empty. */
export function useTutor(): TutorContextValue {
  return useContext(TutorContext)
}
