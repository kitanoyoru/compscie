import { dayKeyOf, localDayKey } from '../../src/lib/calendar.ts'
import { quizQueue } from '../../src/domain/quiz.ts'
import { collectCards, type CardIndex } from './cards.ts'
import { findLesson, findModule, loadCoursesSafe, type Course } from './course.ts'
import { readEvents } from './events.ts'
import { currentBranch, lessonBranch, realRun, type Run } from './git.ts'
import { propose, type Proposal } from './proposal.ts'
import { PER_TOPIC_LIMIT, REVIEW_SESSION_LIMIT, selectWarmup, WARMUP_LIMIT, type WarmupCard } from './queue.ts'
import {
  daysBetween,
  questions,
  reviewsFrom,
  sessions,
  topicState,
  weakSpots,
  type OpenQuestion,
  type SessionRecord,
  type TopicState,
  type WeakSpot,
} from './state.ts'
import { AGENT, mainSteps, startSteps, WARMUP_STEPS, WRAP_UP_STEPS } from './steps.ts'

/** Everything an agent needs to run today's session. `./tutor brief` prints it; the platform reads parts of it. */
export interface Brief {
  /** The local day the brief is for. */
  today: string
  lastSession?: SessionRecord & { daysAgo: number }
  /** A session that was started and never ended: the agent may have died mid-session. */
  unclosedSession?: SessionRecord
  /** A closed lesson whose branch is not merged yet. Nothing new is taught until it lands. */
  pendingLesson?: { branch: string; topic: string; lesson: string }
  /** Broken lines in the event log and course files that do not load. */
  logProblems: string[]
  proposal: Proposal
  proposalTitle: string
  /** Facts about the proposed lesson or module: its idea, goal, note path, reading. */
  context: string[]
  warmup: WarmupCard[]
  dueCount: number
  weakSpots: WeakSpot[]
  questions: OpenQuestion[]
  start: string[]
  steps: string[]
}

export interface BriefOptions {
  run?: Run
  /** Propose only for this topic: the learner asked for it by name. */
  topic?: string
}

export interface World {
  index: CardIndex
  courses: Course[]
  states: Map<string, TopicState>
  problems: string[]
}

/** Notes, courses and derived state of the repository. Problems are collected, not thrown. */
export function loadWorld(root: string): World & ReturnType<typeof readEvents> {
  const log = readEvents(root)
  const problems = [...log.problems.map((problem) => `notes/progress.jsonl ${problem}`)]
  let index: CardIndex = { snapshot: { topics: [], notes: [] }, cards: [] }

  try {
    index = collectCards(root)
  } catch (error) {
    problems.push(`notes: ${error instanceof Error ? error.message : String(error)}`)
  }

  const loaded = loadCoursesSafe(root)
  problems.push(...loaded.problems)

  return {
    ...log,
    index,
    courses: loaded.courses,
    states: new Map(loaded.courses.map((course) => [course.topic, topicState(course, log.events)])),
    problems,
  }
}

function topicTitle(world: World, topic: string): string {
  return world.index.snapshot.topics.find((candidate) => candidate.slug === topic)?.title ?? topic
}

const SESSION_NAMES = { core: 'core session', depth: 'depth session', 'check-in': 'check-in' } as const

export function proposalTitle(world: World, proposal: Proposal): string {
  if (proposal.type === 'review') {
    return 'Review only'
  }

  if (proposal.type === 'none') {
    return 'Nothing to propose'
  }

  const topic = topicTitle(world, proposal.topic)
  const course = world.courses.find((candidate) => candidate.topic === proposal.topic)

  switch (proposal.type) {
    case 'core':
    case 'depth':
    case 'check-in': {
      const title = (course && findLesson(course, proposal.lesson)?.lesson.title) ?? proposal.lesson
      return `${topic} · lesson "${title}" · ${SESSION_NAMES[proposal.type]}`
    }
    case 'exam':
      return `${topic} · module "${(course && findModule(course, proposal.module)?.title) ?? proposal.module}" · exam, ${proposal.part} part`
    case 'module-entry':
      return `${topic} · module "${(course && findModule(course, proposal.module)?.title) ?? proposal.module}" · module entry`
    case 'placement':
      return `${topic} · placement quiz and syllabus`
  }
}

