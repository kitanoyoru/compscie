import { existsSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, type ParseArgsConfig } from 'node:util'

import { buildBrief, renderBrief } from './brief.ts'
import { checkRepository, formatProblems } from './check.ts'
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

/** The command understood the request and refuses it: an invalid transition, an unknown card. */
export class CommandError extends Error {}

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
      now: new Date(),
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
