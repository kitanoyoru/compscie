import type { SolveOutcome } from '../domain/personal-types'
import { TUTOR_API } from '../lib/scope'
import type { TutorReview, TutorState } from './tutor-types'

/**
 * Calls the tutor API of the local platform. Rejects when the answer is not a 2xx JSON answer:
 * a built site has no API and answers any path with a page or a 404.
 */
async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(
    `${TUTOR_API}${path}`,
    body === undefined
      ? { headers: { Accept: 'application/json' } }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
  )
  const isJson = (response.headers.get('content-type') ?? '').includes('application/json')

  if (!response.ok || !isJson) {
    const detail: unknown = isJson ? await response.json().catch(() => null) : null
    const message =
      typeof detail === 'object' && detail !== null && 'error' in detail && typeof detail.error === 'string'
        ? detail.error
        : `The tutor API answered ${response.status}.`

    throw new Error(message)
  }

  return (await response.json()) as T
}

export function fetchTutorState(): Promise<TutorState> {
  return call<TutorState>('/state')
}

/** Appends one self-graded answer to the repository's record; resolves to its timestamp. */
export function postReview(card: string, outcome: SolveOutcome): Promise<{ at: string }> {
  return call<{ at: string }>('/reviews', { card, outcome })
}

export async function undoReview(card: string, at: string): Promise<void> {
  await call<unknown>('/reviews/undo', { card, at })
}

/** Hands reviews kept by an older version of the platform in this browser to the repository. */
export function importReviews(reviews: readonly TutorReview[]): Promise<{ imported: number; skipped: number }> {
  return call<{ imported: number; skipped: number }>('/reviews/import', { reviews })
}
