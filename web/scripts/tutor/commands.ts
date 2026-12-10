import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { scheduleFrom } from '../../src/domain/review-schedule.ts'
import { dayKeyOf, localDayKey } from '../../src/lib/calendar.ts'
import { closedLessonProblems } from './check.ts'
import {
  defaultNotePath,
  findLesson,
  findModule,
  lessonRef,
  loadCourse,
  saveCourse,
  validateCourse,
  type Course,
  type Lesson,
  type Module,
} from './course.ts'
import {
  appendEvent,
  checkInPasses,
  interviewPasses,
  timestamp,
  validateEvent,
  type Agent,
  type CheckInResult,
  type ExamPart,
  type ExamScore,
  type Outcome,
  type PlacementResult,
  type SessionType,
  type TutorEvent,
  type WeakOrigin,
} from './events.ts'
import { commitAll, currentBranch, lessonBranch, push, refreshDerived, type Run } from './git.ts'
import { sync } from './render.ts'
import { repoRoot } from './root.ts'
import { openLesson, questions, reviewsFrom, sessions, weakSpots, type LessonStatus, type SessionRecord } from './state.ts'
import { loadWorld, topicTitle, type World } from './world.ts'

/** What every recording command needs: where the repository is, what time it is, and how to reach git. */
export interface Context {
  root: string
  now: Date
  run: Run
  /** False turns every git and gh call off: the command only writes files. */
  git: boolean
  /** The agent to record as when no session is open and no `--by` was given. */
  agent?: Agent
  /** Waits between polls for CI checks. Tests pass a no-op. */
  sleep?: (milliseconds: number) => void
}

/** The command understood the request and refuses it: an invalid transition, an unknown card. */
export class CommandError extends Error {}

const TUTORS: readonly Agent[] = ['claude', 'codex', 'hermes']
const TEMPLATE_PATH = 'notes/_template/lesson.md'

function record(ctx: Context, event: TutorEvent): void {
  try {
    appendEvent(ctx.root, event)
  } catch (error) {
    throw new CommandError(error instanceof Error ? error.message : String(error))
  }
}