function proposalContext(world: World, proposal: Proposal): string[] {
  if (proposal.type === 'review' || proposal.type === 'none') {
    return []
  }

  const course = world.courses.find((candidate) => candidate.topic === proposal.topic)
  const folder = `notes/${proposal.topic}`

  if (proposal.type === 'placement') {
    return [`Topic folder: ${folder}/ (README.md holds the goals and resources)`]
  }

  if (course === undefined) {
    return []
  }

  if ('lesson' in proposal) {
    const found = findLesson(course, proposal.lesson)

    if (found === undefined) {
      return []
    }

    return [
      `Idea: ${found.lesson.idea}`,
      `Module goal: ${found.module.goal}`,
      `Lesson note: ${folder}/${found.lesson.note}`,
      `Evidence: ${found.lesson.evidence} (${found.lesson.evidence === 'design' ? `an artefact under ${folder}/labs/design/` : `a runnable file under ${folder}/labs/`})`,
      ...(found.module.reading.length > 0 ? [`Reading: ${found.module.reading.map((item) => `${folder}/${item}`).join(', ')}`] : []),
    ]
  }

  const module = findModule(course, proposal.module)

  if (module === undefined) {
    return []
  }

  return [
    `Module goal: ${module.goal}`,
    `Evidence of completion: ${module.evidence}`,
    ...(module.lessons.length > 0 ? [`Lessons: ${module.lessons.map((lesson) => `${folder}/${lesson.note}`).join(', ')}`] : []),
    ...(module.reading.length > 0 ? [`Reading: ${module.reading.map((item) => `${folder}/${item}`).join(', ')}`] : []),
  ]
}

/** The closed lesson whose branch is checked out, if any: its pull request has not merged yet. */
function pendingLessonOf(world: World, branch: string | null): Brief['pendingLesson'] {
  if (branch === null || !branch.startsWith('lesson/')) {
    return undefined
  }

  for (const course of world.courses) {
    for (const module of world.states.get(course.topic)?.modules ?? []) {
      for (const lesson of module.lessons) {
        if (lesson.status === 'closed' && lessonBranch(course.topic, lesson.ref) === branch) {
          return { branch, topic: course.topic, lesson: lesson.ref }
        }
      }
    }
  }

  return undefined
}

export function buildBrief(root: string, now: Date, options: BriefOptions = {}): Brief {
  const world = loadWorld(root)
  const { events } = world
  const today = dayKeyOf(now)
  const reviews = reviewsFrom(events)
  const queue = quizQueue(world.index.snapshot, reviews, now)
  const allSessions = sessions(events)
  const last = allSessions.at(-1)
  const pendingLesson = pendingLessonOf(world, currentBranch(root, options.run ?? realRun))
  const openWeakSpots = weakSpots(events).filter((spot) => spot.resolvedDay === undefined)
  const lastLesson = events.findLast((event) => event.kind === 'lesson')
  const onlyTopic = options.topic

  const proposal = propose({
    today,
    topics: world.index.snapshot.topics.filter((topic) => onlyTopic === undefined || topic.slug === onlyTopic),
    courses: world.courses,
    states: world.states,
    sessions: allSessions,
    dueCount: queue.due.length,
    pendingLesson: pendingLesson !== undefined,
    ...(lastLesson?.kind === 'lesson' ? { lastLessonTopic: lastLesson.topic } : {}),
  })

  const reviewOnly = proposal.type === 'review'
  const warmup = selectWarmup({
    due: queue.due,
    fresh: queue.fresh,
    weakCardIds: openWeakSpots.map((spot) => spot.card),
    cards: world.index.cards,
    limit: reviewOnly ? REVIEW_SESSION_LIMIT : WARMUP_LIMIT,
    perTopic: reviewOnly ? REVIEW_SESSION_LIMIT : PER_TOPIC_LIMIT,
    reviewedToday: new Set(reviews.filter((review) => localDayKey(review.reviewedAt) === today).map((review) => review.cardId)),
  })

  const lessonPlanned =
    proposal.type === 'core' &&
    world.states
      .get(proposal.topic)
      ?.modules.flatMap((module) => module.lessons)
      .find((lesson) => lesson.ref === proposal.lesson)?.status === 'planned'

  return {
    today,
    ...(last !== undefined ? { lastSession: { ...last, daysAgo: daysBetween(last.day, today) } } : {}),
    ...(last !== undefined && !last.closed ? { unclosedSession: last } : {}),
    ...(pendingLesson !== undefined ? { pendingLesson } : {}),
    logProblems: world.problems,
    proposal,
    proposalTitle: proposalTitle(world, proposal),
    context: proposalContext(world, proposal),
    warmup,
    dueCount: queue.due.length,
    weakSpots: openWeakSpots,
    questions: questions(events).filter((question) => question.answeredDay === undefined),
    start: startSteps(proposal, { lessonPlanned, pendingLesson: pendingLesson !== undefined }),
    steps: mainSteps(proposal),
  }
}

