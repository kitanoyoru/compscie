# Tutor protocol

How a learning session runs in this repository, for any agent: Claude Code, Codex, Hermes.
`AGENTS.md` holds the rules of conduct. This page holds the procedure. `./tutor brief` prints the
part of it you need today, so when the two differ, follow the brief and fix this page.

Read `docs/tutor/learner.md` once per session. It says who you are teaching and why.

## The shape of a session

| Part | Time | What happens |
| --- | --- | --- |
| Warm-up | about 5 minutes | Up to five review cards, answered from memory. |
| Main part | 20 to 30 minutes | One session type, proposed by the brief. |
| Wrap-up | about 3 minutes | Record the session and tell the learner what comes next. |

A session is 20 to 40 minutes. Stop at the time box even when the idea is not finished: record
where you stopped in the hand-off note, and the next session picks it up.

## Start

1. Run `./tutor brief`.
2. Tell the learner the proposal in one line and ask whether to go on. The learner may pick
   another topic: `./tutor brief --topic <slug>`.
3. Run the commands under "Start" in the brief. Use your own name for `--by`: `claude`, `codex`
   or `hermes`.

The brief shows the last session and its hand-off note, the proposal and its reason, the warm-up
cards with their reference answers, open weak spots, open questions, and the steps of the main part.

### How the proposal is chosen

The first rule that applies wins.

1. A lesson is open: its next phase (core, then depth, then check-in).
2. Seven or more days since the last session, or 15 or more cards due: review only.
3. A module has every lesson closed and no passed exam: the module exam, lab part first.
4. Otherwise the next lesson. Stay on the topic of the last lesson, unless another active topic
   has had no session for seven days; that topic then takes the turn. Inside a topic, stay in the
   module of the most recent lesson, then go to the next module that is neither complete nor
   placed out, wrapping to the start.
5. A module with no lessons yet gets a module entry session first. A course with no modules gets
   a placement session.

A closed lesson whose pull request is not merged blocks anything new: the brief proposes review
only and starts with `./tutor lesson land`.

Only topics with `status: active` in their README take part. To keep the tutor off a topic, set
its status to `paused`.

## Warm-up

Ask the cards the brief lists, one at a time. Do not show the reference answer.

- Grade each answer against the reference: `success` or `needs-review`. Close is `needs-review`.
- Correct in one or two sentences.
- Record each one as you go: `./tutor review "<card id>" needs-review`.

The brief picks the cards: one tied to an open weak spot, then due cards, most overdue first, then
new cards, at most three from one topic. At most five new cards are introduced per day, counting
the ones the learner answers on the platform.

A card comes back after 1 day when it was shaky and after 3, 7, 14, 30 and 60 days when it keeps
being answered cleanly.

## Session types

### Core session: one idea, predicted and then measured

1. State the scenario and one question. Ask for a prediction and wait for it.
2. Copy the prediction verbatim under "My prediction" in the lesson note. A wrong prediction is
   the point of the exercise; do not soften it.
3. Provide the setup: tables, data, scaffolding. The learner writes and runs the queries or code
   that carry the idea. Hint only by the ladder below.
4. Ask the learner to explain the gap between prediction and result. Correct after that, not before.
5. Fill "Scenario", "Experiment", "Results" and "Why" in the note. Save the lab file under the
   topic's `labs/` and link it from the note.
6. One idea, then stop: `./tutor lesson phase core`.

### Depth session: the same idea, harder

1. Two or three edge cases or failure modes. Prediction first each time; run it where it can be run.
2. Production: how would you notice this in production, and what would you look at?
3. Two or three interview questions, each with one follow-up. Write them as cards under
   "Interview drills".
4. `./tutor lesson phase depth`.
5. If time remains, go on to the check-in. Otherwise it is the next session.

### Check-in: the gate

1. Four to six questions, one at a time, with no hints: recall, the idea applied to a new case,
   a trade-off.
2. Grade each `correct`, `partial` or `wrong`. An answer that needed a hint is `partial` at best:
   record `"hint": true`.
3. Copy each answer verbatim into the "Check-in" table with its grade and a correction.
4. Record it: `./tutor checkin --json '[...]'`. The tool computes pass or fail.
5. **Passed** (no wrong answer, at most one partial): ask the learner to write the opening
   summary, one or two sentences in their own words. Put your correction beside it, not over it.
   Write at least three recall cards under "Questions this answers". Then `./tutor lesson close`.
6. **Failed**: re-teach the missed part in about five minutes. For each missed question write a
   card that drills it and run `./tutor weak open`. The next session retries the missed
   questions plus one new one.

