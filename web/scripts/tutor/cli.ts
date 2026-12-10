import { existsSync, readFileSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, type ParseArgsConfig } from 'node:util'

import { buildBrief, renderBrief } from './brief.ts'
import { checkRepository, formatProblems } from './check.ts'
import {
  checkIn,
  CommandError,
  courseAddLessons,
  courseAddModules,
  courseInit,
  lessonAbandon,
  lessonClose,
  lessonLand,
  lessonOpen,
  lessonPhase,
  listCards,
  questionAnswer,
  questionOpen,
  recordExam,
  recordPlacement,
  recordReview,
  sessionEnd,
  sessionStart,
  weakOpen,
  weakResolve,
  type Context,
} from './commands.ts'
import { AGENTS, EXAM_PARTS, OUTCOMES, SESSION_TYPES, WEAK_ORIGINS, type Agent } from './events.ts'
import { realRun } from './git.ts'
import { ALWAYS_STAGED, sync } from './render.ts'
import { repoRoot } from './root.ts'

export interface Io {
  out(text: string): void
  err(text: string): void
}

type Options = NonNullable<ParseArgsConfig['options']>
type Values = Record<string, string | boolean | undefined>

interface CommandContext {
  root: string
  now: Date
  env: NodeJS.ProcessEnv
  values: Values
  positionals: string[]
}

interface Command {
  /** One line: the arguments after the command name, then what it does. */
  usage: string
  summary: string
  options?: Options
  /** Returns the text to print. Throwing a `UsageError` prints the usage and exits 2. */
  run(context: CommandContext): string | Promise<string>
}

/** The command was called with missing or wrong arguments. */
export class UsageError extends Error {}

export { CommandError }

function required(values: Values, key: string): string {
  const value = values[key]

  if (typeof value !== 'string' || value.trim() === '') {
    throw new UsageError(`--${key} is required.`)
  }

  return value
}

function optional(values: Values, key: string): string | undefined {
  const value = values[key]

  return typeof value === 'string' ? value : undefined
}

function choice<T extends string>(value: string | undefined, name: string, allowed: readonly T[]): T {
  if (value === undefined || !(allowed as readonly string[]).includes(value)) {
    throw new UsageError(`${name} must be one of: ${allowed.join(', ')}.`)
  }

  return value as T
}

function positional(context: CommandContext, index: number, name: string): string {
  const value = context.positionals[index]

  if (value === undefined) {
    throw new UsageError(`Missing <${name}>.`)
  }

  return value
}

