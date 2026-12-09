import { useEffect, useRef, useState, type JSX } from 'react'
import { Link } from 'react-router'

import { Icon } from '../../components/Icon'
import { NoteContent, useNoteContent } from '../../components/NoteContent'
import { useToast } from '../../components/Toast'
import { EmptyState } from '../../components/ui'
import { repositorySnapshot } from '../../data/generated/repository'
import { notePath } from '../../data/notes'
import { topicTitle } from '../../data/topics'
import type { SolveOutcome } from '../../domain/personal-types'
import { quizQueue } from '../../domain/quiz'
import { cleanTitle, plural } from '../../lib/format'
import { useTutor } from '../../state/tutor-state'

/**
 * Note questions are answered against the repository's record, so they need the local platform.
 * Until the record loads, and where there is no platform to load it from, this card says so.
 */
export function QuestionRunner(): JSX.Element {
  const { status } = useTutor()

  // One section for every state, so the region stays the same element while the record loads.
  return (
    <section className="card question-runner" aria-labelledby="questions-heading">
      {status === 'ready' ? (
        <Questions />
      ) : (
        <>
          <div className="card-header">
            <div>
              <h2 id="questions-heading">Note questions</h2>
            </div>
          </div>
          {status === 'loading' ? (
            <p className="empty-line" role="status">
              Loading your review record…
            </p>
          ) : (
            <EmptyState title="Not available here" compact>
              Note questions need the local platform. Start it with <code>make platform</code>.
            </EmptyState>
          )}
        </>
      )}
    </section>
  )
}

/**
 * One note question at a time: due ones first, then the day's new ones. Answer from memory,
 * compare with the reference answer or open the note, then grade yourself; grades feed the same
 * schedule as problems.
 */
function Questions(): JSX.Element {
  const { reviews, recordReview, undoReview } = useTutor()
  const showToast = useToast()
  const queue = quizQueue(repositorySnapshot, reviews, new Date())
  const current = queue.due[0]?.card ?? queue.fresh[0]
  const isNew = queue.due.length === 0
  const [revealed, setRevealed] = useState<string | null>(null)
  const showNote = current !== undefined && revealed === current.id
  const [answered, setAnswered] = useState<string | null>(null)
  const showAnswer = current !== undefined && answered === current.id
  const note = useNoteContent(current?.note.topicSlug ?? '', current?.note.slug ?? '', showNote)
  const heading = useRef<HTMLHeadingElement>(null)
  const graded = useRef(false)
  const saving = useRef(false)

  // After the last card the grade buttons disappear; keep keyboard focus in this section.
  useEffect(() => {
    if (graded.current && current === undefined) {
      heading.current?.focus()
    }

    graded.current = false
  }, [current])

  async function grade(outcome: SolveOutcome): Promise<void> {
    // One answer at a time: a second click while the first is being saved would grade the same card twice.
    if (current === undefined || saving.current) {
      return
    }

    const cardId = current.id

    saving.current = true
    graded.current = true

    const at = await recordReview(cardId, outcome)

    saving.current = false

    if (at === null) {
      graded.current = false
      showToast({ message: 'The answer was not saved: the local platform did not respond' })
      return
    }

    setRevealed(null)
    setAnswered(null)
    showToast({
      message: outcome === 'success' ? 'Marked “Got it”' : 'Marked “Shaky”: back tomorrow',
      action: { label: 'Undo', onAction: () => void undoReview(cardId, at) },
    })
  }

  return (
    <>
      <div className="card-header">
        <div>
          <h2 id="questions-heading" ref={heading} tabIndex={-1}>
            Note questions
          </h2>
          <p className="card-subtitle">
            {plural(queue.due.length, 'question')} due · {queue.fresh.length} new today
          </p>
        </div>
      </div>

      {current === undefined ? (
        <EmptyState title="All caught up" compact>
          {queue.unseen > 0 ? 'New questions unlock tomorrow.' : 'Every question is scheduled; due ones come back here.'}
        </EmptyState>
      ) : (
        <div className="quiz">
          <p className="quiz-meta">
            <span className="badge" data-status={isNew ? undefined : 'due'}>
              {isNew ? 'New' : 'Due'}
            </span>
            {current.kind === 'interview' && <span className="badge">Interview</span>}
            <span>{topicTitle(current.note.topicSlug)}</span>
            <Link to={notePath(current.note)}>{cleanTitle(current.note.title)}</Link>
          </p>
          <p className="quiz-question" id="quiz-question">
            {current.question}
          </p>

          <div className="button-row">
            {current.answer !== '' && (
              <button
                type="button"
                className="button button-secondary button-small"
                aria-expanded={showAnswer}
                aria-controls="quiz-answer"
                onClick={() => setAnswered(showAnswer ? null : current.id)}
              >
                <Icon name="cards" size={14} />
                {showAnswer ? 'Hide answer' : 'Show answer'}
              </button>
            )}
            <button
              type="button"
              className="button button-quiet button-small"
              aria-expanded={showNote}
              aria-controls="quiz-note"
              onClick={() => setRevealed(showNote ? null : current.id)}
            >
              <Icon name="book" size={14} />
              {showNote ? 'Hide note' : 'Show note'}
            </button>
          </div>

          {current.answer !== '' && (
            <div id="quiz-answer" className="quiz-answer" hidden={!showAnswer} role="group" aria-label="Reference answer">
              <p className="quiz-answer-label">Reference answer</p>
              <p className="quiz-answer-text">{current.answer}</p>
            </div>
          )}

          <div
            id="quiz-note"
            className="quiz-note"
            hidden={!showNote}
            tabIndex={showNote ? 0 : undefined}
            role="group"
            aria-label={`Note: ${cleanTitle(current.note.title)}`}
          >
            {note?.status === 'ready' && <NoteContent html={note.content.html} />}
            {note?.status === 'loading' && <p className="empty-line">Loading note…</p>}
            {(note?.status === 'missing' || note?.status === 'error') && (
              <p className="empty-line">
                This note is not available here. <Link to={notePath(current.note)}>Open the note page</Link>.
              </p>
            )}
          </div>

          <div className="button-row" role="group" aria-label="How well did you answer?">
            <button type="button" className="button button-primary" onClick={() => void grade('success')}>
              <Icon name="check" />
              Got it
            </button>
            <button type="button" className="button button-secondary" onClick={() => void grade('needs-review')}>
              <Icon name="rotate" />
              Shaky
            </button>
          </div>
        </div>
      )}
    </>
  )
}
