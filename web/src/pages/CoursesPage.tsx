import type { JSX } from 'react'
import { Link } from 'react-router'

import { Icon } from '../components/Icon'
import { usePageTitle } from '../components/RouteEffects'
import { TutorPending } from '../components/TutorPending'
import { EmptyState, PageHeader } from '../components/ui'
import type { TutorCourse } from '../data/tutor-types'
import { plural } from '../lib/format'
import { useTutor } from '../state/tutor-state'
import { MODULE_STATUS_LABELS, coursePath, finishedModules, moduleTone } from './courses/labels'

function CourseCard({ course }: { readonly course: TutorCourse }): JSX.Element {
  const headingId = `course-${course.topic}-heading`
  const finished = finishedModules(course)

  return (
    <article className="card course-card" aria-labelledby={headingId}>
      <div>
        <h2 id={headingId}>
          <Link className="course-link" to={coursePath(course.topic)}>
            {course.title}
          </Link>
        </h2>
        <p className="topic-focus">{course.goal}</p>
      </div>

      <div className="course-progress">
        <p className="course-progress-text">
          {finished} of {plural(course.modules.length, 'module')}
        </p>
        <ol className="module-strip" aria-label={`Modules of ${course.title}`}>
          {course.modules.map((module) => (
            <li key={module.id} data-tone={moduleTone(module.status) ?? 'none'}>
              <span className="sr-only">
                {module.title}: {MODULE_STATUS_LABELS[module.status]}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="next-step">
        <div>
          <p className="eyebrow">Next step</p>
          <p className="next-step-text">{course.next}</p>
        </div>
      </div>

      <p>
        <Link className="text-link" to={coursePath(course.topic)} aria-label={`Open the ${course.title} course`}>
          Open course
          <Icon name="arrowRight" size={14} className="icon-trailing" />
        </Link>
      </p>
    </article>
  )
}

export function CoursesPage(): JSX.Element {
  usePageTitle('Courses')
  const { status, state } = useTutor()

  return (
    <div className="page">
      <PageHeader title="Courses" titleId="courses-heading" description="Each topic as modules and lessons, with where you are in it." />

      {status !== 'ready' || state === null ? (
        <TutorPending status={status === 'ready' ? 'loading' : status} what="Courses need" loading="courses" />
      ) : state.courses.length === 0 ? (
        <EmptyState title="No courses yet">
          Ask an agent in this repository to start a topic. It writes the outline with <code>./tutor course init</code>.
        </EmptyState>
      ) : (
        <div className="topic-grid">
          {state.courses.map((course) => (
            <CourseCard key={course.topic} course={course} />
          ))}
        </div>
      )}
    </div>
  )
}
