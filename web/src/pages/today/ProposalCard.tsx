import type { JSX } from 'react'
import { Link } from 'react-router'

import { Icon } from '../../components/Icon'
import { plural } from '../../lib/format'
import { useTutor } from '../../state/tutor-state'
import { coursePath } from '../courses/labels'

/**
 * What the tutor would teach today: the same proposal `./tutor brief` gives an agent. The
 * session itself happens with an agent in a terminal, so the card says how to start one.
 * Nothing is shown until the record has loaded, or where there is no local platform.
 */
export function ProposalCard(): JSX.Element | null {
  const { status, state } = useTutor()

  if (status !== 'ready' || state === null) {
    return null
  }

  const { proposal, dueCount } = state
  const course = state.courses.find((candidate) => candidate.topic === proposal.topic)

  return (
    <section className="card proposal-card" aria-labelledby="proposal-heading">
      <div className="card-header">
        <div>
          <h2 id="proposal-heading">Tutor proposal</h2>
          <p className="card-subtitle">{dueCount === 0 ? 'No cards due for the warm-up' : `${plural(dueCount, 'card')} due for the warm-up`}</p>
        </div>
        {course !== undefined && (
          <Link className="text-link" to={coursePath(course.topic)} aria-label={`Open the ${course.title} course`}>
            Course
            <Icon name="arrowRight" size={14} className="icon-trailing" />
          </Link>
        )}
      </div>

      <div>
        <p className="proposal-title">{proposal.title}</p>
        <p className="proposal-reason">{proposal.reason}</p>
      </div>

      <p className="proposal-start">
        Open an agent in this repository and say: <code>continue</code>
      </p>
    </section>
  )
}
