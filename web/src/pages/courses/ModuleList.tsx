import type { JSX } from 'react'
import { Link } from 'react-router'

import { Icon } from '../../components/Icon'
import type { TutorCourse, TutorModule } from '../../data/tutor-types'
import { cleanTitle } from '../../lib/format'
import { LESSON_STATUS_LABELS, MODULE_STATUS_LABELS, lessonTone, moduleTone } from './labels'

function ExamMark({ label, passed }: { readonly label: string; readonly passed: boolean }): JSX.Element {
  return (
    <span className="badge badge-compact" data-status={passed ? 'good' : undefined}>
      {passed && <Icon name="check" size={13} />}
      {label}: {passed ? 'passed' : 'not yet'}
    </span>
  )
}

function ModuleCard({ topic, module, position }: { readonly topic: string; readonly module: TutorModule; readonly position: number }): JSX.Element {
  const headingId = `module-${module.id}-heading`

  return (
    <li>
      <section className="card module-card" aria-labelledby={headingId} data-module-status={module.status}>
        <div className="topic-head">
          <div>
            <p className="eyebrow">Module {position}</p>
            <h2 id={headingId}>{module.title}</h2>
          </div>
          <span className="badge" data-status={moduleTone(module.status)}>
            {MODULE_STATUS_LABELS[module.status]}
          </span>
        </div>

        <dl className="module-facts">
          <div>
            <dt>Goal</dt>
            <dd>{module.goal}</dd>
          </div>
          <div>
            <dt>Evidence of completion</dt>
            <dd>{module.evidence}</dd>
          </div>
        </dl>

        {module.status !== 'placed-out' && (
          <div className="chip-row" role="group" aria-label="Module exam">
            <ExamMark label="Lab exam" passed={module.examLab} />
            <ExamMark label="Mock interview" passed={module.examInterview} />
          </div>
        )}

        <div className="topic-notes">
          <h3 className="subheading">
            Lessons
            <span className="count">{module.lessons.length}</span>
          </h3>
          {module.lessons.length === 0 ? (
            <p className="empty-line">
              <span className="empty-line-title">No lessons yet.</span> The tutor plans them when the module starts.
            </p>
          ) : (
            <ol className="note-list lesson-list" aria-label={`Lessons of ${module.title}`}>
              {module.lessons.map((lesson) => (
                <li key={lesson.ref}>
                  <div className="lesson-text">
                    {lesson.noteSlug === undefined ? (
                      <span className="lesson-title">{lesson.title}</span>
                    ) : (
                      <Link className="note-link" to={`/notes/${topic}/${lesson.noteSlug}`}>
                        {lesson.title}
                      </Link>
                    )}
                    <span className="lesson-idea">{lesson.idea}</span>
                  </div>
                  <span className="badge badge-compact" data-status={lessonTone(lesson.status)}>
                    {LESSON_STATUS_LABELS[lesson.status]}
                    {lesson.legacy && <span className="sr-only"> (taught before records were kept)</span>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>

        {module.reading.length > 0 && (
          <div className="topic-notes">
            <h3 className="subheading">Reading</h3>
            <ul className="reading-list" aria-label={`Reading for ${module.title}`}>
              {module.reading.map((reading) => (
                <li key={reading.path}>
                  {reading.noteSlug === undefined ? (
                    <code>{reading.path}</code>
                  ) : (
                    <Link className="note-link" to={`/notes/${topic}/${reading.noteSlug}`}>
                      {cleanTitle(reading.title)}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </li>
  )
}

/** Every module of a course in teaching order, with its lessons, exam state and reading. */
export function ModuleList({ course }: { readonly course: TutorCourse }): JSX.Element {
  return (
    <ol className="module-list" aria-label={`Modules of ${course.title}`}>
      {course.modules.map((module, index) => (
        <ModuleCard key={module.id} topic={course.topic} module={module} position={index + 1} />
      ))}
    </ol>
  )
}