/** A title as it reads mid-sentence: "Skip index types" loses its capital, "MergeTree parts" and "TTL moves" keep theirs. */
function sentenceStart(title: string): string {
  return /^[A-Z][a-z]*(\s|$)/.test(title) ? title.charAt(0).toLowerCase() + title.slice(1) : title
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** The session that was started and not ended, if any. */
export function openSession(events: readonly TutorEvent[]): SessionRecord | undefined {
  return sessions(events).findLast((session) => !session.closed)
}

/** Who a record is by: the explicit agent, else the open session's, else the default one. */
function agentOf(ctx: Context, world: World, by?: Agent): Agent {
  const agent = by ?? openSession(world.events)?.by ?? ctx.agent

  if (agent === undefined) {
    throw new CommandError('No session is open, so it is not known who records this. Start one with ./tutor session start, or pass --by <agent>.')
  }

  return agent
}

function courseOf(world: World, topic: string): Course {
  const course = world.courses.find((candidate) => candidate.topic === topic)

  if (course === undefined) {
    const known = world.courses.map((candidate) => candidate.topic).join(', ') || 'none'
    throw new CommandError(`Topic "${topic}" has no valid course. Topics with a course: ${known}.`)
  }

  return course
}

function lessonOf(course: Course, ref: string): { module: Module; lesson: Lesson } {
  const found = findLesson(course, ref)

  if (found === undefined) {
    const refs = course.modules.flatMap((module) => module.lessons.map((lesson) => lessonRef(module.id, lesson.id)))
    throw new CommandError(`"${ref}" is not a lesson of ${course.topic}. Lessons: ${refs.join(', ') || 'none yet'}.`)
  }

  return found
}

function moduleOf(course: Course, moduleId: string): Module {
  const module = findModule(course, moduleId)

  if (module === undefined) {
    throw new CommandError(`"${moduleId}" is not a module of ${course.topic}. Modules: ${course.modules.map((item) => item.id).join(', ') || 'none yet'}.`)
  }

  return module
}

/** The open lesson with its course entry, or a refusal that says none is open. */
function requireOpenLesson(world: World): { topic: string; ref: string; status: LessonStatus; course: Course; lesson: Lesson } {
  const open = openLesson(world.courses, world.events)

  if (open === undefined) {
    throw new CommandError('No lesson is open. Open one with ./tutor lesson open <topic> <module>/<lesson>.')
  }

  const course = courseOf(world, open.topic)

  return { ...open, course, lesson: lessonOf(course, open.ref).lesson }
}

function git(ctx: Context, args: readonly string[]): { code: number; stdout: string; stderr: string } {
  return ctx.run('git', args, ctx.root)
}

function mustGit(ctx: Context, args: readonly string[]): void {
  const result = git(ctx, args)

  if (result.code !== 0) {
    throw new CommandError(`git ${args.join(' ')} failed:\n${(result.stderr || result.stdout).trim()}`)
  }
}

/**
 * Goes back to the branch an abandoned lesson left behind, with its unfinished note and lab, and
 * merges `main` into it. Where both sides changed the same lines `main` wins: it holds the later
 * record and the later generated pages. Changes that are not committed yet (this session's start)
 * travel in a stash. On failure the tree is back on `main` as it was.
 */
function resumeBranch(ctx: Context, branch: string): void {
  const dirty = git(ctx, ['status', '--porcelain', '--untracked-files=no']).stdout.trim() !== ''

  if (dirty) {
    mustGit(ctx, ['stash', 'push', '-m', `tutor: before resuming ${branch}`])
  }

  const back = (): void => {
    git(ctx, ['switch', 'main'])

    if (dirty) {
      git(ctx, ['stash', 'pop'])
    }
  }

  const switched = git(ctx, ['switch', branch])

  if (switched.code !== 0) {
    back()
    throw new CommandError(`git switch ${branch} failed:\n${(switched.stderr || switched.stdout).trim()}`)
  }

  const merged = git(ctx, ['merge', '--no-edit', '-X', 'theirs', 'main'])

  if (merged.code !== 0) {
    git(ctx, ['merge', '--abort'])
    back()
    throw new CommandError(
      `${branch} is left from an earlier attempt and main does not merge into it:\n${(merged.stderr || merged.stdout).trim()}\n` +
        `Merge main into ${branch} by hand, stay on that branch, and open the lesson again.`,
    )
  }

  if (dirty && git(ctx, ['stash', 'pop']).code !== 0) {
    throw new CommandError(
      `The tree is on ${branch}, but the changes made before the switch did not apply. They are in git stash: ` +
        'resolve them with git stash pop, then open the lesson again.',
    )
  }
}

/** Regenerates the pages and, with git on, commits the learning content and pushes it. */
function commitAndPush(ctx: Context, message: string): string[] {
  sync(ctx.root)

  if (!ctx.git) {
    return []
  }

  refreshDerived(ctx.root, ctx.run)

  let committed: boolean

  try {
    committed = commitAll(ctx.root, message, ctx.run)
  } catch (error) {
    throw new CommandError(error instanceof Error ? error.message : String(error))
  }

  if (!committed) {
    return ['Nothing new to commit.']
  }

  return [`Committed: ${message}`, push(ctx.root, ctx.run) ? 'Pushed.' : 'Push failed: the commit is local. Run git push when the remote is reachable.']
}

// ---------------------------------------------------------------- sessions and reviews

export function sessionStart(
  ctx: Context,
  args: { by: Agent; type: SessionType; topic?: string; lesson?: string; module?: string },
): string {
  if (!TUTORS.includes(args.by)) {
    throw new CommandError(`--by must be the agent that teaches: ${TUTORS.join(', ')}.`)
  }

  const world = loadWorld(ctx.root)
  const lines: string[] = []

  if (args.topic !== undefined) {
    const known = new Set([...world.index.snapshot.topics.map((topic) => topic.slug), ...world.courses.map((course) => course.topic)])

    if (!known.has(args.topic)) {
      throw new CommandError(`Unknown topic "${args.topic}". Topics: ${[...known].sort().join(', ')}.`)
    }

    if (args.lesson !== undefined) {
      lessonOf(courseOf(world, args.topic), args.lesson)
    }

    if (args.module !== undefined) {
      moduleOf(courseOf(world, args.topic), args.module)
    }
  } else if (args.lesson !== undefined || args.module !== undefined) {
    throw new CommandError('--lesson and --module need --topic.')
  }

  const dangling = openSession(world.events)

  if (dangling !== undefined) {
    record(ctx, { v: 1, at: timestamp(ctx.now), by: dangling.by, kind: 'session-end', id: dangling.id, summary: '(not closed)', handoff: '' })
    lines.push(`The ${dangling.by} session started ${dangling.startedAt} was never ended: closed it as "(not closed)".`)
  }

  const at = timestamp(ctx.now)
  const taken = new Set(sessions(world.events).map((session) => session.id))
  let id = at

  for (let suffix = 2; taken.has(id); suffix += 1) {
    id = `${at}-${suffix}`
  }

  record(ctx, {
    v: 1,
    at,
    by: args.by,
    kind: 'session-start',
    id,
    type: args.type,
    ...(args.topic !== undefined ? { topic: args.topic } : {}),
    ...(args.lesson !== undefined ? { lesson: args.lesson } : {}),
    ...(args.module !== undefined ? { module: args.module } : {}),
  })

  return [...lines, `Session started: ${args.type}${args.topic !== undefined ? `, ${args.topic}` : ''}. End it with ./tutor session end.`].join('\n')
}

export function sessionEnd(ctx: Context, args: { summary: string; handoff: string }): string {
  const world = loadWorld(ctx.root)
  const session = openSession(world.events)

  if (session === undefined) {
    throw new CommandError('No session is open. Start one with ./tutor session start.')
  }

  if (args.summary.trim() === '') {
    throw new CommandError('--summary must say what was covered and how it went.')
  }

  record(ctx, { v: 1, at: timestamp(ctx.now), by: session.by, kind: 'session-end', id: session.id, summary: args.summary, handoff: args.handoff })

  const course = session.topic === undefined ? undefined : world.courses.find((candidate) => candidate.topic === session.topic)
  const subject =
    course === undefined
      ? undefined
      : session.lesson !== undefined
        ? findLesson(course, session.lesson)?.lesson.title
        : session.module !== undefined
          ? findModule(course, session.module)?.title
          : undefined
  const message = `docs(${session.topic ?? 'progress'}): ${session.type} session${subject !== undefined ? `, ${subject}` : ''}`
  const lines = [`Session ended after ${plural(Math.max(0, Math.round((ctx.now.getTime() - Date.parse(session.startedAt)) / 60_000)), 'minute')}.`]

  lines.push(...commitAndPush(ctx, message))

  // A closed lesson that did not land when it was closed gets another try now that the session is recorded.
  if (ctx.git && (currentBranch(ctx.root, ctx.run) ?? '').startsWith('lesson/') && openLesson(world.courses, loadWorld(ctx.root).events) === undefined) {
    lines.push(lessonLand(ctx).message)
  }

  return lines.join('\n')
}

/** Card ids that look most like `card`: the same note first, then the longest shared start. */
function closestCards(world: World, card: string): string[] {
  const shared = (candidate: string) => {
    let length = 0

    while (length < candidate.length && length < card.length && candidate[length] === card[length]) {
      length += 1
    }

    return length
  }

  return world.index.cards
    .map((candidate) => candidate.id)
    .sort((left, right) => shared(right) - shared(left))
    .slice(0, 3)
}

function requireCard(world: World, card: string): void {
  if (!world.index.cards.some((candidate) => candidate.id === card)) {
    throw new CommandError(`No note has the card "${card}". Closest:\n${closestCards(world, card).map((id) => `- ${id}`).join('\n')}`)
  }
}

export function recordReview(ctx: Context, args: { card: string; outcome: Outcome; by?: Agent }): string {
  const world = loadWorld(ctx.root)

  requireCard(world, args.card)

  const at = timestamp(ctx.now)

  record(ctx, { v: 1, at, by: agentOf(ctx, world, args.by), kind: 'review', card: args.card, outcome: args.outcome })

  const attempts = [...reviewsFrom(world.events), { cardId: args.card, reviewedAt: at, outcome: args.outcome }]
    .filter((review) => review.cardId === args.card)
    .map((review) => ({ endedAt: review.reviewedAt, outcome: review.outcome }))
  const schedule = scheduleFrom(attempts)

  return `Recorded ${args.outcome}.${schedule !== undefined ? ` Next review: ${schedule.dueDay} (${plural(schedule.intervalDays, 'day')}).` : ''}`
}

/** Voids one review, named by its card and timestamp. Used by the platform's Undo. */
export function undoReview(ctx: Context, args: { card: string; reviewAt: string; by?: Agent }): string {
  const world = loadWorld(ctx.root)
  const exists = reviewsFrom(world.events).some((review) => review.cardId === args.card && review.reviewedAt === args.reviewAt)

  if (!exists) {
    return 'Nothing to undo: no such review.'
  }

  record(ctx, { v: 1, at: timestamp(ctx.now), by: agentOf(ctx, world, args.by), kind: 'review-undo', card: args.card, reviewAt: args.reviewAt })

  return 'Review undone.'
}

/** The cards of one note with their ids, for an agent that has just written them. */
export function listCards(ctx: Context, args: { note: string }): string {
  const world = loadWorld(ctx.root)
  const wanted = args.note.replace(/^\.\//, '')
  const cards = world.index.cards.filter((card) => card.note.path === wanted || card.note.path === `notes/${wanted}`)

  if (cards.length === 0) {
    throw new CommandError(`No cards found in "${args.note}". Give the note's path from the repository root, such as notes/go/slices.md.`)
  }

  return cards.map((card) => `${card.id}\n  [${card.kind}] ${card.question}${card.answer === '' ? '\n  (no reference answer yet)' : ''}`).join('\n')
}

// ---------------------------------------------------------------- lessons

export function lessonOpen(ctx: Context, args: { topic: string; ref: string }): string {
  const world = loadWorld(ctx.root)
  const course = courseOf(world, args.topic)
  const { lesson } = lessonOf(course, args.ref)
  const status = world.states
    .get(course.topic)!
    .modules.flatMap((module) => module.lessons)
    .find((candidate) => candidate.ref === args.ref)!.status
  const open = openLesson(world.courses, world.events)

  if (open !== undefined) {
    throw new CommandError(
      open.topic === args.topic && open.ref === args.ref
        ? `Lesson ${args.ref} is already open.`
        : `Lesson ${open.ref} of ${open.topic} is already open: finish it, or run ./tutor lesson abandon. One lesson is open at a time.`,
    )
  }

  if (status === 'closed') {
    throw new CommandError(`Lesson ${args.ref} is already closed.`)
  }

  const by = agentOf(ctx, world)
  const branch = lessonBranch(args.topic, args.ref)
  const lines: string[] = []

  if (ctx.git) {
    const current = currentBranch(ctx.root, ctx.run)

    if (current !== null && current.startsWith('lesson/') && current !== branch) {
      throw new CommandError(`The tree is on ${current}, a lesson that has not landed. Run ./tutor lesson land first.`)
    }

    if (current === branch) {
      // Already there: the lesson was abandoned and its branch brought up to date by hand.
      lines.push(`Branch: ${branch}`)
    } else {
      mustGit(ctx, ['switch', 'main'])

      if (git(ctx, ['pull', '--ff-only']).code !== 0) {
        lines.push('Warning: git pull --ff-only failed; the branch starts from the local main.')
      }

      const exists = (ref: string): boolean => git(ctx, ['rev-parse', '--verify', '--quiet', ref]).code === 0

      if (exists(`refs/heads/${branch}`) || exists(`refs/remotes/origin/${branch}`)) {
        resumeBranch(ctx, branch)
        lines.push(`Branch: ${branch} (resumed, with main merged in)`)
      } else {
        mustGit(ctx, ['switch', '-c', branch])
        lines.push(`Branch: ${branch}`)
      }
    }
  }

  const relative = `notes/${args.topic}/${lesson.note}`
  const file = path.join(ctx.root, relative)

  if (!existsSync(file)) {
    const local = path.join(ctx.root, TEMPLATE_PATH)
    const template = readFileSync(existsSync(local) ? local : path.join(repoRoot({}), TEMPLATE_PATH), 'utf8')

    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, template.replace('DATE', dayKeyOf(ctx.now)).replace('LESSON_REF', args.ref).replace('TITLE', lesson.title))
    lines.push(`Note: ${relative} (from the template)`)
  } else {
    lines.push(`Note: ${relative}`)
  }

  record(ctx, { v: 1, at: timestamp(ctx.now), by, kind: 'lesson', topic: args.topic, lesson: args.ref, action: 'opened' })

  return [`Lesson opened: ${lesson.title}.`, ...lines].join('\n')
}

export function lessonPhase(ctx: Context, args: { phase: 'core' | 'depth' }): string {
  const world = loadWorld(ctx.root)
  const open = requireOpenLesson(world)
  const needed = args.phase === 'core' ? 'open' : 'core-done'

  if (open.status !== needed) {
    throw new CommandError(
      args.phase === 'core'
        ? `Lesson ${open.ref} is at "${open.status}": its core phase is already recorded.`
        : open.status === 'open'
          ? `Lesson ${open.ref} has no core phase yet: the depth session comes after ./tutor lesson phase core.`
          : `Lesson ${open.ref} is at "${open.status}": its depth phase is already recorded.`,
    )
  }

  record(ctx, {
    v: 1,
    at: timestamp(ctx.now),
    by: agentOf(ctx, world),
    kind: 'lesson',
    topic: open.topic,
    lesson: open.ref,
    action: args.phase === 'core' ? 'core-done' : 'depth-done',
  })

  return args.phase === 'core'
    ? `Core phase recorded for "${open.lesson.title}". The depth session is next.`
    : `Depth phase recorded for "${open.lesson.title}". The check-in is next.`
}

export function checkIn(ctx: Context, args: { results: CheckInResult[] }): string {
  const world = loadWorld(ctx.root)
  const open = requireOpenLesson(world)

  if (open.status !== 'depth-done') {
    throw new CommandError(`Lesson ${open.ref} is at "${open.status}": the check-in comes after the depth phase (./tutor lesson phase depth).`)
  }

  if (!isEventPayload('check-in', args.results)) {
    throw new CommandError('Each check-in result needs { "question": text, "grade": "correct" | "partial" | "wrong", "hint": true | false }.')
  }

  if (args.results.length < 4 || args.results.length > 6) {
    throw new CommandError('A check-in has four to six questions.')
  }

  const pass = checkInPasses(args.results)

  record(ctx, { v: 1, at: timestamp(ctx.now), by: agentOf(ctx, world), kind: 'check-in', topic: open.topic, lesson: open.ref, results: args.results, pass })

  const missed = args.results.filter((result) => result.grade !== 'correct' || result.hint)
  const clean = args.results.length - missed.length

  if (pass) {
    return `Check-in passed: ${clean} of ${args.results.length} clean. Finish the note, then ./tutor lesson close.`
  }

  return [
    `Check-in failed: ${clean} of ${args.results.length} clean. A pass is no wrong answer and at most one partial.`,
    'Re-teach the missed part, write a card for each missed question, and open a weak spot for it (./tutor weak open):',
    ...missed.map((result) => `- ${result.question} (${result.hint && result.grade === 'correct' ? 'hinted' : result.grade})`),
  ].join('\n')
}

export function lessonClose(ctx: Context): string {
  const world = loadWorld(ctx.root)
  const open = requireOpenLesson(world)
  const state = world.states
    .get(open.topic)!
    .modules.flatMap((module) => module.lessons)
    .find((lesson) => lesson.ref === open.ref)!

  if (open.status !== 'depth-done' || state.checkIn?.pass !== true) {
    throw new CommandError(
      open.status !== 'depth-done'
        ? `Lesson ${open.ref} is at "${open.status}": it closes after the core phase, the depth phase and a passed check-in.`
        : `Lesson ${open.ref} has no passed check-in${state.checkIn === undefined ? '' : ' (the last one failed)'}: a lesson closes only through the gate.`,
    )
  }

  const missing = closedLessonProblems(ctx.root, open.topic, open.lesson, false)

  if (missing.length > 0) {
    throw new CommandError(`The note notes/${open.topic}/${open.lesson.note} is not complete:\n${missing.map((item) => `- ${item}`).join('\n')}`)
  }

  record(ctx, { v: 1, at: timestamp(ctx.now), by: agentOf(ctx, world), kind: 'lesson', topic: open.topic, lesson: open.ref, action: 'closed' })

  const title = `docs(${open.topic}): add ${sentenceStart(open.lesson.title)} lesson`
  const lines = [`Lesson closed: ${open.lesson.title}.`, ...commitAndPush(ctx, title)]

  if (!ctx.git) {
    return lines.join('\n')
  }

  // The pull request's title becomes the squash commit on main.
  const created = ctx.run('gh', ['pr', 'create', '--base', 'main', '--title', title, '--body', `Lesson ${open.ref}: ${open.lesson.idea}`], ctx.root)

  lines.push(
    created.code === 0
      ? `Pull request: ${created.stdout.trim() || 'opened'}`
      : `No new pull request (${(created.stderr || created.stdout).trim().split('\n')[0] || 'gh failed'}).`,
    lessonLand(ctx).message,
  )

  return lines.join('\n')
}

const CHECK_POLLS = 6
const CHECK_POLL_MS = 10_000

/** Merges the lesson's pull request once its checks pass, then returns to an up-to-date `main`. */
export function lessonLand(ctx: Context): { landed: boolean; message: string } {
  if (!ctx.git) {
    return { landed: false, message: 'Git is off (TUTOR_NO_GIT): nothing to land.' }
  }

  const branch = currentBranch(ctx.root, ctx.run)

  if (branch === null || !branch.startsWith('lesson/')) {
    return { landed: false, message: `Not on a lesson branch (on ${branch ?? 'no branch'}): nothing to land.` }
  }

  const retry = `The tree stays on ${branch}. Fix what failed there, then run ./tutor lesson land.`

  if (!push(ctx.root, ctx.run)) {
    return { landed: false, message: `Could not push ${branch}. ${retry}` }
  }

  let checks = ctx.run('gh', ['pr', 'checks', '--watch', '--fail-fast'], ctx.root)

  // Right after a push GitHub may not have registered any check yet.
  for (let poll = 1; poll < CHECK_POLLS && checks.code !== 0 && /no checks reported/i.test(checks.stderr); poll += 1) {
    ;(ctx.sleep ?? sleep)(CHECK_POLL_MS)
    checks = ctx.run('gh', ['pr', 'checks', '--watch', '--fail-fast'], ctx.root)
  }

  if (checks.code !== 0) {
    return { landed: false, message: `The pull request's checks did not pass:\n${(checks.stderr || checks.stdout).trim()}\n${retry}` }
  }

  const merged = ctx.run('gh', ['pr', 'merge', '--squash', '--delete-branch'], ctx.root)

  if (merged.code !== 0) {
    return { landed: false, message: `gh pr merge failed:\n${(merged.stderr || merged.stdout).trim()}\n${retry}` }
  }

  git(ctx, ['switch', 'main'])

  const pulled = git(ctx, ['pull', '--ff-only']).code === 0

  return { landed: true, message: `Lesson landed: ${branch} is merged into main.${pulled ? '' : ' Warning: git pull --ff-only failed; pull main by hand.'}` }
}

function sleep(milliseconds: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds)
}