function numbered(steps: readonly string[]): string[] {
  return steps.map((step, index) => `${index + 1}. ${step}`)
}

function indented(text: string, prefix: string): string {
  return text.split('\n').join(`\n${prefix}`)
}

const MAIN_TIME: Partial<Record<Proposal['type'], string>> = {
  core: '20-30 minutes',
  depth: '20-30 minutes',
  'check-in': '10-15 minutes',
  exam: '30-40 minutes',
  'module-entry': '15-20 minutes',
  placement: '30-40 minutes',
}

/** The brief as the text an agent reads and follows. */
export function renderBrief(brief: Brief): string {
  const lines: string[] = [`# Tutor brief for ${brief.today}`, '']

  if (brief.logProblems.length > 0) {
    lines.push('Problems to fix first (./tutor check lists them too):', ...brief.logProblems.map((problem) => `- ${problem}`), '')
  }

  if (brief.lastSession !== undefined) {
    const session = brief.lastSession
    const when = session.daysAgo === 0 ? 'today' : session.daysAgo === 1 ? 'yesterday' : `${session.daysAgo} days ago`
    const what = [session.type, session.topic, session.lesson ?? session.module].filter((part) => part !== undefined).join(' · ')

    lines.push(`Last session: ${session.day} (${when}), ${session.by}, ${what}.`)

    if (session.summary !== undefined && session.summary !== '') {
      lines.push(`Summary: ${indented(session.summary, '  ')}`)
    }

    if (session.handoff !== undefined && session.handoff !== '') {
      lines.push(`Hand-off: ${indented(session.handoff, '  ')}`)
    }
  } else {
    lines.push('Last session: none recorded yet.')
  }

  if (brief.unclosedSession !== undefined) {
    lines.push(
      `Warning: the ${brief.unclosedSession.by} session started ${brief.unclosedSession.startedAt} was never ended. Starting a new session closes it as "(not closed)".`,
    )
  }

  if (brief.pendingLesson !== undefined) {
    lines.push(`Pending: lesson ${brief.pendingLesson.lesson} is closed on branch ${brief.pendingLesson.branch} and not merged yet.`)
  }

  lines.push(
    '',
    `Proposal: ${brief.proposalTitle}`,
    `Why: ${brief.proposal.reason}`,
    ...brief.context.map((line) => `- ${line}`),
    'Tell the learner the proposal in one line and ask whether to go on. For another topic: ./tutor brief --topic <slug>',
  )

  if (brief.start.length > 0) {
    lines.push('', '## Start', '', ...numbered(brief.start), '', `${AGENT} is your own name: claude, codex or hermes.`)
  }

  if (brief.warmup.length > 0) {
    const title = brief.proposal.type === 'review' ? 'Review' : 'Warm-up (about 5 minutes)'

    lines.push('', `## ${title}: ${brief.warmup.length} ${brief.warmup.length === 1 ? 'card' : 'cards'}, ${brief.dueCount} due in total`, '', ...numbered(WARMUP_STEPS), '')

    brief.warmup.forEach((card, index) => {
      lines.push(
        `${index + 1}. [${card.reason}${card.kind === 'interview' ? ', interview' : ''}] ${card.question}`,
        `   Card: ${card.id}`,
        `   Reference: ${card.answer === '' ? '(the note gives none: grade from the note itself)' : indented(card.answer, '   ')}`,
      )
    })
  } else {
    lines.push('', '## Warm-up', '', 'No card is due and no new card is left for today. Go to the main part.')
  }

  if (brief.proposal.type !== 'review') {
    const time = MAIN_TIME[brief.proposal.type]

    lines.push('', `## Main part${time === undefined ? '' : ` (${time})`}`, '', ...numbered(brief.steps))
  }

  if (brief.proposal.type !== 'none') {
    lines.push('', '## Wrap-up (about 3 minutes)', '', ...numbered(WRAP_UP_STEPS))
  }

  if (brief.weakSpots.length > 0) {
    lines.push('', '## Open weak spots', '', ...brief.weakSpots.map((spot) => `- ${spot.id} [${spot.topic} · ${spot.concept}] ${spot.statement} (card: ${spot.card})`))
  }

  if (brief.questions.length > 0) {
    lines.push('', '## Open questions', '', ...brief.questions.map((question) => `- ${question.id} [${question.topic}] ${question.text}`))
  }

  lines.push(
    '',
    '## Rules',
    '',
    'One question at a time. Wait for the attempt. Keep a turn under about 120 words. Never write the learner\'s parts. Grade strictly. Stop at the time box. Full rules: AGENTS.md and docs/tutor/protocol.md.',
    '',
  )

  return lines.join('\n')
}
