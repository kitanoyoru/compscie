import { useState, type JSX } from 'react'

import { EmptyState } from '../../components/ui'
import { repositorySnapshot } from '../../data/generated/repository'
import type { TutorCourse, TutorSession } from '../../data/tutor-types'
import { formatDay, plural } from '../../lib/format'

const VISIBLE_SESSIONS = 12

const TYPE_LABELS: Record<string, string> = {
  core: 'Core',
  depth: 'Depth',
  'check-in': 'Check-in',
  exam: 'Module exam',
  placement: 'Placement',
  'module-entry': 'Module entry',
  review: 'Review',
}

const AGENT_LABELS: Record<string, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  hermes: 'Hermes',
  web: 'Platform',
  retrofit: 'Migration',
}

/** "ClickHouse · Skip-index types": the topic, then the lesson or the module the session was about. */
function subject(session: TutorSession, courses: readonly TutorCourse[]): string | undefined {
  if (session.topic === undefined) {
    return undefined
  }

  const course = courses.find((candidate) => candidate.topic === session.topic)
  const topic = repositorySnapshot.topics.find((candidate) => candidate.slug === session.topic)?.title ?? course?.title ?? session.topic
  const lesson = course?.modules.flatMap((module) => module.lessons).find((candidate) => candidate.ref === session.lesson)
  const module = course?.modules.find((candidate) => candidate.id === session.module)
  const detail = lesson?.title ?? session.lesson ?? module?.title ?? session.module

  return detail === undefined ? topic : `${topic} · ${detail}`
}

interface TimelineProps {
  readonly sessions: readonly TutorSession[]
  readonly courses: readonly TutorCourse[]
  readonly now: Date
}

/** Every tutoring session, newest first: who ran it, what it covered and what it decided. */
export function Timeline({ sessions, courses, now }: TimelineProps): JSX.Element {
  const [expanded, setExpanded] = useState(false)
  const newestFirst = [...sessions].reverse()
  const visible = expanded ? newestFirst : newestFirst.slice(0, VISIBLE_SESSIONS)

  return (
    <section className="card" aria-labelledby="timeline-heading">
      <div className="card-header">
        <div>
          <h2 id="timeline-heading">Sessions</h2>
          {sessions.length > 0 && <p className="card-subtitle">{plural(sessions.length, 'session')} recorded, newest first</p>}
        </div>
      </div>

      {sessions.length === 0 ? (
        <EmptyState title="No sessions recorded" compact>
          Open an agent in this repository and say: continue.
        </EmptyState>
      ) : (
        <>
          <ol className="timeline" aria-label="Sessions, newest first">
            {visible.map((session) => {
              const about = subject(session, courses)
              const facts = [
                session.minutes !== undefined ? `${session.minutes} min` : undefined,
                session.warmup.asked > 0 ? `Warm-up ${session.warmup.success}/${session.warmup.asked}` : undefined,
                session.result,
              ].filter((fact): fact is string => fact !== undefined)

              return (
                <li key={session.id} className="timeline-item">
                  <div className="timeline-head">
                    <span className="timeline-day">{formatDay(session.day, now)}</span>
                    <span className="badge badge-compact">{TYPE_LABELS[session.type] ?? session.type}</span>
                    {!session.closed && (
                      <span className="badge badge-compact" data-status="warning">
                        Not closed
                      </span>
                    )}
                    <span className="timeline-agent">{AGENT_LABELS[session.by] ?? session.by}</span>
                  </div>
                  {about !== undefined && <p className="timeline-title">{about}</p>}
                  {facts.length > 0 && <p className="timeline-facts">{facts.join(' · ')}</p>}
                  {session.summary !== undefined && session.summary !== '' && <p className="timeline-summary">{session.summary}</p>}
                  {session.handoff !== undefined && session.handoff !== '' && (
                    <p className="timeline-handoff">
                      <span className="timeline-label">Hand-off</span> {session.handoff}
                    </p>
                  )}
                </li>
              )
            })}
          </ol>
          {newestFirst.length > VISIBLE_SESSIONS && (
            <button type="button" className="text-button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? 'Show recent sessions only' : `Show all ${newestFirst.length} sessions`}
            </button>
          )}
        </>
      )}
    </section>
  )
}