export function lessonAbandon(ctx: Context): string {
  const world = loadWorld(ctx.root)
  const open = requireOpenLesson(world)

  record(ctx, { v: 1, at: timestamp(ctx.now), by: agentOf(ctx, world), kind: 'lesson', topic: open.topic, lesson: open.ref, action: 'abandoned' })

  const lines = [`Lesson abandoned: ${open.lesson.title} is planned again.`]

  if (!ctx.git) {
    sync(ctx.root)
    return lines.join('\n')
  }

  const branch = currentBranch(ctx.root, ctx.run)

  commitAndPush(ctx, `chore(${open.topic}): abandon lesson ${open.ref}`)

  if (branch !== null && branch.startsWith('lesson/')) {
    // The record of what happened belongs on main; the unfinished note and lab stay on the branch.
    mustGit(ctx, ['switch', 'main'])
    mustGit(ctx, ['checkout', branch, '--', 'notes/progress.jsonl'])
    lines.push(...commitAndPush(ctx, `chore(progress): abandon lesson ${open.ref}`), `The note and lab stay on ${branch}.`)
  }

  return lines.join('\n')
}

// ---------------------------------------------------------------- weak spots, questions, exams, placement

function nextId(prefix: string, taken: readonly string[], now: Date): string {
  const stem = `${prefix}-${dayKeyOf(now).replaceAll('-', '')}-`
  const used = taken.filter((id) => id.startsWith(stem)).map((id) => Number(id.slice(stem.length)) || 0)

  return `${stem}${Math.max(0, ...used) + 1}`
}

