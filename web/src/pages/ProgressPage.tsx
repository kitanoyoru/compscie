import type { JSX } from 'react'

import { usePageTitle } from '../components/RouteEffects'
import { TutorPending } from '../components/TutorPending'
import { PageHeader } from '../components/ui'
import { repositorySnapshot } from '../data/generated/repository'
import type { TutorState } from '../data/tutor-types'
import { formatDay, plural } from '../lib/format'
import { useTutor } from '../state/tutor-state'
import { Timeline } from './progress/Timeline'
import { WeakSpots } from './progress/WeakSpots'

function OpenQuestions({ state, now }: { readonly state: TutorState; readonly now: Date }): JSX.Element | null {
  if (state.questions.length === 0) {
    return null
  }

  return (
    <section className="card" aria-labelledby="open-questions-heading">
      <div className="card-header">
        <div>
          <h2 id="open-questions-heading">Open questions</h2>
          <p className="card-subtitle">{plural(state.questions.length, 'question')} parked for a later session</p>
        </div>
      </div>
      <ul className="weak-list" aria-label="Open questions">
        {state.questions.map((question) => (
          <li key={question.id}>
            <span className="badge badge-compact">
              {repositorySnapshot.topics.find((topic) => topic.slug === question.topic)?.title ?? question.topic}
            </span>
            <div className="weak-text">
              <p>{question.text}</p>
              <p className="weak-meta">Asked {formatDay(question.openedDay, now)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ProgressPage(): JSX.Element {
  usePageTitle('Progress')
  const { status, state } = useTutor()
  const now = new Date()

  return (
    <div className="page">
      <PageHeader title="Progress" titleId="progress-heading" description="What the tutor recorded: where you are unsure, and what each session did." />

      {status !== 'ready' || state === null ? (
        <TutorPending status={status === 'ready' ? 'loading' : status} what="Progress needs" loading="your record" />
      ) : (
        <>
          {state.logProblems.length > 0 && (
            <p className="record-warning" role="alert">
              {plural(state.logProblems.length, 'line')} of <code>notes/progress.jsonl</code> could not be read and{' '}
              {state.logProblems.length === 1 ? 'is' : 'are'} left out. Run <code>./tutor check</code> to see{' '}
              {state.logProblems.length === 1 ? 'it' : 'them'}.
            </p>
          )}
          <div className="progress-grid">
            <div className="stack">
              <WeakSpots state={state} now={now} />
              <OpenQuestions state={state} now={now} />
            </div>
            <Timeline sessions={state.sessions} courses={state.courses} now={now} />
          </div>
        </>
      )}
    </div>
  )
}
