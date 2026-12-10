import { vi } from 'vitest'

import type { TutorCourse, TutorReview, TutorState } from '../data/tutor-types'
import { TUTOR_API } from '../lib/scope'

/** A tutor record with nothing in it yet; pass the parts a test cares about. */
export function tutorState(overrides: Partial<TutorState> = {}): TutorState {
  return {
    proposal: { type: 'review', title: 'Review only', reason: 'No course has an open step.' },
    dueCount: 0,
    reviews: [],
    courses: [],
    weakSpots: [],
    shakyCards: [],
    missedAnswers: [],
    staleConcepts: [],
    questions: [],
    sessions: [],
    logProblems: [],
    ...overrides,
  }
}

/**
 * A two-module course of a made-up topic: the first lesson is closed and has a note, the second
 * is planned, and the second module has no lessons yet.
 */
export function demoCourse(): TutorCourse {
  return {
    topic: 'demo',
    title: 'Demo',
    goal: 'Explain how a sorted key lets a reader skip data.',
    next: 'Lesson "Second lesson": core session.',
    modules: [
      {
        id: 'm1',
        title: 'First module',
        goal: 'Predict what a query reads.',
        evidence: 'A measured comparison of two designs.',
        status: 'in-progress',
        examLab: false,
        examInterview: false,
        reading: [
          { path: 'concepts/alpha.md', title: 'Alpha', noteSlug: 'alpha' },
          { path: 'labs/README.md', title: 'labs/README.md' },
        ],
        lessons: [
          { ref: 'm1/l1', title: 'First lesson', idea: 'A sorted key lets a reader skip blocks.', status: 'closed', legacy: false, noteSlug: 'l1' },
          { ref: 'm1/l2', title: 'Second lesson', idea: 'A second idea.', status: 'planned', legacy: false },
        ],
      },
      {
        id: 'm2',
        title: 'Second module',
        goal: 'Tune what the first module built.',
        evidence: 'A tuned design with numbers.',
        status: 'planned',
        examLab: false,
        examInterview: false,
        reading: [],
        lessons: [],
      },
    ],
  }
}

export interface FakeTutorApi {
  /** What the fake holds now: reviews posted through it are in `state.reviews`. */
  readonly state: TutorState
  /** Every request, in order. */
  readonly calls: { readonly method: string; readonly path: string; readonly body?: unknown }[]
  /** From now on every request fails, as when the local platform is stopped. */
  stop(): void
  start(): void
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/**
 * Replaces `fetch` with an in-memory tutor API that behaves like `scripts/tutor/api.ts`.
 * Without it the app finds no API, as on the hosted site. `src/test/setup.ts` restores `fetch`.
 */
export function stubTutorApi(initial: Partial<TutorState> = {}): FakeTutorApi {
  const state = tutorState(initial)
  const calls: { method: string; path: string; body?: unknown }[] = []
  let running = true

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input)
      const method = init?.method ?? 'GET'

      if (!url.startsWith(TUTOR_API)) {
        throw new TypeError(`Unexpected request in a test: ${url}`)
      }

      const path = url.slice(TUTOR_API.length)
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined

      calls.push({ method, path, ...(body !== undefined ? { body } : {}) })

      if (!running) {
        throw new TypeError('Failed to fetch')
      }

      if (method === 'GET' && path === '/state') {
        return json({ ...state, reviews: [...state.reviews] })
      }

      if (method === 'POST' && path === '/reviews') {
        const { card, outcome } = body as { card: string; outcome: TutorReview['outcome'] }
        const at = new Date().toISOString()

        state.reviews.push({ cardId: card, reviewedAt: at, outcome })

        return json({ at })
      }

      if (method === 'POST' && path === '/reviews/undo') {
        const { card, at } = body as { card: string; at: string }
        const index = state.reviews.findIndex((review) => review.cardId === card && review.reviewedAt === at)

        if (index !== -1) {
          state.reviews.splice(index, 1)
        }

        return json({ undone: index !== -1 })
      }

      if (method === 'POST' && path === '/reviews/import') {
        const { reviews } = body as { reviews: TutorReview[] }

        state.reviews.push(...reviews)
        state.reviews.sort((left, right) => Date.parse(left.reviewedAt) - Date.parse(right.reviewedAt))

        return json({ imported: reviews.length, skipped: 0 })
      }

      return json({ error: 'not found' }, 404)
    }),
  )

  return {
    state,
    calls,
    stop: () => {
      running = false
    },
    start: () => {
      running = true
    },
  }
}