export function weakOpen(
  ctx: Context,
  args: { topic: string; concept: string; card: string; origin: WeakOrigin; statement: string; by?: Agent },
): string {
  const world = loadWorld(ctx.root)
  const topic = world.index.snapshot.topics.find((candidate) => candidate.slug === args.topic)

  if (topic === undefined) {
    throw new CommandError(`Unknown topic "${args.topic}".`)
  }

  if (!topic.concepts.includes(args.concept)) {
    throw new CommandError(`"${args.concept}" is not a concept of ${args.topic}. Concepts: ${topic.concepts.join(', ') || 'none'}.`)
  }

  requireCard(world, args.card)

  const by = agentOf(ctx, world, args.by)
  const at = timestamp(ctx.now)
  const id = nextId(
    'ws',
    weakSpots(world.events).map((spot) => spot.id),
    ctx.now,
  )

  record(ctx, { v: 1, at, by, kind: 'weak-spot', action: 'opened', id, topic: args.topic, concept: args.concept, statement: args.statement, origin: args.origin, card: args.card })

  // A weak spot's card comes back tomorrow, unless a shaky answer today already scheduled that.
  const today = dayKeyOf(ctx.now)
  const last = reviewsFrom(world.events).findLast((review) => review.cardId === args.card)

  if (!(last?.outcome === 'needs-review' && localDayKey(last.reviewedAt) === today)) {
    record(ctx, { v: 1, at, by, kind: 'review', card: args.card, outcome: 'needs-review' })
  }

  return `Weak spot ${id} opened. Its card is due tomorrow and it resolves after two clean reviews on different days.`
}

