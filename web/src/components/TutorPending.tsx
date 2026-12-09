import type { JSX } from 'react'

import type { TutorStatus } from '../state/tutor-state'
import { EmptyState } from './ui'

interface TutorPendingProps {
  readonly status: Exclude<TutorStatus, 'ready'>
  /** Start of the sentence that says what is missing, such as "Note questions need". */
  readonly what: string
  /** What is being loaded, such as "your review record". */
  readonly loading: string
}

/**
 * What a view shows instead of the tutor's record: a line while it loads, and how to get it
 * where there is no local platform to load it from.
 */
export function TutorPending({ status, what, loading }: TutorPendingProps): JSX.Element {
  if (status === 'loading') {
    return (
      <p className="empty-line" role="status">
        Loading {loading}…
      </p>
    )
  }

  return (
    <EmptyState title="Not available here" compact>
      {what} the local platform. Start it with <code>make platform</code>.
    </EmptyState>
  )
}
