import type { JSX } from 'react'
import { Link, useParams } from 'react-router'

import { usePageTitle } from '../components/RouteEffects'
import { TutorPending } from '../components/TutorPending'
import { PageHeader } from '../components/ui'
import { plural } from '../lib/format'
import { useTutor } from '../state/tutor-state'
import { ModuleList } from './courses/ModuleList'
import { finishedModules } from './courses/labels'
import { NotFoundPage } from './NotFoundPage'

export function CoursePage(): JSX.Element {
  const { topic = '' } = useParams()
  const { status, state } = useTutor()
  const course = state?.courses.find((candidate) => candidate.topic === topic)

  usePageTitle(course === undefined ? 'Course' : `${course.title} course`)

  if (status !== 'ready' || state === null) {
    return (
      <div className="page">
        <PageHeader eyebrow={<Link to="/courses">Courses</Link>} title="Course" titleId="course-heading" />
        <TutorPending status={status === 'ready' ? 'loading' : status} what="Courses need" loading="the course" />
      </div>
    )
  }

  if (course === undefined) {
    return <NotFoundPage />
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow={<Link to="/courses">Courses</Link>}
        title={course.title}
        titleId="course-heading"
        description={course.goal}
        aside={
          <p className="course-progress-text">
            {finishedModules(course)} of {plural(course.modules.length, 'module')}
          </p>
        }
      />

      <div className="next-step">
        <div>
          <p className="eyebrow">Next step</p>
          <p className="next-step-text">{course.next}</p>
        </div>
      </div>

      <ModuleList course={course} />
    </div>
  )
}