/** The JSON a command takes, inline with --json or from a file with --file. */
function payload(values: Values): unknown {
  const inline = optional(values, 'json')
  const file = optional(values, 'file')

  if ((inline === undefined) === (file === undefined)) {
    throw new UsageError('Give the data with exactly one of --json <text> or --file <path>.')
  }

  try {
    return JSON.parse(inline ?? readFileSync(file!, 'utf8'))
  } catch (error) {
    throw new UsageError(`Could not read the JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function agentFrom(value: string | undefined): Agent | undefined {
  return value !== undefined && (AGENTS as readonly string[]).includes(value) ? (value as Agent) : undefined
}

function recording({ root, now, env, values }: CommandContext): Context {
  const agent = agentFrom(optional(values, 'by')) ?? agentFrom(env.TUTOR_AGENT)

  if (optional(values, 'by') !== undefined && agentFrom(optional(values, 'by')) === undefined) {
    throw new UsageError(`--by must be one of: ${AGENTS.join(', ')}.`)
  }

  return { root, now, run: realRun, git: env.TUTOR_NO_GIT !== '1', ...(agent !== undefined ? { agent } : {}) }
}

const DATA: Options = { json: { type: 'string' }, file: { type: 'string' } }
const BY: Options = { by: { type: 'string' } }

export const COMMANDS: Record<string, Command> = {
  brief: {
    usage: '[--topic <slug>] [--json]',
    summary: "Today's proposal, warm-up cards and steps. Run this first in every session.",
    options: { topic: { type: 'string' }, json: { type: 'boolean' } },
    run({ root, now, values }) {
      const brief = buildBrief(root, now, typeof values.topic === 'string' ? { topic: values.topic } : {})

      return values.json === true ? `${JSON.stringify(brief, null, 2)}\n` : renderBrief(brief)
    },
  },
  'session start': {
    usage: '--by <agent> --type <type> [--topic <slug>] [--lesson <module>/<lesson>] [--module <id>]',
    summary: `Start a session. Types: ${SESSION_TYPES.join(', ')}.`,
    options: { ...BY, type: { type: 'string' }, topic: { type: 'string' }, lesson: { type: 'string' }, module: { type: 'string' } },
    run(context) {
      const ctx = recording(context)
      const { values } = context
      const topic = optional(values, 'topic')
      const lesson = optional(values, 'lesson')
      const module = optional(values, 'module')

      if (ctx.agent === undefined) {
        throw new UsageError('--by is required: claude, codex or hermes.')
      }

      return sessionStart(ctx, {
        by: ctx.agent,
        type: choice(optional(values, 'type'), '--type', SESSION_TYPES),
        ...(topic !== undefined ? { topic } : {}),
        ...(lesson !== undefined ? { lesson } : {}),
        ...(module !== undefined ? { module } : {}),
      })
    },
  },
  'session end': {
    usage: '--summary "<text>" [--handoff "<text>"]',
    summary: 'End the session: record it, regenerate the pages, commit and push.',
    options: { summary: { type: 'string' }, handoff: { type: 'string' } },
    run(context) {
      return sessionEnd(recording(context), { summary: required(context.values, 'summary'), handoff: optional(context.values, 'handoff') ?? '' })
    },
  },
  review: {
    usage: '"<card id>" <success|needs-review> [--by <agent>]',
    summary: 'Record one card answer.',
    options: BY,
    run(context) {
      return recordReview(recording(context), {
        card: positional(context, 0, 'card id'),
        outcome: choice(context.positionals[1], 'The outcome', OUTCOMES),
      })
    },
  },
  cards: {
    usage: '<note path>',
    summary: 'List the cards of one note with their ids.',
    run(context) {
      return listCards(recording(context), { note: positional(context, 0, 'note path') })
    },
  },
  'lesson open': {
    usage: '<topic> <module>/<lesson>',
    summary: 'Open a planned lesson: create its branch and its note.',
    options: BY,
    run(context) {
      return lessonOpen(recording(context), { topic: positional(context, 0, 'topic'), ref: positional(context, 1, 'module>/<lesson') })
    },
  },
  'lesson phase': {
    usage: '<core|depth>',
    summary: 'Record that the core or the depth phase of the open lesson is done.',
    options: BY,
    run(context) {
      return lessonPhase(recording(context), { phase: choice(context.positionals[0], 'The phase', ['core', 'depth'] as const) })
    },
  },
  checkin: {
    usage: "(--json '<results>' | --file <path>)",
    summary: 'Record the check-in of the open lesson. The tool computes pass or fail.',
    options: { ...DATA, ...BY },
    run(context) {
      return checkIn(recording(context), { results: payload(context.values) as never })
    },
  },
  'lesson close': {
    usage: '',
    summary: 'Close the open lesson after a passed check-in: commit, push, open the pull request.',
    options: BY,
    run(context) {
      return lessonClose(recording(context))
    },
  },
  'lesson land': {
    usage: '',
    summary: "Merge the closed lesson's pull request once CI passes and return to main.",
    run(context) {
      const result = lessonLand(recording(context))

      if (!result.landed) {
        throw new CommandError(result.message)
      }

      return result.message
    },
  },
  'lesson abandon': {
    usage: '',
    summary: 'Return the open lesson to planned. Its note and lab stay on the lesson branch.',
    options: BY,
    run(context) {
      return lessonAbandon(recording(context))
    },
  },
  'weak open': {
    usage: '--topic <slug> --concept "<concept>" --card "<card id>" --origin <origin> --statement "<one sentence>"',
    summary: `Open a weak spot tied to a card. Origins: ${WEAK_ORIGINS.join(', ')}.`,
    options: { ...BY, topic: { type: 'string' }, concept: { type: 'string' }, card: { type: 'string' }, origin: { type: 'string' }, statement: { type: 'string' } },
    run(context) {
      const { values } = context

      return weakOpen(recording(context), {
        topic: required(values, 'topic'),
        concept: required(values, 'concept'),
        card: required(values, 'card'),
        origin: choice(optional(values, 'origin'), '--origin', WEAK_ORIGINS),
        statement: required(values, 'statement'),
      })
    },
  },
  'weak resolve': {
    usage: '<id> [--reason "<text>"]',
    summary: 'Resolve a weak spot by hand.',
    options: { ...BY, reason: { type: 'string' } },
    run(context) {
      const reason = optional(context.values, 'reason')

      return weakResolve(recording(context), { id: positional(context, 0, 'id'), ...(reason !== undefined ? { reason } : {}) })
    },
  },
  'question open': {
    usage: '--topic <slug> --text "<question>"',
    summary: 'Park a question the session did not answer.',
    options: { ...BY, topic: { type: 'string' }, text: { type: 'string' } },
    run(context) {
      return questionOpen(recording(context), { topic: required(context.values, 'topic'), text: required(context.values, 'text') })
    },
  },
  'question answer': {
    usage: '<id> [--answer "<text>"]',
    summary: 'Mark an open question as answered.',
    options: { ...BY, answer: { type: 'string' } },
    run(context) {
      const answer = optional(context.values, 'answer')

      return questionAnswer(recording(context), { id: positional(context, 0, 'id'), ...(answer !== undefined ? { answer } : {}) })
    },
  },
  exam: {
    usage: "--topic <slug> --module <id> --part <lab|interview> (--pass | --fail | --json '<scores>' | --file <path>) [--notes \"<text>\"]",
    summary: 'Record one part of a module exam. The interview part takes scores and computes pass or fail.',
    options: { ...BY, ...DATA, topic: { type: 'string' }, module: { type: 'string' }, part: { type: 'string' }, pass: { type: 'boolean' }, fail: { type: 'boolean' }, notes: { type: 'string' } },
    run(context) {
      const { values } = context
      const part = choice(optional(values, 'part'), '--part', EXAM_PARTS)
      const notes = optional(values, 'notes')

      if (part === 'lab' && (values.pass === true) === (values.fail === true)) {
        throw new UsageError('The lab part needs exactly one of --pass or --fail.')
      }

      return recordExam(recording(context), {
        topic: required(values, 'topic'),
        module: required(values, 'module'),
        part,
        ...(part === 'lab' ? { pass: values.pass === true } : { scores: payload(values) as never }),
        ...(notes !== undefined ? { notes } : {}),
      })
    },
  },
  placement: {
    usage: "--topic <slug> [--module <id>] [--placed-out <id>,<id>] (--json '<results>' | --file <path>)",
    summary: 'Record a placement quiz, or a module entry quiz with --module.',
    options: { ...BY, ...DATA, topic: { type: 'string' }, module: { type: 'string' }, 'placed-out': { type: 'string' } },
    run(context) {
      const { values } = context
      const module = optional(values, 'module')

      return recordPlacement(recording(context), {
        topic: required(values, 'topic'),
        ...(module !== undefined ? { module } : {}),
        results: payload(values) as never,
        placedOut: (optional(values, 'placed-out') ?? '')
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item !== ''),
      })
    },
  },
  'course init': {
    usage: "<topic> (--file <course.json> | --json '<course>')",
    summary: 'Write the course outline of a topic that has none yet.',
    options: DATA,
    run(context) {
      return courseInit(recording(context), { topic: positional(context, 0, 'topic'), course: payload(context.values) })
    },
  },
  'course add-modules': {
    usage: "<topic> (--json '<modules>' | --file <path>)",
    summary: 'Append modules to a course outline.',
    options: DATA,
    run(context) {
      return courseAddModules(recording(context), { topic: positional(context, 0, 'topic'), modules: payload(context.values) })
    },
  },
  'course add-lessons': {
    usage: "<topic> <module> (--json '<lessons>' | --file <path>)",
    summary: 'Add the lessons a module entry session planned.',
    options: DATA,
    run(context) {
      return courseAddLessons(recording(context), {
        topic: positional(context, 0, 'topic'),
        module: positional(context, 1, 'module'),
        lessons: payload(context.values),
      })
    },
  },
  sync: {
    usage: '[--check] [--stage]',
    summary: 'Regenerate learning-path, learning-log, learner pages and README focus/next from the log.',
    options: { check: { type: 'boolean' }, stage: { type: 'boolean' } },
    run({ root, values }) {
      const { changed } = sync(root, { check: values.check === true })

      if (values.check === true) {
        if (changed.length > 0) {
          throw new CommandError(`Stale generated pages (run ./tutor sync):\n${changed.map((file) => `- ${file}`).join('\n')}`)
        }

        return 'Generated pages are up to date.'
      }

      if (values.stage === true) {
        // The pages are derived from the log, so the two are committed together.
        const files = [...changed, ...ALWAYS_STAGED.filter((file) => existsSync(path.join(root, file)))]

        if (files.length > 0) {
          realRun('git', ['add', '--', ...files], root)
        }
      }

      return changed.length === 0 ? 'Generated pages are up to date.' : `Updated:\n${changed.map((file) => `- ${file}`).join('\n')}`
    },
  },
  check: {
    usage: '',
    summary: 'Validate the log, courses, lesson notes, card answers and generated pages. CI runs this.',
    run({ root }) {
      const problems = checkRepository(root)
      const errors = problems.filter((problem) => problem.level === 'error').length
      const report = formatProblems(problems)

      if (errors > 0) {
        throw new CommandError(`${report}\n\n${errors} ${errors === 1 ? 'error' : 'errors'}.`)
      }

      return `${report === '' ? '' : `${report}\n\n`}Tutor check passed.`
    },
  },
}

export function usage(): string {
  const width = Math.max(...Object.keys(COMMANDS).map((name) => name.length))
  const rows = Object.entries(COMMANDS).map(([name, command]) => `  ${name.padEnd(width)}  ${command.summary}`)

  return `Usage: ./tutor <command> [options]\n\n${rows.join('\n')}\n\n./tutor <command> --help shows the options of one command.\n`
}

function commandUsage(name: string, command: Command): string {
  return `Usage: ./tutor ${name} ${command.usage}\n\n${command.summary}\n`
}

/** Runs one command and returns the process exit code: 0 done, 1 refused or failed, 2 bad usage. */
/** The current time, or the instant in `TUTOR_NOW` so tests and the browser suite run on a fixed day. */
function clock(env: NodeJS.ProcessEnv): Date {
  if (env.TUTOR_NOW === undefined || env.TUTOR_NOW === '') {
    return new Date()
  }

  const fixed = new Date(env.TUTOR_NOW)

  if (Number.isNaN(fixed.getTime())) {
    throw new UsageError(`TUTOR_NOW is not a date: ${env.TUTOR_NOW}`)
  }

  return fixed
}

export async function main(argv: readonly string[], io: Io, env: NodeJS.ProcessEnv = process.env): Promise<number> {
  const [first, second] = argv

  if (first === undefined || first === '--help' || first === '-h' || first === 'help') {
    ;(first === undefined ? io.err : io.out)(usage())
    return first === undefined ? 2 : 0
  }

  const two = second === undefined ? undefined : `${first} ${second}`
  const name = two !== undefined && COMMANDS[two] !== undefined ? two : first
  const command = COMMANDS[name]

  if (command === undefined) {
    io.err(`Unknown command: ${two !== undefined && !second!.startsWith('-') ? two : first}\n\n${usage()}`)
    return 2
  }

  const rest = argv.slice(name === two ? 2 : 1)

  if (rest.includes('--help') || rest.includes('-h')) {
    io.out(commandUsage(name, command))
    return 0
  }

  try {
    const parsed = parseArgs({ args: [...rest], options: command.options ?? {}, allowPositionals: true, strict: true })
    const output = await command.run({
      root: repoRoot(env),
      now: clock(env),
      env,
      values: parsed.values as Values,
      positionals: parsed.positionals,
    })

    io.out(output.endsWith('\n') || output === '' ? output : `${output}\n`)
    return 0
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    if (error instanceof UsageError || (error instanceof TypeError && 'code' in error && String(error.code).startsWith('ERR_PARSE_ARGS'))) {
      io.err(`${message}\n\n${commandUsage(name, command)}`)
      return 2
    }

    io.err(`${message}\n`)
    return 1
  }
}

function isEntryModule(): boolean {
  const entry = process.argv[1]

  if (entry === undefined) {
    return false
  }

  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

if (isEntryModule()) {
  process.exitCode = await main(process.argv.slice(2), {
    out: (text) => process.stdout.write(text),
    err: (text) => process.stderr.write(text),
  })
}
