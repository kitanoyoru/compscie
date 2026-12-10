import type { JSX } from 'react'
import { Link } from 'react-router'

import { EmptyState } from '../../components/ui'
import { repositorySnapshot } from '../../data/generated/repository'
import { notePath } from '../../data/notes'
import type { TutorCourse, TutorMissedAnswer, TutorState } from '../../data/tutor-types'
import { quizCards, type QuizCard } from '../../domain/quiz'
import { countWeakSpots, groupWeakSpots, type TopicWeakness } from '../../domain/weak-spots'
import { cleanTitle, formatDay, plural } from '../../lib/format'

const cards = quizCards(repositorySnapshot)

const ORIGIN_LABELS: Record<string, string> = {
  'check-in': 'a check-in',
  'warm-up': 'a warm-up',
  exam: 'an exam',
  placement: 'a placement',
  session: 'a session',
}

function NoteLink({ card }: { readonly card: QuizCard }): JSX.Element {
  return (
    <Link className="note-link" to={notePath(card.note)}>
      {cleanTitle(card.note.title)}
    </Link>
  )
}

/** Where a missed answer was given: the lesson of a check-in or the module of an exam. */
function missedSource(answer: TutorMissedAnswer, course: TutorCourse | undefined): string {
  if (answer.source === 'exam') {
    const module = course?.modules.find((candidate) => candidate.id === answer.module)

    return `Exam, ${module?.title ?? answer.module ?? 'module'}`
  }

  const lesson = course?.modules.flatMap((module) => module.lessons).find((candidate) => candidate.ref === answer.lesson)

  return `Check-in, ${lesson?.title ?? answer.lesson ?? 'lesson'}`
}

function TopicGroup({ group, title, course, now }: { readonly group: TopicWeakness; readonly title: string; readonly course: TutorCourse | undefined; readonly now: Date }): JSX.Element {
  const headingId = `weak-${group.topic}-heading`

  return (
    <section className="weak-topic" aria-labelledby={headingId}>
      <h3 id={headingId} className="weak-topic-title">
        {title}
      </h3>

      {group.concepts.map((concept) => (
        <div key={concept.concept} className="weak-concept">
          <h4 className="subheading">{concept.concept}</h4>
          <ul className="weak-list" aria-label={`${title}: ${concept.concept}`}>
            {concept.spots.map((spot) => (
              <li key={spot.id}>
                <span className="badge badge-compact" data-status="warning">
                  Weak spot
                </span>
                <div className="weak-text">
                  <p>{spot.statement}</p>
                  <p className="weak-meta">
                    From {ORIGIN_LABELS[spot.origin] ?? spot.origin}, opened {formatDay(spot.openedDay, now)}
                    {spot.cardRef !== undefined && (
                      <>
                        {' · '}
                        <NoteLink card={spot.cardRef} />
                      </>
                    )}
                  </p>
                </div>
              </li>
            ))}
            {concept.shaky.map((card) => (
              <li key={card.id}>
                <span className="badge badge-compact" data-status="due">
                  Shaky card
                </span>
                <div className="weak-text">
                  <p>{card.question}</p>
                  <p className="weak-meta">
                    <NoteLink card={card} />
                  </p>
                </div>
              </li>
            ))}
            {concept.stale !== undefined && (
              <li>
                <span className="badge badge-compact">Stale</span>
                <div className="weak-text">
                  <p>No lesson or review for 30+ days</p>
                  <p className="weak-meta">
                    {concept.stale.lastDay === null ? 'Never reviewed' : `Last touched ${formatDay(concept.stale.lastDay, now)}`}
                  </p>
                </div>
              </li>
            )}
          </ul>
        </div>
      ))}

      {group.missed.length > 0 && (
        <div className="weak-concept">
          <h4 className="subheading">Missed answers</h4>
          <ul className="weak-list" aria-label={`${title}: missed answers`}>
            {group.missed.map((answer, index) => (
              <li key={`${answer.day}-${index}`}>
                <span className="badge badge-compact" data-status={answer.grade === 'wrong' ? 'warning' : undefined}>
                  {answer.grade === 'wrong' ? 'Wrong' : 'Partial'}
                </span>
                <div className="weak-text">
                  <p>{answer.question}</p>
                  <p className="weak-meta">
                    {missedSource(answer, course)}, {formatDay(answer.day, now)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {group.olderMissed > 0 && <p className="card-footnote">{plural(group.olderMissed, 'older answer')} not shown.</p>}
        </div>
      )}
    </section>
  )
}

/** What the record says the learner is unsure about, by topic and then by concept. */
export function WeakSpots({ state, now }: { readonly state: TutorState; readonly now: Date }): JSX.Element {
  const groups = groupWeakSpots(state, cards, repositorySnapshot.topics)
  const counts = countWeakSpots(groups)
  const summary = [
    counts.spots > 0 ? `${counts.spots} open` : undefined,
    counts.shaky > 0 ? plural(counts.shaky, 'shaky card') : undefined,
    counts.missed > 0 ? plural(counts.missed, 'missed answer') : undefined,
    counts.stale > 0 ? plural(counts.stale, 'stale concept') : undefined,
  ].filter((part): part is string => part !== undefined)

  return (
    <section className="card" aria-labelledby="weak-heading">
      <div className="card-header">
        <div>
          <h2 id="weak-heading">Weak spots</h2>
          {summary.length > 0 && <p className="card-subtitle">{summary.join(' · ')}</p>}
        </div>
      </div>

      {groups.length === 0 ? (
        <EmptyState title="No weak spots recorded" compact>
          The tutor opens one when an answer shows a gap, and closes it after two clean reviews on different days.
        </EmptyState>
      ) : (
        groups.map((group) => {
          const course = state.courses.find((candidate) => candidate.topic === group.topic)
          const title = repositorySnapshot.topics.find((topic) => topic.slug === group.topic)?.title ?? course?.title ?? group.topic

          return <TopicGroup key={group.topic} group={group} title={title} course={course} now={now} />
        })
      )}
    </section>
  )
}
