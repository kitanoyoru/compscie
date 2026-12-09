import type { Proposal } from './proposal.ts'

/** Stands for the agent's own name in commands: claude, codex or hermes. */
export const AGENT = '<agent>'

export const WARMUP_STEPS: readonly string[] = [
  'Ask the warm-up cards one at a time. Do not show the reference answer.',
  'Grade each answer against the reference: success or needs-review. Correct in two sentences at most.',
  'Record each one: ./tutor review "<card id>" <success|needs-review>',
]

export const WRAP_UP_STEPS: readonly string[] = [
  './tutor session end --summary "<what was covered and how it went>" --handoff "<what the next agent must know>"',
  'Tell the learner what comes next.',
]

const CHECK_IN_SHAPE = `[{"question":"...","grade":"correct|partial|wrong","hint":false}]`
const SCORES_SHAPE = `[{"question":"...","correctness":3,"depth":3,"tradeoffs":3,"production":3}]`
const RESULTS_SHAPE = `[{"question":"...","grade":"correct|partial|wrong"}]`

/** Commands that open the session, before the warm-up. */
export function startSteps(proposal: Proposal, options: { lessonPlanned?: boolean; pendingLesson?: boolean } = {}): string[] {
  const session = (rest: string) => `./tutor session start --by ${AGENT} --type ${rest}`

  switch (proposal.type) {
    case 'core':
    case 'depth':
    case 'check-in':
      return [
        session(`${proposal.type} --topic ${proposal.topic} --lesson ${proposal.lesson}`),
        ...(options.lessonPlanned === true ? [`./tutor lesson open ${proposal.topic} ${proposal.lesson}`] : []),
      ]
    case 'exam':
      return [session(`exam --topic ${proposal.topic} --module ${proposal.module}`)]
    case 'module-entry':
      return [session(`module-entry --topic ${proposal.topic} --module ${proposal.module}`)]
    case 'placement':
      return [session(`placement --topic ${proposal.topic}`)]
    case 'review':
      return [...(options.pendingLesson === true ? ['./tutor lesson land'] : []), session('review')]
    case 'none':
      return []
  }
}

/** The main part of the session, after the warm-up. */
export function mainSteps(proposal: Proposal): string[] {
  switch (proposal.type) {
    case 'core':
      return [
        'State the scenario and one question. Ask for a prediction and wait for it.',
        'Copy the prediction verbatim under "My prediction" in the lesson note.',
        'Provide the setup: tables, data, scaffolding. The learner writes and runs the key queries or code. Hint by the ladder only: nudge, pointer, partial step, full answer.',
        'Ask the learner to explain the gap between prediction and result. Correct after that.',
        'Fill "Scenario", "Experiment", "Results" and "Why". Save the lab file under labs/.',
        'One idea, then stop: ./tutor lesson phase core',
      ]
    case 'depth':
      return [
        'Two or three edge cases or failure modes of the same idea. Prediction first; run it where it can be run.',
        'Production: how would you notice this in production, and what would you look at?',
        'Two or three interview questions with one follow-up each. Write them as cards under "Interview drills".',
        './tutor lesson phase depth',
        'If time remains, continue with the check-in: ./tutor brief prints its steps. Otherwise stop.',
      ]
    case 'check-in':
      return [
        'Ask four to six questions one at a time, with no hints: recall, a new case, a trade-off.',
        'Grade each: correct, partial or wrong. An answer that needed a hint is partial.',
        'Copy each answer verbatim into "Check-in" with its grade and a correction.',
        `Record: ./tutor checkin --json '${CHECK_IN_SHAPE}'`,
        'Passed: ask the learner to write the opening summary and correct it beside, not over. Write the recall cards. Then ./tutor lesson close (it waits for CI and merges; if your shell cuts it off, ./tutor lesson land resumes).',
        'Failed: re-teach the missed part in five minutes. For each missed question write a card and run ./tutor weak open. Retry next session with the missed questions and one new one.',
      ]
    case 'exam':
      return proposal.part === 'lab'
        ? [
            "Set one new task with stated success criteria. It must not repeat a lesson's lab.",
            'Clarify the task if asked. Do not help.',
            `Record: ./tutor exam --topic ${proposal.topic} --module ${proposal.module} --part lab --pass, or --fail`,
          ]
        : [
            'Ask five or six questions with one follow-up each.',
            'Score each 1-4 for correctness, depth, trade-offs and production awareness.',
            `Record: ./tutor exam --topic ${proposal.topic} --module ${proposal.module} --part interview --json '${SCORES_SHAPE}'`,
            'For each weak answer write a card that drills it and run ./tutor weak open.',
          ]
    case 'module-entry':
      return [
        "Ask three or four questions on the module's goal, with no hints.",
        `All correct: ./tutor placement --topic ${proposal.topic} --module ${proposal.module} --placed-out ${proposal.module} --json '${RESULTS_SHAPE}'`,
        'Otherwise record the results without --placed-out, propose three to six one-idea lessons, and get the learner to approve them.',
        `./tutor course add-lessons ${proposal.topic} ${proposal.module} --json '[{"id":"...","title":"...","idea":"...","evidence":"sql|code|design"}]'`,
      ]
    case 'placement':
      return [
        'Ask what the learner wants from the topic and by when.',
        'Ask eight to ten questions of rising difficulty. Stop after three misses.',
        'Propose modules, each with a goal and the evidence that proves it. Get the learner to approve them.',
        `./tutor course init ${proposal.topic} --file <course.json>, then ./tutor placement --topic ${proposal.topic} --placed-out <modules> --json '${RESULTS_SHAPE}'`,
      ]
    case 'review':
      return ['Work through the warm-up list. Nothing new today.']
    case 'none':
      return [
        'Nothing is planned. Offer a review session (./tutor session start --by <agent> --type review) or a new topic: make topic NAME=<slug>, then a placement session.',
      ]
  }
}