export function weakResolve(ctx: Context, args: { id: string; reason?: string; by?: Agent }): string {
  const world = loadWorld(ctx.root)
  const spot = weakSpots(world.events).find((candidate) => candidate.id === args.id)

  if (spot === undefined || spot.resolvedDay !== undefined) {
    throw new CommandError(spot === undefined ? `No weak spot "${args.id}".` : `Weak spot ${args.id} was already resolved on ${spot.resolvedDay}.`)
  }

  record(ctx, {
    v: 1,
    at: timestamp(ctx.now),
    by: agentOf(ctx, world, args.by),
    kind: 'weak-spot',
    action: 'resolved',
    id: args.id,
    ...(args.reason !== undefined ? { reason: args.reason } : {}),
  })

  return `Weak spot ${args.id} resolved.`
}

export function questionOpen(ctx: Context, args: { topic: string; text: string; by?: Agent }): string {
  const world = loadWorld(ctx.root)

  if (!world.index.snapshot.topics.some((topic) => topic.slug === args.topic)) {
    throw new CommandError(`Unknown topic "${args.topic}".`)
  }

  const id = nextId(
    'q',
    questions(world.events).map((question) => question.id),
    ctx.now,
  )

  record(ctx, { v: 1, at: timestamp(ctx.now), by: agentOf(ctx, world, args.by), kind: 'question', action: 'opened', id, topic: args.topic, text: args.text })

  return `Question ${id} recorded.`
}