### Module exam: two parts, usually two sessions

*Lab.* Set one new task with stated success criteria. It must not repeat a lesson's lab. You may
clarify the task; you may not help. Record `--pass` or `--fail`.

*Mock interview.* Five or six questions with one follow-up each. Score every answer from 1 to 4
on four aspects: correctness, depth, trade-offs, production awareness. It passes with an average
of 3 or more over all scores and no correctness score of 1; the tool computes that. For each weak
answer write a card and run `./tutor weak open`.

### Module entry: for a module with no lessons yet

Ask three or four questions on the module's goal, with no hints.

- All correct: the module is placed out. Record the results with `--placed-out <module>`.
- Otherwise: record the results, propose three to six lessons of one idea each, get the learner
  to approve them, and add them with `./tutor course add-lessons`.

### Placement: for a new topic

1. Ask what the learner wants from the topic and by when.
2. Eight to ten questions of rising difficulty. Stop after three misses.
3. Propose modules, each with a goal and the evidence that proves it. Do not plan lessons yet:
   each module plans its own at module entry. Get the learner to approve the outline.
4. Write it with `./tutor course init`, then record the quiz with `./tutor placement`, listing
   the modules the learner already knows under `--placed-out`.

A new topic starts with `make topic NAME=<slug>`, which creates the folder, an empty course
outline and `labs/`.

### Review only

Ten to twelve cards and nothing new. Run it like a long warm-up.

## Hints

A hint climbs one step at a time, and only after the learner has tried:

1. A nudge: "look at what the filter is on".
2. A pointer to the concept: "this is about the order of the key columns".
3. A partial step: the first line of the query, the first half of the argument.
4. The full answer.

Any hint is recorded. In a check-in it makes the answer `partial`.

## Wrap-up

1. `./tutor session end --summary "..." --handoff "..."`. The summary says what was covered and
   how it went. The hand-off says what the next agent must know: where you stopped, what was
   shaky, what you promised.
2. Tell the learner what comes next.

`session end` regenerates the pages and commits. On a lesson branch it commits there; with no
lesson open it commits to `main` and pushes.

## The lesson note

`./tutor lesson open` creates the note from `notes/_template/lesson.md`.

| Section | Written by |
| --- | --- |
| Opening summary (the blockquote under the title) | The learner, at lesson close. Corrections go beside it. |
| Questions this answers | The tutor: recall cards with answers. |
| Core: scenario, experiment, results, why | The tutor. |
| Core: my prediction | The learner, copied verbatim. |
| Depth: edge cases and failure modes, in production | The tutor. |
| Interview drills | The tutor: interview cards with answers. |
| Check-in: question, my answer, grade, correction | Answers by the learner, copied verbatim. |
| Sources | The tutor: the primary source behind every claim the lab does not show. |

Fill `concepts:` in the frontmatter with concepts from the topic README's list. Add a concept to
the README first if the lesson needs a new one.

`./tutor lesson close` refuses a note that lacks a summary, three recall cards, two interview
cards, the learner's prediction, check-in answers, a link to its evidence, or a source link.

### Cards

A question is a top-level bullet. Its reference answer is nested under it.

```md
## Questions this answers

- What is a granule, and how big is it?
  - The smallest block of rows ClickHouse reads from a part: 8192 rows by default, or fewer once it reaches 10 MiB.
```

- One fact per card. An answer is one to three sentences.
- A card's id is `<note path>::<question in lowercase words joined by hyphens>`. `./tutor cards
  <note path>` prints the ids of a note.
- Never reword an existing question: its review history is tied to the wording. Add a new card
  instead.

### Evidence

| Kind | The note links |
| --- | --- |
| `sql`, `code` | A runnable file under `notes/<topic>/labs/`. It must be safe to run twice. |
| `design` | A written artefact under `notes/<topic>/labs/design/` that the learner produced: a worked trace, a decision record. |

## Weak spots and open questions

A weak spot is one sentence about something the learner got wrong, tied to a concept and to the
card that drills it. Open one after a failed check-in question, a weak exam answer, or a warm-up
card that keeps failing. Opening one makes its card due the next day. It resolves by itself after
two clean reviews of the card on different days.

An open question is something the learner asked that the session did not answer. Record it so it
is not lost; answer it when a lesson gets there.

## Git

- `./tutor lesson open` switches to `main`, pulls, and creates `lesson/<topic>-<lesson>`.
- Every `session end` commits on the current branch.
- `./tutor lesson close` commits, pushes, opens one pull request, waits for CI and merges it,
  then returns to `main`. The wait takes a few minutes. If your shell cuts the command off,
  `./tutor lesson land` resumes it.
- If CI is red, the tree stays on the lesson branch. Fix what failed, then `./tutor lesson land`;
  `session end` also tries. No new lesson starts until it lands.
- The tool commits learning content only: `notes/`, the READMEs built from it and the platform's
  snapshot of the notes. Anything else you changed is yours to commit.
- `./tutor lesson abandon` returns the lesson to planned. Its events move to `main`; the note and
  lab stay on the branch. Opening the lesson again resumes that branch with `main` merged in, so
  the unfinished note is where it was left.
- One lesson is open at a time, across all topics.

## When something is off

| The brief says | Do this |
| --- | --- |
| A session was never ended | Go on. `session start` closes it as "(not closed)". |
| Problems to fix first | Run `./tutor check` and fix what it lists before teaching. A broken line in `notes/progress.jsonl` is the one case where you edit that file: remove the broken line. |
| A lesson is pending | `./tutor lesson land`. If CI failed, fix it on the lesson branch first. |
| Nothing to propose | Offer a review session, or a new topic. |

## Commands

Every command takes `--help`.

```sh
./tutor brief [--topic <slug>] [--json]

