import type { IncomingMessage, ServerResponse } from 'node:http'

import type { TutorReview } from '../../src/data/tutor-types.ts'
import { CommandError, recordReview, undoReview, type Context } from './commands.ts'
import { collectCards } from './cards.ts'
import { appendEvent, OUTCOMES, readEvents, timestamp, type Outcome } from './events.ts'
import { realRun } from './git.ts'
import { platformState } from './platform.ts'
import { reviewsFrom } from './state.ts'

export interface TutorApiOptions {
  /** The repository whose `notes/` the API reads and whose log it appends to. */
  root: string
  now?: () => Date
}

export type TutorApi = (req: IncomingMessage, res: ServerResponse, next: () => void) => void

const BODY_LIMIT = 1024 * 1024

/** An answer other than 200: the status and what to tell the caller. */
class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

/**
 * A write must come from the platform's own page. A browser cannot send JSON to another origin
 * without a preflight, and it names the page's origin: both are checked, so a page on another
 * site cannot append to the learning record.
 */
function assertWritable(req: IncomingMessage): void {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) {
    throw new HttpError(415, 'Send JSON: Content-Type must be application/json.')
  }

  const origin = req.headers.origin

  if (origin !== undefined) {
    let host: string | undefined

    try {
      host = new URL(origin).host
    } catch {
      host = undefined
    }

    if (host === undefined || host !== req.headers.host) {
      throw new HttpError(403, 'Writes are accepted only from the platform itself.')
    }
  }
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0

    req.on('data', (chunk: Buffer) => {
      size += chunk.length

      if (size > BODY_LIMIT) {
        reject(new HttpError(413, 'The request body is larger than 1 MiB.'))
        req.destroy()
        return
      }

      chunks.push(chunk)
    })
    req.on('error', reject)
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new HttpError(400, 'The request body is not valid JSON.'))
      }
    })
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(body: unknown, key: string): string {
  const value = isRecord(body) ? body[key] : undefined

  if (typeof value !== 'string' || value === '') {
    throw new HttpError(400, `"${key}" must be text.`)
  }

  return value
}

function outcome(value: unknown): Outcome {
  if (typeof value !== 'string' || !(OUTCOMES as readonly string[]).includes(value)) {
    throw new HttpError(400, `"outcome" must be one of: ${OUTCOMES.join(', ')}.`)
  }

  return value as Outcome
}

/** Appends the browser's reviews the log does not hold yet. A review is the same when card and instant match. */
function importReviews(root: string, body: unknown): { imported: number; skipped: number } {
  const reviews = isRecord(body) ? body.reviews : undefined

  if (!Array.isArray(reviews)) {
    throw new HttpError(400, '"reviews" must be a list.')
  }

  const known = new Set(collectCards(root).cards.map((card) => card.id))
  const present = new Set(reviewsFrom(readEvents(root).events).map((review) => `${review.cardId}\n${Date.parse(review.reviewedAt)}`))
  const fresh: { review: TutorReview; instant: number }[] = []

  for (const review of reviews as unknown[]) {
    if (!isRecord(review) || typeof review.cardId !== 'string' || typeof review.reviewedAt !== 'string') {
      throw new HttpError(400, 'Each review needs "cardId", "reviewedAt" and "outcome".')
    }

    const instant = Date.parse(review.reviewedAt)

    if (Number.isNaN(instant)) {
      throw new HttpError(400, `"reviewedAt" is not a time: ${review.reviewedAt}`)
    }

    const key = `${review.cardId}\n${instant}`

    if (known.has(review.cardId) && !present.has(key)) {
      present.add(key)
      fresh.push({ review: { cardId: review.cardId, reviewedAt: review.reviewedAt, outcome: outcome(review.outcome) }, instant })
    }
  }

  // Oldest first, so the log reads in the order the answers were given.
  fresh.sort((left, right) => left.instant - right.instant)

  for (const { review, instant } of fresh) {
    appendEvent(root, { v: 1, at: timestamp(new Date(instant)), by: 'web', kind: 'review', card: review.cardId, outcome: review.outcome })
  }

  return { imported: fresh.length, skipped: reviews.length - fresh.length }
}

/**
 * The platform's API over the tutor's record, as a connect-style middleware. It reads and
 * appends to the repository on disk, so it exists only on the local dev server.
 */
export function createTutorApi(options: TutorApiOptions): TutorApi {
  const now = options.now ?? (() => new Date())
  // Git stays off: a review from the browser is committed with the next session or by hand.
  const context = (at: Date): Context => ({ root: options.root, now: at, run: realRun, git: false })

  async function handle(req: IncomingMessage, res: ServerResponse, route: string): Promise<boolean> {
    if (req.method === 'GET' && route === '/state') {
      send(res, 200, platformState(options.root, now()))
      return true
    }

    if (req.method !== 'POST' || !['/reviews', '/reviews/undo', '/reviews/import'].includes(route)) {
      return false
    }

    assertWritable(req)

    const body = await readJson(req)

    if (route === '/reviews') {
      const at = now()

      recordReview(context(at), { card: text(body, 'card'), outcome: outcome(isRecord(body) ? body.outcome : undefined), by: 'web' })
      send(res, 200, { at: timestamp(at) })
    } else if (route === '/reviews/undo') {
      const message = undoReview(context(now()), { card: text(body, 'card'), reviewAt: text(body, 'at'), by: 'web' })

      send(res, 200, { undone: message === 'Review undone.' })
    } else {
      send(res, 200, importReviews(options.root, body))
    }

    return true
  }

  return (req, res, next) => {
    const route = (req.url ?? '/').split('?')[0]!.replace(/\/+$/, '') || '/'

    handle(req, res, route).then(
      (handled) => {
        if (!handled) {
          next()
        }
      },
      (error: unknown) => {
        if (error instanceof HttpError) {
          send(res, error.status, { error: error.message })
        } else if (error instanceof CommandError) {
          send(res, 400, { error: error.message })
        } else {
          send(res, 500, { error: error instanceof Error ? error.message : String(error) })
        }
      },
    )
  }
}