export function questionAnswer(ctx: Context, args: { id: string; answer?: string; by?: Agent }): string {
  const world = loadWorld(ctx.root)
  const question = questions(world.events).find((candidate) => candidate.id === args.id)

  if (question === undefined || question.answeredDay !== undefined) {
    throw new CommandError(question === undefined ? `No question "${args.id}".` : `Question ${args.id} was already answered on ${question.answeredDay}.`)
  }

  record(ctx, {
    v: 1,
    at: timestamp(ctx.now),
    by: agentOf(ctx, world, args.by),
    kind: 'question',
    action: 'answered',
    id: args.id,
    ...(args.answer !== undefined ? { answer: args.answer } : {}),
  })

  return `Question ${args.id} answered.`
}

export function recordExam(
  ctx: Context,
  args: { topic: string; module: string; part: ExamPart; pass?: boolean; scores?: ExamScore[]; notes?: string; by?: Agent },
): string {
  const world = loadWorld(ctx.root)
  const course = courseOf(world, args.topic)
  const module = moduleOf(course, args.module)
  const state = world.states.get(course.topic)!.modules.find((candidate) => candidate.id === module.id)!

  if (state.status !== 'awaiting-exam') {
    throw new CommandError(
      state.status === 'complete' || state.status === 'placed-out'
        ? `Module "${module.title}" is already ${state.status === 'complete' ? 'complete' : 'placed out'}.`
        : `Module "${module.title}" is not ready for its exam: every lesson must be closed first.`,
    )
  }

  if (args.part === 'lab' ? state.examLab : state.examInterview) {
    throw new CommandError(`The ${args.part} part of "${module.title}" is already passed.`)
  }

  let pass: boolean

  if (args.part === 'lab') {
    if (args.pass === undefined) {
      throw new CommandError('The lab part needs --pass or --fail.')
    }

    pass = args.pass
  } else {
    if (args.scores === undefined || !isEventPayload('exam', args.scores)) {
      throw new CommandError('Each interview score needs { "question": text, "correctness", "depth", "tradeoffs", "production": 1 to 4 }.')
    }

    if (args.scores.length < 5 || args.scores.length > 6) {
      throw new CommandError('The mock interview has five or six scored questions.')
    }

    pass = interviewPasses(args.scores)
  }

  record(ctx, {
    v: 1,
    at: timestamp(ctx.now),
    by: agentOf(ctx, world, args.by),
    kind: 'exam',
    topic: args.topic,
    module: args.module,
    part: args.part,
    pass,
    ...(args.part === 'interview' && args.scores !== undefined ? { scores: args.scores } : {}),
    ...(args.notes !== undefined ? { notes: args.notes } : {}),
  })

  const other = args.part === 'lab' ? state.examInterview : state.examLab

  if (!pass) {
    return `Exam ${args.part} of "${module.title}": failed. It is proposed again; open a weak spot for each weak answer.`
  }

  return other
    ? `Exam ${args.part} of "${module.title}": passed. The module is complete.`
    : `Exam ${args.part} of "${module.title}": passed. The ${args.part === 'lab' ? 'mock interview' : 'lab'} part is next.`
}

