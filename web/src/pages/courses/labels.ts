import type { TutorCourse, TutorLessonStatus, TutorModuleStatus } from '../../data/tutor-types'

export const MODULE_STATUS_LABELS: Record<TutorModuleStatus, string> = {
  planned: 'Planned',
  'in-progress': 'In progress',
  'awaiting-exam': 'Awaiting exam',
  complete: 'Complete',
  'placed-out': 'Placed out',
}

export const LESSON_STATUS_LABELS: Record<TutorLessonStatus, string> = {
  planned: 'Planned',
  open: 'Open',
  'core-done': 'Core done',
  'depth-done': 'Depth done',
  closed: 'Closed',
}

/** The badge tone of a status: finished, under way, or not started (no tone). */
export function moduleTone(status: TutorModuleStatus): 'good' | 'due' | undefined {
  if (status === 'complete' || status === 'placed-out') {
    return 'good'
  }

  return status === 'planned' ? undefined : 'due'
}

export function lessonTone(status: TutorLessonStatus): 'good' | 'due' | undefined {
  if (status === 'closed') {
    return 'good'
  }

  return status === 'planned' ? undefined : 'due'
}

/** Modules that need no more work: passed both exam parts, or placed out. */
export function finishedModules(course: TutorCourse): number {
  return course.modules.filter((module) => module.status === 'complete' || module.status === 'placed-out').length
}

export function coursePath(topic: string): string {
  return `/courses/${topic}`
}
