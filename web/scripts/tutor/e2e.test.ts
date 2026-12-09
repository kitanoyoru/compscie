import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import type { Brief } from './brief.ts'
import { COMMANDS } from './cli.ts'
import { loadCourse } from './course.ts'
import { readEvents } from './events.ts'
import type { Proposal } from './proposal.ts'
import { sessions, topicState, weakSpots } from './state.ts'
import { mainSteps, startSteps, WARMUP_STEPS, WRAP_UP_STEPS } from './steps.ts'
import { completeLesson, runCli, tempRepo } from './testing.ts'

const ALPHA = 'notes/demo/concepts/alpha.md::what-is-alpha'
const WHY = 'notes/demo/concepts/alpha.md::why-does-alpha-come-first'

/** Drives the CLI as an agent would, one command a minute from 2026-12-04 10:00 UTC. */
function agent(root: string) {
  let minute = 0

  async function run(...argv: string[]) {
    const at = new Date(Date.UTC(2026, 11, 4, 10, minute))

    minute += 1

    return runCli(root, argv, { TUTOR_NOW: at.toISOString() })
  }

  return {
    run,
    /** Runs a command that must succeed and returns what it printed. */
    async ok(...argv: string[]): Promise<string> {
      const result = await run(...argv)

      assert.equal(result.code, 0, `./tutor ${argv.join(' ')}\n${result.err}`)

      return result.out
    },
    /** Today's proposal without its reason, which the proposal tests pin down. */
    async proposal(): Promise<Record<string, unknown>> {
      const result = await run('brief', '--json')

      assert.equal(result.code, 0, result.err)

      const { reason: _reason, ...rest } = (JSON.parse(result.out) as Brief).proposal

      return rest
    },
    nextDay() {
      minute += 24 * 60
    },
  }
}