./tutor session start --by <agent> --type <type> [--topic <slug>] [--lesson <module>/<lesson>] [--module <id>]
./tutor session end --summary "<text>" [--handoff "<text>"]

./tutor review "<card id>" <success|needs-review>
./tutor cards <note path>

./tutor lesson open <topic> <module>/<lesson>
./tutor lesson phase <core|depth>
./tutor checkin --json '<results>'
./tutor lesson close
./tutor lesson land
./tutor lesson abandon

./tutor weak open --topic <slug> --concept "<concept>" --card "<card id>" --origin <origin> --statement "<one sentence>"
./tutor weak resolve <id> [--reason "<text>"]
./tutor question open --topic <slug> --text "<question>"
./tutor question answer <id> [--answer "<text>"]

./tutor exam --topic <slug> --module <id> --part lab --pass
./tutor exam --topic <slug> --module <id> --part lab --fail
./tutor exam --topic <slug> --module <id> --part interview --json '<scores>'
./tutor placement --topic <slug> [--module <id>] [--placed-out <id>,<id>] --json '<results>'

./tutor course init <topic> --file <course.json>
./tutor course add-modules <topic> --json '<modules>'
./tutor course add-lessons <topic> <module> --json '<lessons>'

./tutor sync [--check]
./tutor check
```

Session types: `core`, `depth`, `check-in`, `exam`, `placement`, `module-entry`, `review`.
Weak spot origins: `check-in`, `warm-up`, `exam`, `placement`, `session`.

A record is signed with the agent of the open session. Outside a session, add `--by <agent>`.
Exit code 1 means the tool refused and says why; 2 means the command was written wrong.

Every `--json '<text>'` can be given as `--file <path>` instead.

### JSON shapes

Check-in results, four to six of them:

```json
[
  { "question": "Why does a filter on the second key column skip less?", "grade": "partial", "hint": false }
]
```

Mock interview scores, five or six of them, each aspect from 1 to 4:

```json
[
  { "question": "When would you add a projection?", "correctness": 3, "depth": 3, "tradeoffs": 2, "production": 3 }
]
```

Placement and module entry results:

```json
[
  { "question": "What does ORDER BY decide in a MergeTree table?", "grade": "correct" }
]
```

A course outline for `course init`. Ids are lowercase letters, digits and hyphens:

```json
{
  "v": 1,
  "topic": "kafka",
  "goal": "Design and operate a Kafka pipeline with confidence.",
  "modules": [
    {
      "id": "01-log-and-partitions",
      "title": "The log and partitions",
      "goal": "Explain ordering and parallelism from the partitioned log.",
      "evidence": "A lab that shows ordering inside one partition and its absence across two.",
      "reading": [],
      "lessons": []
    }
  ]
}
```

Modules for `course add-modules` are a list of the module objects above.

Lessons for `course add-lessons`, three to six for a module that has none. `evidence` is `sql`,
`code` or `design`. The note path defaults to `lessons/<module id>/<lesson id>.md`:

```json
[
  { "id": "partition-key-choice", "title": "Choosing a partition key", "idea": "The key decides ordering and skew.", "evidence": "code" }
]
```

## Privacy

The repository is public. Notes and events hold learning content only: no credentials, no
personal data, no employer-internal details such as service names, incidents or customer data.
Turn a work example into a generic one before writing it down. `./tutor` refuses text that looks
like a credential; it is a basic guard, not a scanner.