export function recordPlacement(
  ctx: Context,
  args: { topic: string; module?: string; results: PlacementResult[]; placedOut: string[]; by?: Agent },
): string {
  const world = loadWorld(ctx.root)
  const course = courseOf(world, args.topic)

  for (const moduleId of args.placedOut) {
    moduleOf(course, moduleId)
  }

  if (!isEventPayload('placement', args.results)) {
    throw new CommandError('Each placement result needs { "question": text, "grade": "correct" | "partial" | "wrong" }.')
  }

  if (args.module !== undefined) {
    moduleOf(course, args.module)

    if (args.placedOut.some((moduleId) => moduleId !== args.module)) {
      throw new CommandError(`A module entry session can place out only its own module, "${args.module}".`)
    }

    if (args.placedOut.length > 0 && (args.results.length < 3 || args.results.some((result) => result.grade !== 'correct'))) {
      throw new CommandError('A module is placed out only when at least three entry questions are all correct. Record the results without --placed-out and plan its lessons.')
    }
  }

  record(ctx, {
    v: 1,
    at: timestamp(ctx.now),
    by: agentOf(ctx, world, args.by),
    kind: 'placement',
    topic: args.topic,
    ...(args.module !== undefined ? { module: args.module } : {}),
    results: args.results,
    placedOut: args.placedOut,
  })

  return args.placedOut.length > 0
    ? `Placement recorded. Placed out: ${args.placedOut.join(', ')}.`
    : `Placement recorded.${args.module !== undefined ? ` Plan the lessons of "${args.module}" next: ./tutor course add-lessons.` : ''}`
}

