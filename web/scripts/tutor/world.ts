import { collectCards, type CardIndex } from './cards.ts'
import { loadCoursesSafe, type Course } from './course.ts'
import { readEvents, type TutorEvent } from './events.ts'
import { topicState, type TopicState } from './state.ts'

/** Notes, courses, events and derived status of one repository, loaded once per command. */
export interface World {
  index: CardIndex
  courses: Course[]
  states: Map<string, TopicState>
  events: TutorEvent[]
  /** Broken log lines, course files that do not load, notes the parser rejects. */
  problems: string[]
}

/** Loads everything and never throws: what cannot be read is listed in `problems`. */
export function loadWorld(root: string): World {
  const log = readEvents(root)
  const problems = log.problems.map((problem) => `notes/progress.jsonl ${problem}`)
  let index: CardIndex = { snapshot: { topics: [], notes: [] }, cards: [] }

  try {
    index = collectCards(root)
  } catch (error) {
    problems.push(`notes: ${error instanceof Error ? error.message : String(error)}`)
  }

  const loaded = loadCoursesSafe(root)
  problems.push(...loaded.problems)

  return {
    index,
    courses: loaded.courses,
    states: new Map(loaded.courses.map((course) => [course.topic, topicState(course, log.events)])),
    events: log.events,
    problems,
  }
}

/** The title in the topic README, or the folder name when the README cannot be read. */
export function topicTitle(world: World, topic: string): string {
  return world.index.snapshot.topics.find((candidate) => candidate.slug === topic)?.title ?? topic
}
