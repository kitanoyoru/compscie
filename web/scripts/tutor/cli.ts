import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export interface Io {
  out(text: string): void
  err(text: string): void
}

export const USAGE = `Usage: ./tutor <command> [options]

Run ./tutor <command> --help for the options of one command.
`

/** Runs one command and returns the process exit code: 0 done, 1 refused or failed, 2 bad usage. */
export async function main(argv: readonly string[], io: Io): Promise<number> {
  const [command] = argv

  if (command === undefined || command === '--help' || command === '-h' || command === 'help') {
    io.out(USAGE)
    return command === undefined ? 2 : 0
  }

  io.err(`Unknown command: ${command}\n\n${USAGE}`)
  return 2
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
