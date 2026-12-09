import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { ID_PATTERN } from './events.ts'

export const EVIDENCE_KINDS = ['sql', 'code', 'design'] as const
export type EvidenceKind = (typeof EVIDENCE_KINDS)[number]

export interface Lesson {
  id: string
  title: string
  /** The one idea the lesson teaches, in a sentence. */
  idea: string
  evidence: EvidenceKind
  /** Path of the lesson note, relative to the topic folder. */
  note: string
}

export interface Module {
  id: string
  title: string
  goal: string
  /** What proves the module is done, in words. */
  evidence: string
  /** Existing notes to read for this module, relative to the topic folder. */
  reading: string[]
  /** Empty until the module entry session plans them. */
  lessons: Lesson[]
}

/** The syllabus of one topic. It holds no status: status comes from the event log. */
export interface Course {
  v: 1
  topic: string
  goal: string
  modules: Module[]
}

export function coursePath(topic: string): string {
  return `notes/${topic}/curriculum/course.json`
}

export function defaultNotePath(moduleId: string, lessonId: string): string {
  return `lessons/${moduleId}/${lessonId}.md`
}

export function lessonRef(moduleId: string, lessonId: string): string {
  return `${moduleId}/${lessonId}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSafeRelative(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value !== '' &&
    !path.posix.isAbsolute(value) &&
    !value.includes('\\') &&
    !value.split('/').includes('..')
  )
}

/** Every problem with a course outline, in file order. An empty list means it is valid. */
export function validateCourse(value: unknown, topic: string): string[] {
  if (!isRecord(value)) {
    return ['the course is not a JSON object']
  }

  const problems: string[] = []

  if (value.v !== 1) {
    problems.push('v must be 1')
  }

  if (value.topic !== topic) {
    problems.push(`topic is "${String(value.topic)}" but the folder is "${topic}"`)
  }

  if (typeof value.goal !== 'string') {
    problems.push('goal must be text')
  }

  if (!Array.isArray(value.modules)) {
    return [...problems, 'modules must be a list']
  }

  const moduleIds = new Set<string>()
  const lessonIds = new Set<string>()

  value.modules.forEach((module: unknown, index) => {
    if (!isRecord(module)) {
      problems.push(`module ${index + 1} is not an object`)
      return
    }

    const name = typeof module.id === 'string' ? module.id : `#${index + 1}`

    if (typeof module.id !== 'string' || !ID_PATTERN.test(module.id)) {
      problems.push(`module ${name}: id must be lowercase letters, digits and hyphens`)
    } else if (moduleIds.has(module.id)) {
      problems.push(`module ${name}: duplicate module id`)
    } else {
      moduleIds.add(module.id)
    }

    for (const key of ['title', 'goal', 'evidence'] as const) {
      if (typeof module[key] !== 'string' || (key === 'title' && module[key].trim() === '')) {
        problems.push(`module ${name}: ${key} must be text`)
      }
    }

    if (!Array.isArray(module.reading) || !module.reading.every(isSafeRelative)) {
      problems.push(`module ${name}: reading must list paths inside the topic folder`)
    }

    if (!Array.isArray(module.lessons)) {
      problems.push(`module ${name}: lessons must be a list`)
      return
    }

    module.lessons.forEach((lesson: unknown, position) => {
      if (!isRecord(lesson)) {
        problems.push(`module ${name}: lesson ${position + 1} is not an object`)
        return
      }

      const label = `lesson ${name}/${typeof lesson.id === 'string' ? lesson.id : `#${position + 1}`}`

      if (typeof lesson.id !== 'string' || !ID_PATTERN.test(lesson.id)) {
        problems.push(`${label}: id must be lowercase letters, digits and hyphens`)
      } else if (lessonIds.has(lesson.id)) {
        problems.push(`${label}: duplicate lesson id (a lesson id is unique in the whole course)`)
      } else {
        lessonIds.add(lesson.id)
      }

      for (const key of ['title', 'idea'] as const) {
        if (typeof lesson[key] !== 'string' || lesson[key].trim() === '') {
          problems.push(`${label}: ${key} must be text`)
        }
      }

      if (typeof lesson.evidence !== 'string' || !(EVIDENCE_KINDS as readonly string[]).includes(lesson.evidence)) {
        problems.push(`${label}: evidence is "${String(lesson.evidence)}", expected sql, code or design`)
      }

      if (!isSafeRelative(lesson.note) || !lesson.note.startsWith('lessons/') || !lesson.note.endsWith('.md')) {
        problems.push(`${label}: note must be a .md path under lessons/`)
      }
    })
  })

  return problems
}

/** The course of a topic, or `null` when the topic has none. Throws, listing every problem, when it is invalid. */
export function loadCourse(root: string, topic: string): Course | null {
  const file = path.join(root, coursePath(topic))

  if (!existsSync(file)) {
    return null
  }

  let value: unknown

  try {
    value = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    throw new Error(`${coursePath(topic)} is not valid JSON`)
  }

  const problems = validateCourse(value, topic)

  if (problems.length > 0) {
    throw new Error(`${coursePath(topic)} is invalid:\n- ${problems.join('\n- ')}`)
  }

  return value as Course
}

/** Topic folders that have a course file, by name. */
export function courseTopics(root: string): string[] {
  const notesRoot = path.join(root, 'notes')

  if (!existsSync(notesRoot)) {
    return []
  }

  return readdirSync(notesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== '_template')
    .map((entry) => entry.name)
    .filter((topic) => existsSync(path.join(root, coursePath(topic))))
    .sort((left, right) => left.localeCompare(right))
}

/** Every valid course, by topic name. Throws on the first invalid one. */
export function loadCourses(root: string): Course[] {
  return courseTopics(root).flatMap((topic) => loadCourse(root, topic) ?? [])
}

/** Every course that loads, plus one message per course file that does not. Never throws. */
export function loadCoursesSafe(root: string): { courses: Course[]; problems: string[] } {
  const courses: Course[] = []
  const problems: string[] = []

  for (const topic of courseTopics(root)) {
    try {
      const course = loadCourse(root, topic)

      if (course !== null) {
        courses.push(course)
      }
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error))
    }
  }

  return { courses, problems }
}

export function saveCourse(root: string, course: Course): void {
  const file = path.join(root, coursePath(course.topic))

  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(course, null, 2)}\n`)
}

export function findModule(course: Course, moduleId: string): Module | undefined {
  return course.modules.find((module) => module.id === moduleId)
}

/** The lesson a `<module id>/<lesson id>` reference names, with its module. */
export function findLesson(course: Course, ref: string): { module: Module; lesson: Lesson } | undefined {
  const [moduleId, lessonId] = ref.split('/')
  const module = course.modules.find((candidate) => candidate.id === moduleId)
  const lesson = module?.lessons.find((candidate) => candidate.id === lessonId)

  return module !== undefined && lesson !== undefined ? { module, lesson } : undefined
}