test('a full course cycle through the CLI: lesson, exam, module entry, next lesson', async () => {
  const root = tempRepo()
  const tutor = agent(root)
  const state = () => topicState(loadCourse(root, 'demo')!, readEvents(root).events)

  // Session 1: the core phase of the next lesson, with a warm-up.
  assert.deepEqual(await tutor.proposal(), { type: 'core', topic: 'demo', lesson: 'm1/l2' })

  await tutor.ok('session', 'start', '--by', 'claude', '--type', 'core', '--topic', 'demo', '--lesson', 'm1/l2')
  assert.match(await tutor.ok('lesson', 'open', 'demo', 'm1/l2'), /Lesson opened: Second lesson\./)
  assert.match(await tutor.ok('review', ALPHA, 'success'), /Recorded success/)
  assert.match(await tutor.ok('review', WHY, 'needs-review'), /Next review: 2026-12-05 \(1 day\)/)
  assert.match(await tutor.ok('cards', 'notes/demo/concepts/alpha.md'), /::what-is-alpha/)
  assert.match(
    await tutor.ok('weak', 'open', '--topic', 'demo', '--concept', 'Alpha', '--card', WHY, '--origin', 'warm-up', '--statement', 'Cannot say why alpha "comes first" | at all.'),
    /Weak spot ws-20261204-1 opened/,
  )
  assert.match(await tutor.ok('question', 'open', '--topic', 'demo', '--text', 'Does beta ever come first?'), /Question q-20261204-1 recorded/)
  await tutor.ok('lesson', 'phase', 'core')
  assert.match(await tutor.ok('session', 'end', '--summary', 'Core done.\nPrediction was wrong.', '--handoff', 'Start with the depth session.'), /Session ended after \d+ minutes\./)

  // Session 2: depth, check-in and close.
  tutor.nextDay()
  assert.deepEqual(await tutor.proposal(), { type: 'depth', topic: 'demo', lesson: 'm1/l2' })

  await tutor.ok('session', 'start', '--by', 'codex', '--type', 'depth', '--topic', 'demo', '--lesson', 'm1/l2')
  await tutor.ok('lesson', 'phase', 'depth')
  assert.equal((await tutor.proposal()).type, 'check-in')

  const results = path.join(root, 'checkin.json')

  writeFileSync(
    results,
    JSON.stringify([
      { question: 'What does it skip?', grade: 'correct', hint: false },
      { question: 'Why less on the second column?', grade: 'partial', hint: true },
      { question: 'When is it useless?', grade: 'correct', hint: false },
      { question: 'What would you check first?', grade: 'correct', hint: false },
    ]),
  )
  assert.match(await tutor.ok('checkin', '--file', results), /Check-in passed: 3 of 4 clean/)

  const refused = await tutor.run('lesson', 'close')

  assert.equal(refused.code, 1)
  assert.match(refused.err, /is not complete:\n- no opening summary/)

  completeLesson(root, 'demo', 'm1/l2', 'Second lesson')
  assert.match(await tutor.ok('lesson', 'close'), /Lesson closed: Second lesson\./)
  await tutor.ok('question', 'answer', 'q-20261204-1', '--answer', 'Only in a reversed key.')
  await tutor.ok('session', 'end', '--summary', 'Lesson closed.', '--handoff', 'Module exam next.')

  // Session 3: the module exam, both parts.
  tutor.nextDay()
  assert.deepEqual(await tutor.proposal(), { type: 'exam', topic: 'demo', module: 'm1', part: 'lab' })

  await tutor.ok('session', 'start', '--by', 'hermes', '--type', 'exam', '--topic', 'demo', '--module', 'm1')
  assert.match(await tutor.ok('exam', '--topic', 'demo', '--module', 'm1', '--part', 'lab', '--pass'), /mock interview part is next/)

  assert.deepEqual(await tutor.proposal(), { type: 'exam', topic: 'demo', module: 'm1', part: 'interview' })

  const scores = Array.from({ length: 5 }, (_, index) => ({ question: `Question ${index + 1}?`, correctness: 3, depth: 3, tradeoffs: 3, production: 4 }))

  assert.match(await tutor.ok('exam', '--topic', 'demo', '--module', 'm1', '--part', 'interview', '--json', JSON.stringify(scores), '--notes', 'Solid.'), /module is complete/)
  await tutor.ok('weak', 'resolve', 'ws-20261204-1', '--reason', 'Explained it in the interview.')
  await tutor.ok('session', 'end', '--summary', 'Exam passed.')

  assert.equal(state().modules[0]!.status, 'complete')

  // Session 4: entering the next module and planning its lessons.
  tutor.nextDay()
  assert.deepEqual(await tutor.proposal(), { type: 'module-entry', topic: 'demo', module: 'm2' })

  await tutor.ok('session', 'start', '--by', 'claude', '--type', 'module-entry', '--topic', 'demo', '--module', 'm2')

  const entry = JSON.stringify([
    { question: 'One?', grade: 'correct' },
    { question: 'Two?', grade: 'partial' },
    { question: 'Three?', grade: 'correct' },
  ])
  const placedOut = await tutor.run('placement', '--topic', 'demo', '--module', 'm2', '--placed-out', 'm2', '--json', entry)

  assert.equal(placedOut.code, 1)
  assert.match(await tutor.ok('placement', '--topic', 'demo', '--module', 'm2', '--json', entry), /Plan the lessons of "m2" next/)

  const planned = ['first', 'second', 'third'].map((id) => ({ id: `${id}-idea`, title: `The ${id} idea`, idea: `What the ${id} idea is.`, evidence: 'sql' }))

  assert.match(await tutor.ok('course', 'add-lessons', 'demo', 'm2', '--json', JSON.stringify(planned)), /Added 3 lessons to "Advanced"\./)
  await tutor.ok('session', 'end', '--summary', 'Planned the module.', '--handoff', '')

  // The next day starts the first new lesson, and the repository is consistent.
  tutor.nextDay()

  assert.deepEqual(await tutor.proposal(), { type: 'core', topic: 'demo', lesson: 'm2/first-idea' })
  assert.match(await tutor.ok('brief'), /Proposal: Demo · lesson "The first idea" · core session/)
  assert.match(await tutor.ok('check'), /^Tutor check passed\./)

  const { events, problems } = readEvents(root)

  assert.deepEqual(problems, [])
  assert.deepEqual(
    sessions(events)
      .slice(2)
      .map((session) => [session.by, session.type, session.closed]),
    [
      ['claude', 'core', true],
      ['codex', 'depth', true],
      ['hermes', 'exam', true],
      ['claude', 'module-entry', true],
    ],
  )
  assert.equal(weakSpots(events)[0]!.resolvedDay, '2026-12-06')
  assert.match(readFileSync(path.join(root, 'notes/demo/curriculum/learning-log.md'), 'utf8'), /Core done\. Prediction was wrong\./)
})