// ---------------------------------------------------------------- course outline

function saveValidated(ctx: Context, topic: string, course: unknown): Course {
  const problems = validateCourse(course, topic)

  if (problems.length > 0) {
    throw new CommandError(`The course outline is invalid:\n${problems.map((problem) => `- ${problem}`).join('\n')}`)
  }

  saveCourse(ctx.root, course as Course)
  sync(ctx.root)

  return course as Course
}

function existingCourse(ctx: Context, topic: string): Course {
  if (!existsSync(path.join(ctx.root, 'notes', topic, 'README.md'))) {
    throw new CommandError(`There is no topic notes/${topic}. Create it with: make topic NAME=${topic}`)
  }

  let course: Course | null

  try {
    course = loadCourse(ctx.root, topic)
  } catch (error) {
    throw new CommandError(error instanceof Error ? error.message : String(error))
  }

  return course ?? { v: 1, topic, goal: '', modules: [] }
}

export function courseInit(ctx: Context, args: { topic: string; course: unknown }): string {
  const current = existingCourse(ctx, args.topic)

  if (current.modules.length > 0) {
    throw new CommandError(`notes/${args.topic} already has a course with ${plural(current.modules.length, 'module')}. Add to it with ./tutor course add-modules.`)
  }

  const course = saveValidated(ctx, args.topic, args.course)

  return `Course written: ${plural(course.modules.length, 'module')} for ${topicTitle(loadWorld(ctx.root), args.topic)}.`
}

export function courseAddModules(ctx: Context, args: { topic: string; modules: unknown }): string {
  const course = existingCourse(ctx, args.topic)

  if (!Array.isArray(args.modules) || args.modules.length === 0) {
    throw new CommandError('Give a list with at least one module.')
  }

  saveValidated(ctx, args.topic, { ...course, modules: [...course.modules, ...(args.modules as Module[])] })

  return `Added ${plural(args.modules.length, 'module')} to ${args.topic}.`
}

export function courseAddLessons(ctx: Context, args: { topic: string; module: string; lessons: unknown }): string {
  const course = existingCourse(ctx, args.topic)
  const module = moduleOf(course, args.module)

  if (!Array.isArray(args.lessons) || args.lessons.length === 0) {
    throw new CommandError('Give a list with at least one lesson.')
  }

  if (module.lessons.length === 0 && (args.lessons.length < 3 || args.lessons.length > 6)) {
    throw new CommandError('A module starts with three to six lessons of one idea each.')
  }

  const lessons = (args.lessons as Partial<Lesson>[]).map((lesson) => ({
    ...lesson,
    note: lesson.note ?? (typeof lesson.id === 'string' ? defaultNotePath(module.id, lesson.id) : ''),
  })) as Lesson[]

  module.lessons.push(...lessons)
  saveValidated(ctx, args.topic, course)

  return `Added ${plural(lessons.length, 'lesson')} to "${module.title}".`
}

/** True when `value` would be accepted as the results of a check-in, an interview or a placement. */
export function isEventPayload(kind: 'check-in' | 'exam' | 'placement', value: unknown): boolean {
  const base = { v: 1, at: '2026-01-01T00:00:00+00:00', by: 'claude', topic: 'x' }
  const event =
    kind === 'check-in'
      ? { ...base, kind, lesson: 'm/l', results: value, pass: true }
      : kind === 'exam'
        ? { ...base, kind, module: 'm', part: 'interview', pass: true, scores: value }
        : { ...base, kind, results: value, placedOut: [] }

  return validateEvent(event) === null
}