test('the CLI tells a refusal from a usage mistake', async () => {
  const root = tempRepo()
  const tutor = agent(root)
  const code = async (...argv: string[]) => (await tutor.run(...argv)).code

  assert.equal(await code('session', 'start', '--type', 'review'), 2)
  assert.equal(await code('session', 'start', '--by', 'claude', '--type', 'lecture'), 2)
  assert.equal(await code('session', 'start', '--by', 'someone', '--type', 'review'), 2)
  assert.equal(await code('session', 'end', '--summary', 'x'), 1)
  assert.equal(await code('review', ALPHA, 'success'), 1)
  assert.equal(await code('review', ALPHA, 'maybe', '--by', 'claude'), 2)
  assert.equal(await code('review', 'notes/nope.md::nope', 'success', '--by', 'claude'), 1)
  assert.equal(await code('checkin'), 2)
  assert.equal(await code('checkin', '--json', '{not json'), 2)
  assert.equal(await code('checkin', '--json', '[]', '--file', 'x.json'), 2)
  assert.equal(await code('exam', '--topic', 'demo', '--module', 'm1', '--part', 'lab'), 2)
  assert.equal(await code('exam', '--topic', 'demo', '--module', 'm1', '--part', 'lab', '--pass', '--fail'), 2)
  assert.equal(await code('lesson', 'phase', 'middle'), 2)
  assert.equal(await code('lesson', 'land'), 1)
  assert.equal(await code('weak', 'open', '--topic', 'demo'), 2)
  assert.equal(await code('course', 'init', 'demo'), 2)
  assert.equal((await runCli(root, ['brief'], { TUTOR_NOW: 'yesterday' })).code, 2)

  const outside = await tutor.run('review', ALPHA, 'success')

  assert.match(outside.err, /No session is open.*--by <agent>/)
  assert.equal(await code('review', ALPHA, 'success', '--by', 'claude'), 0)
  assert.equal((await runCli(root, ['review', WHY, 'success'], { TUTOR_AGENT: 'hermes', TUTOR_NOW: '2026-12-04T12:00:00Z' })).code, 0)
  assert.equal(readEvents(root).events.at(-1)!.by, 'hermes')
})

const PROTOCOL = fileURLToPath(new URL('../../../docs/tutor/protocol.md', import.meta.url))

/** The command and the `--flags` of one `./tutor ...` line. */
function invocation(line: string): { name: string | undefined; flags: string[] } {
  const words = line.replace(/^\.\/tutor\s+/, '').split(/\s+/)
  const two = `${words[0]} ${words[1]}`
  const name = COMMANDS[two] !== undefined ? two : COMMANDS[words[0]!] !== undefined ? words[0] : undefined

  return { name, flags: [...line.matchAll(/(?<![\w-])--([a-z][a-z-]*)/g)].map((match) => match[1]!) }
}

test('every command in the protocol exists with the flags it shows, and every command is in the protocol', () => {
  const lines = readFileSync(PROTOCOL, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('./tutor '))
  const seen = new Set<string>()

  assert.ok(lines.length >= Object.keys(COMMANDS).length)

  for (const line of lines) {
    const { name, flags } = invocation(line)

    assert.notEqual(name, undefined, `unknown command in the protocol: ${line}`)
    seen.add(name!)

    for (const flag of flags) {
      assert.ok(flag in (COMMANDS[name!]!.options ?? {}), `the protocol shows --${flag}, which ./tutor ${name} does not take: ${line}`)
    }
  }

  assert.deepEqual(
    Object.keys(COMMANDS).filter((name) => !seen.has(name)),
    [],
  )
})

test('every command the brief tells an agent to run exists with those flags', () => {
  const proposals: Proposal[] = [
    { type: 'core', topic: 'demo', lesson: 'm1/l2', reason: '' },
    { type: 'depth', topic: 'demo', lesson: 'm1/l2', reason: '' },
    { type: 'check-in', topic: 'demo', lesson: 'm1/l2', reason: '' },
    { type: 'exam', topic: 'demo', module: 'm1', part: 'lab', reason: '' },
    { type: 'exam', topic: 'demo', module: 'm1', part: 'interview', reason: '' },
    { type: 'module-entry', topic: 'demo', module: 'm2', reason: '' },
    { type: 'placement', topic: 'demo', reason: '' },
    { type: 'review', reason: '' },
    { type: 'none', reason: '' },
  ]
  const steps = [
    ...WARMUP_STEPS,
    ...WRAP_UP_STEPS,
    ...proposals.flatMap((proposal) => [...startSteps(proposal, { lessonPlanned: true, pendingLesson: true }), ...mainSteps(proposal)]),
  ]
  const commands = steps.flatMap((step) => [...step.matchAll(/\.\/tutor [^.,;:)]*(?:\.json)?[^.,;:)]*/g)].map((match) => match[0]))

  assert.ok(commands.length > 15)

  for (const command of commands) {
    const { name, flags } = invocation(command)

    assert.notEqual(name, undefined, `unknown command in a step: ${command}`)

    for (const flag of flags) {
      assert.ok(flag in (COMMANDS[name!]!.options ?? {}), `a step shows --${flag}, which ./tutor ${name} does not take: ${command}`)
    }
  }
})
