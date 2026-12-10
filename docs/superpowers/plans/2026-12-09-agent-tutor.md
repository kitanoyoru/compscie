# Agent Tutor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Codex, Claude Code and Hermes behave as the same tutor in this repository: one rulebook, one `./tutor` tool that owns the syllabus and an event log, cards with answers, and a local platform that shares the review record.

**Architecture:** Teaching behaviour lives in `AGENTS.md` and `docs/tutor/protocol.md`. Bookkeeping lives in a zero-dependency TypeScript tool under `web/scripts/tutor/`, run directly by Node through the root `./tutor` script. Two files are the source of truth: `notes/<topic>/curriculum/course.json` (syllabus) and `notes/progress.jsonl` (append-only events). Status, markdown pages and the platform's views are derived from them. The Vite dev server exposes the same code as a same-origin API; the GitHub Pages build is LeetCode-only.

**Tech Stack:** Node >= 22.18 (type stripping, `node:test`), TypeScript 7, Vite 8, React 19, React Router 8, Vitest + Testing Library, Playwright, Python 3 stdlib (`tools/notes.py`), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-09-agent-tutor-design.md`

## Global Constraints

- Node `>=22.18.0`. The tool imports Node built-ins only; `./tutor`, the pre-commit hook and CI's tutor check run without `yarn install`.
- Runtime dependencies of the web app stay React and React Router. No new dev dependency without a task naming it (none does).
- Card id is `<note path>::<question slug>` (`cardId` in `web/src/domain/quiz.ts`). Never reword an existing question bullet.
- Event timestamps carry the local UTC offset (`2026-12-10T19:03:11+03:00`). An event's day is `at.slice(0, 10)`.
- Tool and API tests never touch the real `notes/`. They run on a temporary copy of `web/scripts/tutor/fixtures/repo`. The root comes from `TUTOR_ROOT`, else from the script's own location, never from the working directory.
- The file order of `notes/progress.jsonl` is the event order. Nothing rewrites or reorders existing lines.
- Relative imports between files the tool loads use explicit `.ts` extensions and `import type` for types.
- All prose is English. Commits follow `type(scope): subject`, with no AI attribution trailers. Never commit to `main`; work on `feat/agent-tutor`.
- The repository is public: fixtures and content contain no credentials, personal data or employer-internal details.
- After every task these still pass: `yarn --cwd web run check`, `yarn --cwd web test --run`, `yarn --cwd web run test:scripts`.

## Review Focus

1. **A broken line in `notes/progress.jsonl`** (crash mid-append, hand edit, merge leftovers). Expected: the tool names the line number, still loads every other event, `./tutor brief` still works and `./tutor check` fails. Pinned in Tasks 2, 7 and 9.
2. **A card whose question was reworded or deleted after it was reviewed.** Expected: its old reviews are ignored by the queue, brief and API without a crash; `check` warns and does not fail. Pinned in Tasks 6 and 9.
3. **An agent that died mid-session**, leaving a `session-start` with no `session-end`. Expected: the brief reports it, and the next `session start` closes it as "not closed". Pinned in Task 11.
4. **Free text with quotes, newlines, pipes or backticks** in summaries, hand-off notes and weak-spot statements. Expected: each event stays one JSON line, and generated markdown tables keep their columns. Pinned in Tasks 2 and 8.
5. **The local platform when its API is unreachable or returns an error.** Expected: Review, Courses and Progress show a plain notice with the command to run; nothing crashes and LeetCode keeps working. Pinned in Task 23.

## Phases and branch

All phases land on one branch, `feat/agent-tutor`, and go to `main` as one pull request once the last task is done. Each task is one commit.

| Phase | Tasks |
| --- | --- |
| 1 Foundation | 1-10 |
| 2 Recording commands | 11-14 |
| 3 Card answers in the app | 15 |
| 4 Content retrofit | 16-20 |
| 5 Local API | 21-23 |
| 6 Views | 24-26 |
| 7 Hosted build, CI, docs | 27-29 |

## File Structure

```
tutor                                   root executable: exec node web/scripts/tutor/cli.ts "$@"
AGENTS.md  CLAUDE.md                    rulebook; CLAUDE.md imports AGENTS.md
docs/tutor/protocol.md                  full session protocol
docs/tutor/learner.md                   hand-edited learner profile
notes/progress.jsonl                    event log (all topics)
notes/<topic>/curriculum/course.json    syllabus
notes/<topic>/curriculum/{learning-path,learning-log,learner}.md   generated blocks
notes/_template/{lesson.md,curriculum/,labs/}                      scaffolding
web/tsconfig.scripts.json               type-checks web/scripts/tutor
web/src/data/tutor-types.ts             API payload types (pure types, shared with the tool)
web/scripts/tutor/
  cli.ts          argument parsing and dispatch
  root.ts         repository root resolution
  events.ts       event types, validation, read, append, pass rules, credential guard
  course.ts       course outline types, validation, load, save
  state.ts        status derived from events
  cards.ts        cards collected from notes
  queue.ts        warm-up selection
  proposal.ts     today's proposal
  steps.ts        step text per session type
  brief.ts        brief data and text
  render.ts       generated markdown and frontmatter keys (sync)
  check.ts        repository validation
  git.ts          git and gh operations behind an injectable runner
  commands.ts     recording commands
  platform.ts     state payload for the web platform
  api.ts          HTTP handler
  vite-plugin.ts  dev-server wiring
  testing.ts      temp-repository helper for tests
  fixtures/repo/  miniature repository
  *.test.ts       node:test suites
web/src/state/tutor-state.tsx           provider and hook over the API
web/src/data/tutor.ts                   fetch client
web/src/lib/scope.ts                    full or leetcode build scope
web/src/pages/CoursesPage.tsx, CoursePage.tsx, ProgressPage.tsx, today/ProposalCard.tsx
```

---

## Phase 1: Foundation

### Task 1: Tool entry point and shared scheduling imports

**Files:**
- Modify: `web/src/domain/quiz.ts:2,4`, `web/src/domain/review-schedule.ts:2`
- Modify: `web/tsconfig.app.json`, `web/package.json`
- Create: `web/tsconfig.scripts.json`, `tutor`, `web/scripts/tutor/cli.ts`, `web/scripts/tutor/root.ts`
- Test: `web/scripts/tutor/shared.test.ts`, `web/scripts/tutor/root.test.ts`

**Interfaces:**
- Produces: `repoRoot(env?: NodeJS.ProcessEnv): string` in `root.ts` (`TUTOR_ROOT` if set, else two levels above `web/scripts/tutor`).
- Produces: `main(argv: string[], io: { out(text: string): void; err(text: string): void }): Promise<number>` in `cli.ts`, returning the exit code. Unknown command: usage on `err`, code 2. `--help`: usage on `out`, code 0.

- [x] **Step 1: Write the failing tests**

```ts
// shared.test.ts
import assert from 'node:assert/strict'
import test from 'node:test'
import { scheduleFrom } from '../../src/domain/review-schedule.ts'
import { cardId } from '../../src/domain/quiz.ts'

test('the review ladder runs under Node', () => {
  const schedule = scheduleFrom([{ endedAt: '2026-12-01T10:00:00+00:00', outcome: 'success' }])
  assert.equal(schedule?.intervalDays, 3)
  assert.equal(schedule?.dueDay, '2026-12-04')
})

test('card ids keep their form', () => {
  assert.equal(cardId({ path: 'notes/go/slices.md' }, 'Why is `x` slow?'), 'notes/go/slices.md::why-is-x-slow')
})
```

```ts
// root.test.ts
test('TUTOR_ROOT wins', () => assert.equal(repoRoot({ TUTOR_ROOT: '/tmp/x' }), '/tmp/x'))
test('default root is the repository, whatever the working directory', () => {
  const previous = process.cwd(); process.chdir('/')
  try { assert.ok(existsSync(path.join(repoRoot({}), 'tools/notes.py'))) } finally { process.chdir(previous) }
})
test('unknown command exits 2 with usage', async () => {
  const err: string[] = []
  assert.equal(await main(['nope'], { out() {}, err: (t) => err.push(t) }), 2)
  assert.match(err.join(''), /Usage: \.\/tutor/)
})
```

- [x] **Step 2: Run them and see them fail**

Run: `cd web && TZ=UTC node --test "scripts/tutor/**/*.test.ts"`
Expected: FAIL, module not found (`.ts` extension missing in `quiz.ts`, `root.ts` absent).

- [x] **Step 3: Make the shared modules loadable by Node**

In `quiz.ts` import from `'../lib/calendar.ts'` and `'./review-schedule.ts'`; in `review-schedule.ts` from `'../lib/calendar.ts'`. Add `"allowImportingTsExtensions": true` to `tsconfig.app.json`.

- [x] **Step 4: Add the scripts TypeScript project**

`web/tsconfig.scripts.json`: `include: ["scripts/tutor"]`; `target ES2023`, `module ESNext`, `moduleResolution Bundler`, `allowJs true`, `allowImportingTsExtensions true`, `erasableSyntaxOnly true`, `verbatimModuleSyntax true`, `strict true`, `noUncheckedIndexedAccess true`, `noUnusedLocals true`, `skipLibCheck true`, `noEmit true`, `types ["node"]`.

In `web/package.json`: `engines.node` becomes `">=22.18.0"`; `check` appends `&& tsc --project tsconfig.scripts.json --noEmit`; `test:scripts` appends `&& TZ=UTC node --test "scripts/tutor/**/*.test.ts"`.

- [x] **Step 5: Implement `root.ts`, `cli.ts` and the `tutor` script**

`tutor` is `#!/bin/sh` followed by `exec node "$(dirname "$0")/web/scripts/tutor/cli.ts" "$@"`; `chmod +x tutor`. `cli.ts` calls `main(process.argv.slice(2), …)` only when it is the entry module, and sets `process.exitCode`.

- [x] **Step 6: Verify**

Run: `yarn --cwd web run check && yarn --cwd web test --run && yarn --cwd web run test:scripts && ./tutor --help && (cd web && ../tutor --help)`
Expected: all pass; both `--help` calls print usage.

- [x] **Step 7: Commit**

```bash
git add tutor web/tsconfig.app.json web/tsconfig.scripts.json web/package.json web/src/domain web/scripts/tutor
git commit -m "feat(tutor): add tool entry point and share scheduling with Node"
```

### Task 2: Event log

**Files:**
- Create: `web/scripts/tutor/events.ts`, `web/scripts/tutor/testing.ts`
- Test: `web/scripts/tutor/events.test.ts`

**Interfaces:**
- Produces, all from `events.ts`:

```ts
export const LOG_PATH = 'notes/progress.jsonl'
export type Agent = 'claude' | 'codex' | 'hermes' | 'web' | 'retrofit'
export type SessionType = 'core' | 'depth' | 'check-in' | 'exam' | 'placement' | 'module-entry' | 'review'
export type Outcome = 'success' | 'needs-review'
export type Grade = 'correct' | 'partial' | 'wrong'
export type WeakOrigin = 'check-in' | 'warm-up' | 'exam' | 'placement' | 'session'
export interface CheckInResult { question: string; grade: Grade; hint: boolean }
export interface ExamScore { question: string; correctness: number; depth: number; tradeoffs: number; production: number }
export interface PlacementResult { question: string; grade: Grade }
interface Base { v: 1; at: string; by: Agent }
export type TutorEvent =
  | (Base & { kind: 'session-start'; id: string; type: SessionType; topic?: string; lesson?: string; module?: string })
  | (Base & { kind: 'session-end'; id: string; summary: string; handoff: string })
  | (Base & { kind: 'review'; card: string; outcome: Outcome })
  | (Base & { kind: 'review-undo'; card: string; reviewAt: string })
  | (Base & { kind: 'lesson'; topic: string; lesson: string; action: 'opened' | 'core-done' | 'depth-done' | 'closed' | 'abandoned'; legacy?: true })
  | (Base & { kind: 'check-in'; topic: string; lesson: string; results: CheckInResult[]; pass: boolean })
  | (Base & { kind: 'weak-spot'; action: 'opened'; id: string; topic: string; concept: string; statement: string; origin: WeakOrigin; card: string })
  | (Base & { kind: 'weak-spot'; action: 'resolved'; id: string; reason?: string })
  | (Base & { kind: 'question'; action: 'opened'; id: string; topic: string; text: string })
  | (Base & { kind: 'question'; action: 'answered'; id: string; answer?: string })
  | (Base & { kind: 'exam'; topic: string; module: string; part: 'lab' | 'interview'; pass: boolean; scores?: ExamScore[]; notes?: string })
  | (Base & { kind: 'placement'; topic: string; module?: string; results: PlacementResult[]; placedOut: string[] })

export function timestamp(now: Date): string                 // local time, seconds, numeric offset
export function eventDay(event: { at: string }): string      // at.slice(0, 10)
export function validateEvent(value: unknown): string | null  // null when valid, else the reason
export function parseEvents(text: string): { events: TutorEvent[]; problems: string[] }  // problems are "line N: reason"
export function readEvents(root: string): { events: TutorEvent[]; problems: string[] }   // missing file is empty
export function appendEvent(root: string, event: TutorEvent): void  // throws on an invalid event or a credential-like text field
export function checkInPasses(results: readonly CheckInResult[]): boolean
export function interviewPasses(scores: readonly ExamScore[]): boolean
export function looksLikeSecret(text: string): boolean
```

- Produces from `testing.ts`: `tempRepo(): string` copies `fixtures/repo` into a fresh `mkdtemp` directory and returns its path. Task 3 creates the fixture; until then `tempRepo` creates an empty `notes/` directory when the fixture is absent.

Rules the bodies must follow:
- `validateEvent`: `v` is 1; `at` matches `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$`; `by` and `kind` are known; every required field of the kind has the right type; ExamScore fields are integers 1-4; `lesson` is `<id>/<id>` with ids matching `^[a-z0-9][a-z0-9-]*$`.
- `checkInPasses`: an answer with `hint: true` counts as partial; pass means no `wrong` and at most one partial; an empty list fails.
- `interviewPasses`: mean of all four scores over all questions is at least 3 and no `correctness` is 1; an empty list fails.
- `looksLikeSecret` is applied by `appendEvent` to free-text fields only (`summary`, `handoff`, `statement`, `text`, `answer`, `notes`, `reason`, `question`), never to `card`, `lesson` or ids. It matches: `-----BEGIN [A-Z ]*PRIVATE KEY-----`; `AKIA[0-9A-Z]{16}`; `gh[pousr]_[A-Za-z0-9]{30,}`; `xox[baprs]-[A-Za-z0-9-]{10,}`; `sk-[A-Za-z0-9_-]{20,}`; a JWT (`eyJ…​.…​.`); 40 or more hex characters; 40 or more characters of `[A-Za-z0-9+/=]` holding a digit, a lowercase and an uppercase letter.
- `appendEvent` writes `JSON.stringify(event) + '\n'` with `appendFileSync`, creating `notes/` content if the file is absent. If the file does not end with a newline, it writes one first.

- [x] **Step 1: Write the failing tests** (`events.test.ts`)

```ts
test('timestamp carries the local offset', () => {
  assert.match(timestamp(new Date('2026-12-10T16:03:11Z')), /^2026-12-10T16:03:11\+00:00$/)   // TZ=UTC
})
test('a broken line is reported by number and the rest still loads', () => {
  const good = JSON.stringify({ v: 1, at: '2026-12-10T10:00:00+00:00', by: 'claude', kind: 'review', card: 'notes/a.md::q', outcome: 'success' })
  const { events, problems } = parseEvents(`${good}\n{"v":1,"at":\n\r\n${good}\r\n`)
  assert.equal(events.length, 2)
  assert.deepEqual(problems.map((p) => p.slice(0, 7)), ['line 2:'])
})
test('free text with quotes, pipes and newlines stays on one line', () => {
  const root = tempRepo()
  appendEvent(root, { v: 1, at: '2026-12-10T10:00:00+00:00', by: 'codex', kind: 'session-end', id: 's1', summary: 'He said "a | b"\nthen `c`', handoff: 'x' })
  const text = readFileSync(path.join(root, LOG_PATH), 'utf8')
  assert.equal(text.trimEnd().split('\n').length, readEvents(root).events.length)
})
test('append refuses unknown kinds and credential-like text', () => {
  const root = tempRepo()
  const base = { v: 1 as const, at: '2026-12-10T10:00:00+00:00', by: 'codex' as const }
  assert.throws(() => appendEvent(root, { ...base, kind: 'nope' } as never), /kind/)
  assert.throws(() => appendEvent(root, { ...base, kind: 'session-end', id: 's', summary: 'key ghp_' + 'a'.repeat(36), handoff: '' }), /credential/)
  assert.doesNotThrow(() => appendEvent(root, { ...base, kind: 'review', card: 'notes/clickhouse/concepts/merge-tree/granule.md::why-does-a-point-lookup-still-read-thousands-of-rows', outcome: 'success' }))
})
test('check-in pass rule', () => {
  const r = (grade: Grade, hint = false) => ({ question: 'q', grade, hint })
  assert.equal(checkInPasses([r('correct'), r('correct'), r('partial'), r('correct')]), true)
  assert.equal(checkInPasses([r('correct'), r('partial'), r('partial'), r('correct')]), false)
  assert.equal(checkInPasses([r('correct'), r('correct', true), r('partial'), r('correct')]), false)
  assert.equal(checkInPasses([r('correct'), r('wrong'), r('correct'), r('correct')]), false)
  assert.equal(checkInPasses([]), false)
})
test('mock interview pass rule', () => {
  const s = (c: number, rest = 3) => ({ question: 'q', correctness: c, depth: rest, tradeoffs: rest, production: rest })
  assert.equal(interviewPasses([s(3), s(4), s(3)]), true)
  assert.equal(interviewPasses([s(2, 2), s(3), s(3)]), false)   // mean below 3
  assert.equal(interviewPasses([s(1, 4), s(4, 4), s(4, 4)]), false)   // a correctness of 1
})
```

- [x] **Step 2: Run and see them fail.** Run: `cd web && TZ=UTC node --test scripts/tutor/events.test.ts`. Expected: FAIL, `events.ts` not found.
- [x] **Step 3: Implement `events.ts` and `testing.ts`** to the interfaces and rules above.
- [x] **Step 4: Run again.** Expected: PASS. Then `yarn --cwd web run check`.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): add the append-only event log"`

### Task 3: Course outline and the test fixture

**Files:**
- Create: `web/scripts/tutor/course.ts`, `web/scripts/tutor/fixtures/repo/**`
- Test: `web/scripts/tutor/course.test.ts`

**Interfaces:**
- Produces:

```ts
export interface Lesson { id: string; title: string; idea: string; evidence: 'sql' | 'code' | 'design'; note: string }
export interface Module { id: string; title: string; goal: string; evidence: string; reading: string[]; lessons: Lesson[] }
export interface Course { v: 1; topic: string; goal: string; modules: Module[] }
export function coursePath(topic: string): string                       // notes/<topic>/curriculum/course.json
export function defaultNotePath(moduleId: string, lessonId: string): string  // lessons/<moduleId>/<lessonId>.md
export function lessonRef(moduleId: string, lessonId: string): string   // "<moduleId>/<lessonId>"
export function validateCourse(value: unknown, topic: string): string[] // [] when valid
export function loadCourse(root: string, topic: string): Course | null  // null when absent; throws listing problems when invalid
export function loadCourses(root: string): Course[]                     // every topic with a course file, by slug
export function saveCourse(root: string, course: Course): void          // 2-space JSON, trailing newline
export function findLesson(course: Course, ref: string): { module: Module; lesson: Lesson } | undefined
```

Validation: `v` is 1; `topic` equals the folder name; module ids and lesson ids match `^[a-z0-9][a-z0-9-]*$`; module ids are unique; lesson ids are unique across the whole course (a note's base name must be unique in a topic); `note` is relative, ends in `.md`, starts with `lessons/` and has no `..`; `reading` paths are relative with no `..`; `evidence` kind is one of the three. File existence is checked in Task 9, not here.

**Fixture** `web/scripts/tutor/fixtures/repo/`, used by every later tool test:
- `notes/demo/README.md`: frontmatter `title: Demo`, `status: active`, `started: 2026-11-01`, `focus: old focus`, `next: old next`, `concepts: Alpha, Beta`.
- `notes/demo/curriculum/course.json`: module `m1` ("Basics", reading `concepts/alpha.md`) with lessons `l1` (evidence `sql`, note `lessons/m1/l1.md`) and `l2` (`lessons/m1/l2.md`); module `m2` ("Advanced") with no lessons.
- `notes/demo/concepts/alpha.md`: `concepts: Alpha`, two recall cards with nested answers.
- `notes/demo/lessons/m1/l1.md`: a complete lesson note in the Task 10 format: `lesson: m1/l1`, `concepts: Beta`, a real summary, three recall cards, two interview cards, `### My prediction`, a `## Check-in` table row, a link to `../../labs/sql/01-l1.sql`, one source link.
- `notes/demo/labs/sql/01-l1.sql`: `SELECT 1;`
- `notes/paused/README.md`: `status: paused`, no course file.
- `notes/progress.jsonl`, by `codex`, all `+00:00`: session `s1` core on 2026-12-01 (start, `lesson opened m1/l1`, `core-done`, end); session `s2` depth on 2026-12-02 (start, `depth-done`, a passing check-in of four correct answers, `closed`, end); reviews of the first alpha card: `success` on 2026-12-02, `needs-review` on 2026-12-03.

- [x] **Step 1: Write the failing tests** (`course.test.ts`)

```ts
test('loads the fixture course', () => {
  const course = loadCourse(tempRepo(), 'demo')
  assert.deepEqual(course?.modules.map((m) => [m.id, m.lessons.length]), [['m1', 2], ['m2', 0]])
  assert.equal(findLesson(course!, 'm1/l2')?.lesson.note, 'lessons/m1/l2.md')
})
test('a topic without a course file loads as null', () => assert.equal(loadCourse(tempRepo(), 'paused'), null))
test('validation names each problem', () => {
  const bad = { v: 1, topic: 'other', goal: 'g', modules: [
    { id: 'M1', title: 't', goal: 'g', evidence: 'e', reading: ['../x.md'], lessons: [
      { id: 'a', title: 't', idea: 'i', evidence: 'video', note: 'notes/a.md' },
      { id: 'a', title: 't', idea: 'i', evidence: 'sql', note: 'lessons/m/a.md' } ] } ] }
  const problems = validateCourse(bad, 'demo').join('\n')
  for (const word of ['topic', 'M1', 'reading', 'video', 'lessons/', 'duplicate']) assert.match(problems, new RegExp(word))
})
test('save then load round-trips', () => {
  const root = tempRepo(); const course = loadCourse(root, 'demo')!
  course.modules[1]!.lessons.push({ id: 'l3', title: 'T', idea: 'I', evidence: 'design', note: defaultNotePath('m2', 'l3') })
  saveCourse(root, course)
  assert.equal(loadCourse(root, 'demo')?.modules[1]?.lessons[0]?.note, 'lessons/m2/l3.md')
})
```

- [x] **Step 2: Run and see them fail.** Run: `cd web && TZ=UTC node --test scripts/tutor/course.test.ts`.
- [x] **Step 3: Create the fixture and implement `course.ts`.**
- [x] **Step 4: Run again.** Expected: PASS, and Task 2's tests still pass with the real fixture.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): add the course outline and a fixture repository"`

### Task 4: Status derived from events

**Files:**
- Create: `web/scripts/tutor/state.ts`
- Test: `web/scripts/tutor/state.test.ts`

**Interfaces:**
- Consumes: `TutorEvent`, `eventDay`, `CheckInResult` (Task 2); `Course` (Task 3); `CardReview` type from `web/src/domain/personal-types.ts`.
- Produces:

```ts
export type LessonStatus = 'planned' | 'open' | 'core-done' | 'depth-done' | 'closed'
export type ModuleStatus = 'planned' | 'in-progress' | 'awaiting-exam' | 'complete' | 'placed-out'
export interface LessonState { ref: string; status: LessonStatus; legacy: boolean; openedDay?: string; closedDay?: string; checkIn?: { pass: boolean; day: string; results: CheckInResult[] } }
export interface ModuleState { id: string; status: ModuleStatus; examLab: boolean; examInterview: boolean; lessons: LessonState[] }
export interface TopicState { topic: string; modules: ModuleState[]; currentModule?: string; lastLessonDay?: string; lastSessionDay?: string }
export interface WeakSpot { id: string; topic: string; concept: string; statement: string; origin: WeakOrigin; card: string; openedDay: string; resolvedDay?: string }
export interface OpenQuestion { id: string; topic: string; text: string; openedDay: string; answeredDay?: string; answer?: string }
export interface SessionRecord { id: string; by: Agent; type: SessionType; topic?: string; lesson?: string; module?: string; day: string; minutes?: number; summary?: string; handoff?: string; closed: boolean; warmup: { asked: number; success: number } }

export function reviewsFrom(events: readonly TutorEvent[]): CardReview[]   // reviews minus those a review-undo names
export function topicState(course: Course, events: readonly TutorEvent[]): TopicState
export function openLesson(courses: readonly Course[], events: readonly TutorEvent[]): { topic: string; ref: string } | undefined
export function weakSpots(events: readonly TutorEvent[]): WeakSpot[]
export function questions(events: readonly TutorEvent[]): OpenQuestion[]
export function sessions(events: readonly TutorEvent[]): SessionRecord[]
export function shakyCards(events: readonly TutorEvent[]): string[]
export function daysBetween(fromDay: string, toDay: string): number
```

Rules:
- Lesson status is the last `lesson` action for its ref: `opened` gives open, `core-done`, `depth-done`, `closed`; `abandoned` returns it to planned. No event: planned.
- Module status, first match wins: placed out if a `placement` event lists it; complete if a passing `exam` exists for both parts; awaiting exam if it has at least one lesson and all are closed; in progress if any lesson is not planned; else planned.
- `currentModule` is the module of the most recent `lesson` event of the topic.
- A weak spot resolves on a `resolved` event, or once its card has two `success` reviews on different event days after the opening event in file order, with a `needs-review` resetting the count. `resolvedDay` is the day of the second success.
- A session's `warmup` counts `review` events between its start and end in file order with the same `by`. A start with no end has `closed: false`. `minutes` is the rounded difference between the two timestamps.
- A card is shaky when its last review is `needs-review`, or at least two of its last five reviews are.

- [x] **Step 1: Write the failing tests** (`state.test.ts`), using the fixture log

```ts
const root = tempRepo(); const course = loadCourse(root, 'demo')!; const { events } = readEvents(root)
test('lesson and module status come from events', () => {
  const state = topicState(course, events)
  assert.deepEqual(state.modules[0]!.lessons.map((l) => l.status), ['closed', 'planned'])
  assert.deepEqual(state.modules.map((m) => m.status), ['in-progress', 'planned'])
  assert.equal(state.currentModule, 'm1'); assert.equal(state.lastLessonDay, '2026-12-02')
})
test('a module awaits its exam, then completes, or is placed out', () => {
  const at = '2026-12-05T10:00:00+00:00'; const by = 'codex' as const; const v = 1 as const
  const closeL2 = [{ v, at, by, kind: 'lesson', topic: 'demo', lesson: 'm1/l2', action: 'opened' }, { v, at, by, kind: 'lesson', topic: 'demo', lesson: 'm1/l2', action: 'closed' }] as TutorEvent[]
  assert.equal(topicState(course, [...events, ...closeL2]).modules[0]!.status, 'awaiting-exam')
  const exams = (['lab', 'interview'] as const).map((part) => ({ v, at, by, kind: 'exam', topic: 'demo', module: 'm1', part, pass: true })) as TutorEvent[]
  assert.equal(topicState(course, [...events, ...closeL2, ...exams]).modules[0]!.status, 'complete')
  const placed = { v, at, by, kind: 'placement', topic: 'demo', module: 'm2', results: [], placedOut: ['m2'] } as TutorEvent
  assert.equal(topicState(course, [...events, placed]).modules[1]!.status, 'placed-out')
})
test('abandoning returns a lesson to planned', () => { /* opened then abandoned on m1/l2 => planned, openLesson undefined */ })
test('reviews honour undo', () => { /* append review-undo for the 2026-12-03 review => reviewsFrom has 1 entry */ })
test('a weak spot resolves after two clean reviews on different days', () => {
  /* open ws on a card; success day A, success day A (same day) => still open; success day B => resolvedDay = B;
     a needs-review between resets the count */
})
test('sessions pair start and end and count the warm-up', () => {
  const list = sessions(events)
  assert.deepEqual(list.map((s) => [s.id, s.type, s.closed]), [['s1', 'core', true], ['s2', 'depth', true]])
})
test('shaky cards', () => assert.equal(shakyCards(events).length, 1))
```

Write the three commented tests in full, in the same style.

- [x] **Step 2: Run and see them fail.** Run: `cd web && TZ=UTC node --test scripts/tutor/state.test.ts`.
- [x] **Step 3: Implement `state.ts`.**
- [x] **Step 4: Run again.** Expected: PASS.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): derive lesson, module and weak-spot status from events"`

### Task 5: Cards with answers, from notes

**Files:**
- Modify: `web/scripts/repository-data.mjs` (replace `extractQuestions`; add `collectNotesSnapshot`), `web/scripts/repository-data.test.mjs`
- Modify: `web/src/data/types.ts`, `web/src/domain/quiz.ts`, `web/src/domain/quiz.test.ts`
- Create: `web/scripts/tutor/cards.ts`
- Test: `web/scripts/tutor/cards.test.ts`

**Interfaces:**
- Produces in `repository-data.mjs`: `extractCards(content: string): { kind: 'recall' | 'interview'; question: string; answer: string }[]` and `collectNotesSnapshot(repoRoot): { topics, notes }` (topics and notes only; it does not read `leetcode/`). `collectRepositorySnapshot` uses it.
- Produces in `types.ts`: `interface NoteCard { readonly kind: 'recall' | 'interview'; readonly question: string; readonly answer: string }`; `NoteSummary.questions` is replaced by `readonly cards: readonly NoteCard[]`.
- Produces in `quiz.ts`: `QuizCard` gains `readonly kind: 'recall' | 'interview'` and `readonly answer: string`; `quizCards` reads `note.cards`.
- Produces in `cards.ts`: `collectCards(root: string): { snapshot: { topics: TopicSummary[]; notes: NoteSummary[] }; cards: QuizCard[] }`, in `quizCards` order.

Parsing rules for `extractCards`:
- `## Questions this answers` gives recall cards; `## Interview drills` gives interview cards. A section ends at the next heading of any level.
- A line starting at column 0 with `- ` or `* ` starts a card. The question is that line's text reduced with the existing `plainText`.
- Indented lines before the first nested bullet continue the question, joined with a space.
- A nested bullet (indent of two or more spaces, then `- ` or `* `) starts an answer line. Later indented lines without a bullet continue the current answer line, joined with a space. Answer lines are joined with `\n` and reduced with `plainText`.
- A card with no nested bullet has `answer: ''`.

- [x] **Step 1: Write the failing tests**

```js
// repository-data.test.mjs (replaces the extractQuestions tests)
test('cards carry a kind and a nested answer', () => {
  const cards = extractCards(['# T', '## Questions this answers', '',
    '- What is a `granule`,', '  and how big is it?', '  - 8192 rows by default,', '    or less at 10 MiB.', '  - See [marks](#marks).',
    '- Unanswered?', '', '## Interview drills', '', '* Is Mutex a spinlock?', '  * No. It spins briefly, then parks.', '## Notes', '- not a card'].join('\n'))
  assert.deepEqual(cards, [
    { kind: 'recall', question: 'What is a granule, and how big is it?', answer: '8192 rows by default, or less at 10 MiB.\nSee marks.' },
    { kind: 'recall', question: 'Unanswered?', answer: '' },
    { kind: 'interview', question: 'Is Mutex a spinlock?', answer: 'No. It spins briefly, then parks.' },
  ])
})
```

```ts
// cards.test.ts
test('fixture cards come out in study order with ids', () => {
  const { cards } = collectCards(tempRepo())
  assert.equal(cards.length, 7)                                    // 2 concept + 3 recall + 2 interview
  assert.ok(cards.every((card) => card.id.startsWith('notes/demo/') && card.answer !== ''))
  assert.equal(cards.filter((card) => card.kind === 'interview').length, 2)
})
```

Update `quiz.test.ts` fixtures from `questions: [...]` to `cards: [...]` and add one assertion that `quizCards` returns `kind` and `answer`.

- [x] **Step 2: Run and see them fail.** Run: `yarn --cwd web run test:scripts`.
- [x] **Step 3: Implement** the parser, the snapshot split, the type change and `cards.ts`. Regenerate the committed snapshot: `yarn --cwd web run generate:data`.
- [x] **Step 4: Verify.** Run: `yarn --cwd web run check && yarn --cwd web test --run && yarn --cwd web run test:scripts`. Expected: PASS. The Review page still works: cards simply carry an empty answer until Phase 4.
- [x] **Step 5: Commit**: `git commit -m "feat(notes): parse review cards with nested answers and interview drills"`

### Task 6: Warm-up selection and today's proposal

**Files:**
- Create: `web/scripts/tutor/queue.ts`, `web/scripts/tutor/proposal.ts`
- Test: `web/scripts/tutor/queue.test.ts`, `web/scripts/tutor/proposal.test.ts`

**Interfaces:**
- Consumes: `QuizCard`, `ScheduledCard` (`web/src/domain/quiz.ts`); `TopicState`, `SessionRecord`, `daysBetween` (Task 4); `Course` (Task 3).
- Produces:

```ts
// queue.ts
export const WARMUP_LIMIT = 5
export const REVIEW_SESSION_LIMIT = 12
export const PER_TOPIC_LIMIT = 3
export interface WarmupCard { id: string; kind: 'recall' | 'interview'; question: string; answer: string; topic: string; notePath: string; reason: 'due' | 'weak' | 'new' }
export function selectWarmup(input: { due: readonly ScheduledCard[]; fresh: readonly QuizCard[]; weakCardIds: readonly string[]; cards: readonly QuizCard[]; limit: number }): WarmupCard[]

// proposal.ts
export const IDLE_DAYS = 7
export const BACKLOG_CARDS = 15
export type Proposal =
  | { type: 'core' | 'depth' | 'check-in'; topic: string; lesson: string; reason: string }
  | { type: 'exam'; topic: string; module: string; part: 'lab' | 'interview'; reason: string }
  | { type: 'module-entry'; topic: string; module: string; reason: string }
  | { type: 'placement'; topic: string; reason: string }
  | { type: 'review'; reason: string }
  | { type: 'none'; reason: string }
export interface ProposalInput { today: string; topics: readonly { slug: string; status: string }[]; courses: readonly Course[]; states: ReadonlyMap<string, TopicState>; sessions: readonly SessionRecord[]; dueCount: number; pendingLesson: boolean }
export function propose(input: ProposalInput): Proposal
```

`selectWarmup`: first one weak card (a due one if any, else the first id in `weakCardIds` that exists in `cards`), reason `weak`; then due cards in the given order; then fresh cards; never more than `PER_TOPIC_LIMIT` from one topic; stop at `limit`; unknown card ids are skipped.

`propose`, first match wins. Only topics with `status: active` and a course take part.
1. `pendingLesson` (a closed lesson whose branch is not merged): `review`, reason names the pending pull request.
2. A lesson is open: `core` when open, `depth` when core is done, `check-in` when depth is done.
3. The last session of any kind is `IDLE_DAYS` or more days before `today`, or `dueCount >= BACKLOG_CARDS`: `review`.
4. A module is awaiting its exam: `exam`, part `lab` until the lab is passed, then `interview`. Search the topic of the latest lesson event first, then by slug.
5. Pick the topic: the topic of the latest lesson event, unless another active topic has no session or its last session is `IDLE_DAYS` or more days old; then the one idle longest (never-taught first, ties by slug). With no lesson event anywhere, the first active topic by slug.
6. In that topic: a course with no modules gives `placement`. Else take the current module, or the first module that is neither complete nor placed out. If the current one is complete or placed out, take the next such module after it in outline order, wrapping. A module with no lessons gives `module-entry`. Otherwise the first planned lesson gives `core`.
7. Nothing left in that topic: try the remaining active topics by slug; then `none`.

- [x] **Step 1: Write the failing tests**

```ts
// queue.test.ts — helper card(id, topic) builds a QuizCard whose note.topicSlug is topic
test('weak card first, then due, then new, capped per topic', () => {
  const due = ['a1', 'a2', 'a3', 'a4', 'b1'].map((id) => ({ card: card(id, id[0]!), schedule: stub }))
  const picked = selectWarmup({ due, fresh: [card('c1', 'c')], weakCardIds: ['b1'], cards: all, limit: 5 })
  assert.deepEqual(picked.map((c) => [c.id, c.reason]), [['b1', 'weak'], ['a1', 'due'], ['a2', 'due'], ['a3', 'due'], ['c1', 'new']])
})
test('a weak card that no longer exists is skipped', () => {
  assert.deepEqual(selectWarmup({ due: [], fresh: [], weakCardIds: ['gone'], cards: all, limit: 5 }), [])
})
```

```ts
// proposal.test.ts — build inputs from the fixture with small helpers
test('an open lesson comes first', () => { /* m1/l2 opened => { type: 'core', topic: 'demo', lesson: 'm1/l2' }; core-done => depth; depth-done => check-in */ })
test('seven idle days or fifteen due cards give a review session', () => { /* last session 2026-12-02, today 2026-12-09 => review; today 2026-12-03 with dueCount 15 => review */ })
test('a module awaiting exam is examined, lab first', () => { /* all m1 lessons closed => exam lab; lab passed => exam interview */ })
test('the next planned lesson of the current module', () => { /* fixture as is, today 2026-12-03 => core m1/l2 */ })
test('an empty module gives a module entry session', () => { /* m1 complete => module-entry m2 */ })
test('a course without modules gives placement', () => {})
test('another topic idle for seven days takes the turn', () => { /* second active topic with a course and no session => its proposal */ })
test('a pending lesson pull request limits the day to review', () => {})
test('paused topics and topics without a course are ignored', () => {})
test('everything complete gives none', () => {})
```

Write each commented test in full.

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement `queue.ts` and `proposal.ts`.**
- [x] **Step 4: Run again.** Expected: PASS.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): select the warm-up and propose today's session"`

### Task 7: The brief

**Files:**
- Create: `web/scripts/tutor/steps.ts`, `web/scripts/tutor/brief.ts`, `web/scripts/tutor/git.ts` (read-only part)
- Modify: `web/scripts/tutor/cli.ts` (command `brief`), `Makefile` (target `brief`)
- Test: `web/scripts/tutor/brief.test.ts`

**Interfaces:**
- Consumes: everything from Tasks 2-6; `quizQueue` from `web/src/domain/quiz.ts`.
- Produces:

```ts
// git.ts
export type Run = (command: string, args: readonly string[], cwd: string) => { code: number; stdout: string; stderr: string }
export const realRun: Run                                              // spawnSync, never throws
export function currentBranch(root: string, run?: Run): string | null  // null outside a git repository

// steps.ts
export const WARMUP_STEPS: readonly string[]
export const WRAP_UP_STEPS: readonly string[]
export function stepsFor(proposal: Proposal): readonly string[]

// brief.ts
export interface Brief {
  today: string
  lastSession?: SessionRecord & { daysAgo: number }
  unclosedSession?: SessionRecord
  pendingLesson?: { branch: string; topic: string; lesson: string }
  logProblems: string[]
  proposal: Proposal
  proposalTitle: string                 // for example: ClickHouse · lesson "Skip-index types" · core session
  warmup: WarmupCard[]
  dueCount: number
  weakSpots: WeakSpot[]                 // open ones
  questions: OpenQuestion[]             // open ones
  steps: readonly string[]
}
export function buildBrief(root: string, now: Date, options?: { run?: Run }): Brief
export function renderBrief(brief: Brief): string
```

`pendingLesson` is set when the current branch starts with `lesson/` and the lesson named by an open or closed lesson on that branch is closed. A review-type proposal uses `REVIEW_SESSION_LIMIT` for the warm-up; any other uses `WARMUP_LIMIT`.

Exact step text in `steps.ts`:

```
WARMUP_STEPS
1. Ask the warm-up cards one at a time. Do not show the reference answer.
2. Grade each answer against the reference: success or needs-review. Correct in two sentences at most.
3. Record each one: ./tutor review "<card id>" <success|needs-review>

core
1. Start: ./tutor session start --by <agent> --type core --topic <topic> --lesson <ref>. If the lesson is planned, first run ./tutor lesson open <topic> <ref>.
2. State the scenario and one question. Ask for a prediction and wait for it.
3. Copy the prediction verbatim under "My prediction" in the lesson note.
4. Provide the setup: tables, data, scaffolding. The learner writes and runs the key queries or code. Hint by the ladder only: nudge, pointer, partial step, full answer.
5. Ask the learner to explain the gap between prediction and result. Correct after that.
6. Fill "Scenario", "Experiment", "Results" and "Why". Save the lab file under labs/.
7. One idea, then stop: ./tutor lesson phase core

depth
1. Start: ./tutor session start --by <agent> --type depth --topic <topic> --lesson <ref>
2. Two or three edge cases or failure modes of the same idea. Prediction first; run it where it can be run.
3. Production: how would you notice this in production, and what would you look at?
4. Two or three interview questions with one follow-up each. Write them as cards under "Interview drills".
5. ./tutor lesson phase depth
6. If time remains, continue with the check-in. Otherwise stop.

check-in
1. Start: ./tutor session start --by <agent> --type check-in --topic <topic> --lesson <ref>
2. Ask four to six questions one at a time, with no hints: recall, a new case, a trade-off.
3. Grade each: correct, partial or wrong. An answer that needed a hint is partial.
4. Copy each answer verbatim into "Check-in" with its grade and a correction.
5. Record: ./tutor checkin --file <results.json>
6. Passed: ask the learner to write the opening summary and correct it beside, not over. Write the recall cards. Then ./tutor lesson close
7. Failed: re-teach the missed part in five minutes. For each missed question: ./tutor weak open. Retry next session with the missed questions and one new one.

exam (lab)
1. Start: ./tutor session start --by <agent> --type exam --topic <topic> --module <module>
2. Set one new task with stated success criteria. It must not repeat a lesson's lab.
3. Clarify the task if asked. Do not help.
4. Record: ./tutor exam --topic <topic> --module <module> --part lab --pass, or --fail

exam (interview)
1. Start: ./tutor session start --by <agent> --type exam --topic <topic> --module <module>
2. Ask five or six questions with one follow-up each.
3. Score each 1-4 for correctness, depth, trade-offs and production awareness.
4. Record: ./tutor exam --topic <topic> --module <module> --part interview --file <scores.json>
5. For each weak answer: ./tutor weak open, with a card that drills it.

module-entry
1. Start: ./tutor session start --by <agent> --type module-entry --topic <topic> --module <module>
2. Ask three or four questions on the module's goal, with no hints.
3. All correct: ./tutor placement --topic <topic> --module <module> --file <results.json> --placed-out <module>
4. Otherwise record the results without --placed-out, propose three to six one-idea lessons, and get the learner's approval.
5. ./tutor course add-lessons <topic> <module> --file <lessons.json>

placement
1. Start: ./tutor session start --by <agent> --type placement --topic <topic>
2. Ask what the learner wants from the topic and by when.
3. Ask eight to ten questions of rising difficulty. Stop after three misses.
4. Propose modules, each with a goal and the evidence that proves it. Get approval.
5. ./tutor course init <topic> --file <course.json>, then ./tutor placement --topic <topic> --file <results.json> --placed-out <modules>

review
1. Start: ./tutor session start --by <agent> --type review
2. Work through the warm-up list. Nothing new today.

WRAP_UP_STEPS
1. ./tutor session end --summary "<what was covered and how it went>" --handoff "<what the next agent must know>"
2. Tell the learner what comes next.
```

- [x] **Step 1: Write the failing tests** (`brief.test.ts`)

```ts
const now = new Date('2026-12-03T09:00:00Z')
test('the fixture brief proposes the next lesson with a warm-up', () => {
  const brief = buildBrief(tempRepo(), now, { run: noGit })     // noGit: Run returning code 1
  assert.deepEqual(brief.proposal, { type: 'core', topic: 'demo', lesson: 'm1/l2', reason: brief.proposal.reason })
  assert.equal(brief.lastSession?.id, 's2'); assert.equal(brief.lastSession?.daysAgo, 1)
  assert.ok(brief.warmup.length >= 1 && brief.warmup.length <= 5)
  assert.ok(brief.warmup.every((card) => card.answer !== ''))
})
test('the text carries the proposal, the cards with answers, and the steps', () => {
  const text = renderBrief(buildBrief(tempRepo(), now, { run: noGit }))
  for (const part of ['Proposal:', 'Warm-up', 'Reference:', './tutor lesson phase core', './tutor session end']) assert.ok(text.includes(part), part)
})
test('a broken log line is reported and the brief still builds', () => {
  const root = tempRepo(); appendFileSync(path.join(root, LOG_PATH), '{"v":1,\n')
  const brief = buildBrief(root, now, { run: noGit })
  assert.equal(brief.logProblems.length, 1); assert.equal(brief.proposal.type, 'core')
})
test('a closed lesson on its own branch is a pending lesson', () => {
  /* run stub answers `git branch --show-current` with lesson/demo-l1 => pendingLesson set, proposal.type === 'review' */
})
test('./tutor brief --json prints the Brief', async () => { /* main(['brief', '--json'], io) with TUTOR_ROOT set => JSON.parse(out).proposal.type === 'core' */ })
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement** `git.ts` (`realRun`, `currentBranch`), `steps.ts`, `brief.ts`, and the `brief [--json]` command. Add to `Makefile` under a new `##@ Tutor` section: `brief: ## Show today's tutor brief` running `@./tutor brief`.
- [x] **Step 4: Run again.** Expected: PASS. Then `./tutor brief` on the real repository prints a brief with `Proposal: none` and warm-up cards, since no course exists yet.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): print the session brief"`

### Task 8: Generated pages (`sync`)

**Files:**
- Create: `web/scripts/tutor/render.ts`
- Modify: `web/scripts/tutor/cli.ts` (command `sync`)
- Test: `web/scripts/tutor/render.test.ts`

**Interfaces:**
- Produces:

```ts
export const BLOCK_START = '<!-- tutor:start - generated by ./tutor sync -->'
export const BLOCK_END = '<!-- tutor:end -->'
export function nextStep(course: Course, state: TopicState): string      // one sentence, see below
export function renderTopic(root: string, topic: string): Map<string, string>   // repo-relative path -> new content
export function sync(root: string, options?: { check?: boolean }): { changed: string[] }   // check: report, write nothing
```

What `renderTopic` produces for a topic that has a course file:
- `notes/<topic>/curriculum/learning-path.md`: block with a table `| # | Module | Goal | Evidence of completion | Status |`; then for each module that has lessons or reading, a `### <title>` with a lesson list (`- [x] [Title](../<note>)` when closed, `- [x] Title (planned|open|core done|depth done)` otherwise, linking the note only when the file exists) and a `Reading:` line of links; then `**Next:** <nextStep>`.
- `notes/<topic>/curriculum/learning-log.md`: block with `### Sessions` (`| Date | Agent | Session | Warm-up | Summary | Hand-off |`, newest first) and `### Lessons` (`| Closed | Lesson | Check-in |`).
- `notes/<topic>/curriculum/learner.md`: block with `### Open weak spots`, `### Resolved weak spots`, `### Shaky cards`, `### Missed check-in and exam answers`, `### Exams`, `### Open questions`; an empty section says `None.`.
- `notes/<topic>/README.md`: the frontmatter lines `focus:` and `next:` replaced. `focus` is `<current module title>: <its goal>`; `next` is `nextStep`. A course with no modules leaves both untouched.

`nextStep` wording, by topic-level state (the topic's own next step, ignoring other topics): `Finish lesson "<title>": <core|depth> session.` / `Check-in for lesson "<title>".` / `Exam for module "<title>": <lab|interview>.` / `Module entry for "<title>".` / `Lesson "<title>": core session.` / `Placement quiz and syllabus.` / `Course complete.`

Block handling: if the file is absent, create it with `# <Topic title> <page name>` and the block. If the markers are absent, append the block. Otherwise replace only what lies between the markers. Table cells have `|` escaped as `\|` and line breaks turned into spaces. Output depends only on files, never on the current time.

- [x] **Step 1: Write the failing tests** (`render.test.ts`)

```ts
test('sync writes the three pages and the README keys, then is idempotent', () => {
  const root = tempRepo()
  const first = sync(root).changed.sort()
  assert.deepEqual(first, ['notes/demo/README.md', 'notes/demo/curriculum/learner.md', 'notes/demo/curriculum/learning-log.md', 'notes/demo/curriculum/learning-path.md'])
  assert.deepEqual(sync(root).changed, [])
  const readme = readFileSync(path.join(root, 'notes/demo/README.md'), 'utf8')
  assert.match(readme, /^focus: Basics: /m); assert.match(readme, /^next: Lesson "[^"]+": core session\.$/m)
  assert.match(readme, /^concepts: Alpha, Beta$/m)          // other keys untouched
})
test('hand-written text around the block survives', () => {
  const root = tempRepo(); const file = path.join(root, 'notes/demo/curriculum/learning-path.md')
  mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, `# Path\n\nMine above.\n\n${BLOCK_START}\nold\n${BLOCK_END}\n\nMine below.\n`)
  sync(root); const text = readFileSync(file, 'utf8')
  assert.ok(text.includes('Mine above.') && text.includes('Mine below.') && !text.includes('\nold\n'))
})
test('check mode reports stale pages and writes nothing', () => {
  const root = tempRepo(); sync(root)
  appendEvent(root, { v: 1, at: '2026-12-04T10:00:00+00:00', by: 'codex', kind: 'lesson', topic: 'demo', lesson: 'm1/l2', action: 'opened' })
  const before = readFileSync(path.join(root, 'notes/demo/README.md'), 'utf8')
  assert.ok(sync(root, { check: true }).changed.includes('notes/demo/README.md'))
  assert.equal(readFileSync(path.join(root, 'notes/demo/README.md'), 'utf8'), before)
})
test('pipes and newlines in free text do not break tables', () => {
  const root = tempRepo()
  appendEvent(root, { v: 1, at: '2026-12-04T10:00:00+00:00', by: 'codex', kind: 'session-start', id: 's3', type: 'review' })
  appendEvent(root, { v: 1, at: '2026-12-04T10:20:00+00:00', by: 'codex', kind: 'session-end', id: 's3', summary: 'a | b\nc', handoff: 'd' })
  sync(root)
  const row = readFileSync(path.join(root, 'notes/demo/curriculum/learning-log.md'), 'utf8').split('\n').find((line) => line.includes('a \\| b c'))
  assert.ok(row); assert.equal(row!.split(/(?<!\\)\|/).length, 8)   // six cells
})
test('the same files come out in any time zone', () => { /* run sync with process.env.TZ = 'Asia/Tokyo' on a second copy; contents equal */ })
test('topics without a course are left alone', () => { /* notes/paused unchanged */ })
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement `render.ts`** and the command `sync [--check] [--stage]`. `--check` exits 1 and lists stale files; `--stage` runs `git add` on what it changed.
- [x] **Step 4: Run again.** Expected: PASS.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): generate learning path, log and learner pages"`

### Task 9: Repository check

**Files:**
- Create: `web/scripts/tutor/check.ts`
- Modify: `web/scripts/tutor/cli.ts` (command `check`), `Makefile` (target `tutor-check`)
- Test: `web/scripts/tutor/check.test.ts`

**Interfaces:**
- Produces: `interface Problem { level: 'error' | 'warning'; file?: string; message: string }` and `checkRepository(root: string): Problem[]`. The command prints one line per problem and exits 1 when any error exists.

Errors:
- the event log has a malformed line (message carries the line number);
- a course file fails `validateCourse`;
- an event names a topic, module or lesson that no course defines;
- a non-legacy `lesson closed` event has no earlier passing `check-in` for that lesson;
- a lesson that is not planned has no note file at its `note` path;
- a `.md` file under `notes/<topic>/lessons/` is not the `note` of any course lesson (only for topics with a course);
- a lesson note's frontmatter `lesson:` differs from its ref;
- any card in any note has an empty answer;
- a closed lesson's note lacks: an opening summary (a blockquote before the first `##` that does not start with `_Summary:`), three recall cards, two interview cards, a link that resolves to an existing file under the topic's `labs/` (under `labs/design/` when the lesson's evidence is `design`), or a link under `## Sources`;
- a closed lesson that is not legacy also lacks text under `### My prediction` or a data row in the `## Check-in` table;
- a generated page or README key is stale (`sync` in check mode).

Warning: a `review` event names a card that no note has.

- [x] **Step 1: Write the failing tests** (`check.test.ts`): one test per rule. Each copies the fixture, breaks exactly one thing, and asserts one error whose message matches the rule's key word. Plus:

```ts
test('the fixture is clean after sync', () => { const root = tempRepo(); sync(root); assert.deepEqual(checkRepository(root), []) })
test('a review of a card that no longer exists only warns', () => {
  const root = tempRepo(); sync(root)
  appendEvent(root, { v: 1, at: '2026-12-04T10:00:00+00:00', by: 'web', kind: 'review', card: 'notes/demo/concepts/alpha.md::gone', outcome: 'success' })
  assert.deepEqual(checkRepository(root).map((p) => p.level), ['warning'])
})
test('a broken log line fails the check with its line number', () => { /* message matches /line \d+/ */ })
test('a legacy lesson needs cards and a lab link but no prediction', () => { /* legacy closed event + note without My prediction => no error; remove the lab link => error */ })
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement `check.ts`** and the `check` command. Add `tutor-check: ## Validate courses, lessons, cards and generated pages` to the `Makefile`.
- [x] **Step 4: Run again.** Expected: PASS. `./tutor check` on the real repository fails with "has no reference answer" errors only; Phase 4 clears them.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): validate courses, lessons, cards and generated pages"`

### Task 10: Rulebook, protocol, templates and scaffolding

**Files:**
- Create: `AGENTS.md`, `CLAUDE.md`, `docs/tutor/protocol.md`, `docs/tutor/learner.md`
- Create: `notes/_template/lesson.md`, `notes/_template/curriculum/course.json`, `notes/_template/labs/README.md`
- Modify: `notes/_template/note.md`, `notes/_template/README.md`, `tools/notes.py` (`new_topic`), `.githooks/pre-commit`

**Interfaces:**
- Consumes: the command names in Tasks 7-9 and 11-13, and the step text of Task 7.
- Produces: `notes/_template/lesson.md` with placeholders `DATE`, `LESSON_REF` and `TITLE`, read by Task 12.

Content decisions:

`AGENTS.md`, at most 90 lines, in this order:
1. What this repository is, in three sentences.
2. Map: `notes/<topic>/` (concepts, lessons, labs, curriculum), `notes/progress.jsonl`, `leetcode/`, `web/`, `tools/`.
3. **Tutor trigger**, verbatim: "When the learner wants to learn, continue, review, be quizzed, take an exam or start a topic, run `./tutor brief` first and follow the steps it prints. Read `docs/tutor/protocol.md` once per session before teaching."
4. The eight conduct rules from the spec's Rulebook section, verbatim.
5. Bookkeeping rules: never edit `notes/progress.jsonl`, `curriculum/course.json`, or anything between the `tutor:start` and `tutor:end` markers by hand; use `./tutor`. Never reword an existing question bullet.
6. Commands for other work: `make help`, `make lint`, `make platform`, `make platform-test`, `make tutor-check`.
7. Git: one branch per lesson; `./tutor` creates branches and commits; never commit lesson content to `main` by hand.

`CLAUDE.md`: the single line `@AGENTS.md`.

`docs/tutor/protocol.md`: the session shape with its time boxes, proposal rules, warm-up rules, every session type with the Task 7 step text, pass rules, the note-writing split (who writes which section), the card format with one example, the evidence kinds, git flow including `./tutor lesson land`, and a command reference with one example invocation per command and the JSON shape of each `--file` argument.

`docs/tutor/learner.md`: goals (pass senior interviews; use the technology in production), session shape (20-40 minutes most days, in English), and an empty `## Background` section with a comment inviting the learner to fill it. State nothing else about the learner.

`notes/_template/lesson.md`:

```md
---
date: DATE
concepts:
lesson: LESSON_REF
---

# TITLE

> _Summary: the learner writes this at lesson close._

## Questions this answers

<!-- One bullet per question. The reference answer is a nested bullet under it. -->

## Core

### Scenario

### My prediction

### Experiment

### Results

### Why

## Depth

### Edge cases and failure modes

### In production

## Interview drills

<!-- One bullet per question. The reference answer is a nested bullet under it. -->

## Check-in

| Question | My answer | Grade | Correction |
| --- | --- | --- | --- |

## Sources
```

`notes/_template/note.md`: the "Questions this answers" bullet becomes a question with a nested answer bullet, placed inside an HTML comment so the template itself yields no card.

`notes/_template/curriculum/course.json`: `{ "v": 1, "topic": "TOPIC", "goal": "", "modules": [] }`.

`tools/notes.py new_topic`: besides the README, copy `curriculum/course.json` (replacing `TOPIC` with the slug) and `labs/README.md` into the new topic.

`.githooks/pre-commit`:

```sh
#!/bin/sh
# Installed by `make hooks`. Regenerates tutor pages, dates new notes, rebuilds
# each topic's note list and the root/LeetCode READMEs, and stages the results.
if command -v node >/dev/null 2>&1 &&
  node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)'; then
  ./tutor sync --stage || exit 1
else
  echo "tutor: Node 22.18+ not found; skipped ./tutor sync" >&2
fi
exec python3 tools/notes.py pre-commit
```

- [x] **Step 1: Write the files** to the decisions above.
- [x] **Step 2: Verify the scaffolding.** Run: `make topic NAME=zz-scaffold-check && ls notes/zz-scaffold-check/curriculum notes/zz-scaffold-check/labs && ./tutor brief | head -5 && rm -rf notes/zz-scaffold-check && make readme && git status --short`
Expected: `course.json` and `README.md` listed; the brief still prints; after removal and `make readme` the tree shows only this task's files.
- [x] **Step 3: Verify the template yields no card.** Run: `node -e "import('./web/scripts/repository-data.mjs').then(m=>{const fs=require('node:fs');for(const f of ['lesson','note'])console.log(f,m.extractCards(fs.readFileSync('notes/_template/'+f+'.md','utf8')).length)})"`
Expected: `lesson 0` and `note 0`.
- [x] **Step 4: Verify the hook.** Run: `sh .githooks/pre-commit && git status --short`. Expected: exit 0, no unexpected changes.
- [x] **Step 5: Run the standing checks** from Global Constraints.
- [x] **Step 6: Commit**: `git commit -m "docs(tutor): add the agent rulebook, protocol and lesson templates"`

---

## Phase 2: Recording commands

### Task 11: Sessions and reviews

**Files:**
- Create: `web/scripts/tutor/commands.ts`
- Modify: `web/scripts/tutor/cli.ts`, `web/scripts/tutor/git.ts`
- Test: `web/scripts/tutor/commands.test.ts`

**Interfaces:**
- Produces in `git.ts`: `commitAll(root: string, message: string, run?: Run): boolean` (stages `notes/`, `README.md`, `leetcode/README.md`, `docs/leetcode-languages.svg`; returns false when nothing is staged) and `push(root: string, run?: Run): boolean`.
- Produces in `commands.ts`:

```ts
export interface Context { root: string; now: Date; run: Run; git: boolean }   // git false: no git calls at all
export class CommandError extends Error {}                                      // the CLI prints its message and exits 1
export function sessionStart(ctx: Context, args: { by: Agent; type: SessionType; topic?: string; lesson?: string; module?: string }): string
export function sessionEnd(ctx: Context, args: { summary: string; handoff: string }): string
export function recordReview(ctx: Context, args: { card: string; outcome: Outcome; by?: Agent }): string
export function undoReview(ctx: Context, args: { card: string; reviewAt: string; by?: Agent }): string
export function openSession(events: readonly TutorEvent[]): SessionRecord | undefined   // the unclosed one, if any
```

Behaviour:
- `sessionStart`: session id is `timestamp(now)`. If a session is unclosed, first append its `session-end` with summary `(not closed)` and an empty hand-off. `--by` is required; `web` and `retrofit` are refused.
- `sessionEnd`: needs an open session, else `CommandError`. Appends the end event, runs `sync`, and when `ctx.git` commits with `docs(<topic>): <session type> session, <lesson title or "review">` (review sessions use scope `progress`) and pushes.
- `recordReview`: the card must exist in `collectCards`, else `CommandError` naming the three closest ids by shared prefix. `by` defaults to the open session's agent; with no open session and no `by` it is an error.
- `undoReview`: appends `review-undo`; naming a review that does not exist is a no-op that says so.
- CLI: `session start --by --type [--topic] [--lesson] [--module]`, `session end --summary --handoff`, `review <card> <outcome> [--by]`. `TUTOR_NO_GIT=1` sets `git: false`.

- [x] **Step 1: Write the failing tests** (`commands.test.ts`, with `ctx = { root: tempRepo(), now, run: noGit, git: false }`)

```ts
test('a session records start, reviews and end, then syncs', () => {
  sessionStart(ctx, { by: 'claude', type: 'review' })
  const card = collectCards(ctx.root).cards[0]!.id
  recordReview(ctx, { card, outcome: 'success' })
  sessionEnd(ctx, { summary: 'Reviewed.', handoff: 'Nothing.' })
  const last = sessions(readEvents(ctx.root).events).at(-1)!
  assert.deepEqual([last.by, last.type, last.closed, last.warmup], ['claude', 'review', true, { asked: 1, success: 1 }])
  assert.deepEqual(sync(ctx.root, { check: true }).changed, [])
})
test('starting over an unclosed session closes the old one as not closed', () => {
  sessionStart(ctx, { by: 'codex', type: 'review' }); sessionStart({ ...ctx, now: later }, { by: 'claude', type: 'review' })
  const [, , old, fresh] = sessions(readEvents(ctx.root).events)
  assert.equal(old!.summary, '(not closed)'); assert.equal(old!.closed, true); assert.equal(fresh!.closed, false)
})
test('an unknown card is refused with suggestions', () => { assert.throws(() => recordReview(ctx, { card: 'notes/demo/concepts/alpha.md::nope', outcome: 'success', by: 'claude' }), /notes\/demo\/concepts\/alpha\.md::/) })
test('a review outside a session needs --by', () => { assert.throws(() => recordReview(ctx, { card, outcome: 'success' }), CommandError) })
test('ending with no open session is an error', () => {})
test('undoing a review that does not exist changes nothing', () => {})
test('with git on, session end commits and pushes through the runner', () => { /* recording Run: expect git add, git commit -m "docs(progress): review session, review", git push */ })
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement** `commands.ts`, the git helpers and the CLI wiring.
- [x] **Step 4: Run again.** Expected: PASS.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): record sessions and reviews"`

### Task 12: Lesson lifecycle and git flow

**Files:**
- Modify: `web/scripts/tutor/commands.ts`, `web/scripts/tutor/git.ts`, `web/scripts/tutor/cli.ts`
- Test: `web/scripts/tutor/lesson.test.ts`

**Interfaces:**
- Consumes: `notes/_template/lesson.md` (Task 10); `checkRepository` (Task 9).
- Produces in `commands.ts`:

```ts
export function lessonOpen(ctx: Context, args: { topic: string; ref: string }): string
export function lessonPhase(ctx: Context, args: { phase: 'core' | 'depth' }): string
export function checkIn(ctx: Context, args: { results: CheckInResult[] }): string
export function lessonClose(ctx: Context): string
export function lessonLand(ctx: Context): string
export function lessonAbandon(ctx: Context): string
export function lessonBranch(topic: string, ref: string): string   // lesson/<topic>-<lesson id>
```

Behaviour:
- `lessonOpen`: the lesson must be planned; no other lesson may be open in any topic; the current branch must not be an unmerged lesson branch. With git: `git switch main`, `git pull --ff-only` (a failure warns and continues), `git switch -c <branch>`. Creates the note from the template when the file is absent (`DATE` is today, `LESSON_REF` the ref, `TITLE` the lesson title) and appends `lesson opened`.
- `lessonPhase`: `core` needs status open; `depth` needs core done.
- `checkIn`: needs depth done; computes `pass` with `checkInPasses`; four to six results required.
- `lessonClose`: needs depth done and a passing latest check-in; the lesson's note must produce no error from `checkRepository` once the `closed` event is considered. On failure it lists the problems and appends nothing. On success: append `closed`, sync, commit, push, `gh pr create --fill --base main`, then `lessonLand`.
- `lessonLand`: `gh pr checks --watch --fail-fast`; on success `gh pr merge --squash --delete-branch`, `git switch main`, `git pull --ff-only`. If checks fail or `gh` is missing, it says what to do and leaves the branch.
- `lessonAbandon`: appends `abandoned`, commits on the branch, then on `main` takes `notes/progress.jsonl` from the branch (`git checkout <branch> -- notes/progress.jsonl`), syncs, commits `chore(progress): abandon lesson <ref>` and pushes. The branch stays.
- CLI: `lesson open <topic> <ref>`, `lesson phase <core|depth>`, `checkin --file <path>|--json <text>`, `lesson close`, `lesson land`, `lesson abandon`.

- [x] **Step 1: Write the failing tests** (`lesson.test.ts`)

```ts
test('a full lesson: open, core, depth, check-in, close', () => {
  lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' })
  assert.ok(existsSync(path.join(ctx.root, 'notes/demo/lessons/m1/l2.md')))
  lessonPhase(ctx, { phase: 'core' }); lessonPhase(ctx, { phase: 'depth' })
  checkIn(ctx, { results: fourCorrect })
  writeFileSync(path.join(ctx.root, 'notes/demo/lessons/m1/l2.md'), completeNote('m1/l2'))   // helper: valid lesson note
  lessonClose(ctx)
  assert.equal(topicState(loadCourse(ctx.root, 'demo')!, readEvents(ctx.root).events).modules[0]!.status, 'awaiting-exam')
})
test('transitions out of order are refused', () => {
  assert.throws(() => lessonPhase(ctx, { phase: 'core' }), /no lesson is open/i)
  lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' })
  assert.throws(() => lessonPhase(ctx, { phase: 'depth' }), /core/)
  assert.throws(() => lessonOpen(ctx, { topic: 'demo', ref: 'm1/l2' }), /already open/)
  assert.throws(() => checkIn(ctx, { results: fourCorrect }), /depth/)
})
test('close is refused without a passing check-in', () => {})
test('close is refused while the note is incomplete, and names what is missing', () => { /* template note left as is => message includes "summary" and "recall" */ })
test('a failed check-in is recorded and close stays refused', () => {})
test('abandon returns the lesson to planned', () => {})
test('git flow runs the expected commands', () => {
  /* recording Run with git: true: open => switch main, pull --ff-only, switch -c lesson/demo-l2;
     close => add, commit, push, gh pr create, gh pr checks, gh pr merge --squash --delete-branch, switch main, pull */
})
test('land leaves the branch when checks fail', () => { /* runner returns code 1 for `gh pr checks` => no merge call; message names ./tutor lesson land */ })
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Run again.** Expected: PASS.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): run the lesson lifecycle and its git flow"`

### Task 13: Weak spots, questions, exams, placement and course edits

**Files:**
- Modify: `web/scripts/tutor/commands.ts`, `web/scripts/tutor/cli.ts`
- Test: `web/scripts/tutor/records.test.ts`

**Interfaces:**
- Produces:

```ts
export function weakOpen(ctx: Context, args: { topic: string; concept: string; card: string; origin: WeakOrigin; statement: string }): string   // returns the new id
export function weakResolve(ctx: Context, args: { id: string; reason?: string }): string
export function questionOpen(ctx: Context, args: { topic: string; text: string }): string
export function questionAnswer(ctx: Context, args: { id: string; answer?: string }): string
export function recordExam(ctx: Context, args: { topic: string; module: string; part: 'lab' | 'interview'; pass?: boolean; scores?: ExamScore[]; notes?: string }): string
export function recordPlacement(ctx: Context, args: { topic: string; module?: string; results: PlacementResult[]; placedOut: string[] }): string
export function courseInit(ctx: Context, args: { topic: string; course: unknown }): string
export function courseAddLessons(ctx: Context, args: { topic: string; module: string; lessons: unknown }): string
```

Behaviour:
- Ids are `ws-<YYYYMMDD>-<n>` and `q-<YYYYMMDD>-<n>`, `n` counting that day's ids of the kind from 1.
- `weakOpen`: the card must exist; the concept must be one the topic README lists.
- `recordExam`: the module must be awaiting its exam. The lab part needs `pass`. The interview part needs five or six `scores` and computes `pass` with `interviewPasses`.
- `recordPlacement`: every `placedOut` module must exist. With `module` set (a module entry session), the list must be `[]` or `[module]`, and placing the module out requires at least three results, all `correct`. Without `module` (the topic placement quiz), the list is the tutor's proposal that the learner approved, and no result rule applies.
- `courseInit`: refuses to overwrite a course that already has modules; validates with `validateCourse`; saves; syncs.
- `courseAddLessons`: each lesson needs `id`, `title`, `idea`, `evidence`; `note` defaults to `defaultNotePath`; three to six lessons when the module has none; validates the whole course before saving.
- CLI: `weak open --topic --concept --card --origin --statement`, `weak resolve <id> [--reason]`, `question open --topic --text`, `question answer <id> [--answer]`, `exam --topic --module --part (--pass|--fail|--file <scores.json>) [--notes]`, `placement --topic [--module] --file <results.json> [--placed-out a,b]`, `course init <topic> --file`, `course add-lessons <topic> <module> --file`.

- [x] **Step 1: Write the failing tests** (`records.test.ts`): one test per function for the accepted case and one for each refusal named above. Include:

```ts
test('an interview exam computes its own pass', () => {
  /* close m1/l2 first so m1 awaits its exam */
  recordExam(ctx, { topic: 'demo', module: 'm1', part: 'lab', pass: true })
  recordExam(ctx, { topic: 'demo', module: 'm1', part: 'interview', scores: fiveQuestionsAllThrees })
  assert.equal(topicState(loadCourse(ctx.root, 'demo')!, readEvents(ctx.root).events).modules[0]!.status, 'complete')
})
test('module entry: placing out needs every answer correct', () => {
  assert.throws(() => recordPlacement(ctx, { topic: 'demo', module: 'm2', results: [{ question: 'q', grade: 'partial' }], placedOut: ['m2'] }), /correct/)
})
test('adding lessons to an empty module needs three to six', () => {})
test('weak spot ids count per day', () => { /* two opens on one day => ws-20261203-1, ws-20261203-2 */ })
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Run again.** Expected: PASS.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): record weak spots, questions, exams and placement"`

### Task 14: End-to-end run through the CLI

**Files:**
- Test: `web/scripts/tutor/e2e.test.ts`
- Modify: `docs/tutor/protocol.md` (only if a command changed shape while implementing Tasks 11-13)

**Interfaces:**
- Consumes: `main` (Task 1) with `TUTOR_ROOT` and `TUTOR_NO_GIT=1`.

- [x] **Step 1: Write the test.** One test drives `main([...])` only, the way an agent would: `brief` (expects core for `m1/l2`); `session start`; two `review` calls; `lesson open`; `lesson phase core`; `session end`; a second session with `lesson phase depth`, `checkin --file`, a complete note written to disk, `lesson close`, `session end`; `brief` (expects exam, lab); `exam` lab and interview; `brief` (expects module-entry for `m2`); `placement` with one partial answer; `course add-lessons` with three lessons; `brief` (expects core for the first new lesson); `check` (expects exit 0). Every call must return 0 and the three brief expectations must hold.
- [x] **Step 2: Run it.** Run: `cd web && TZ=UTC node --test scripts/tutor/e2e.test.ts`. Fix whatever it exposes in the commands, not in the test.
- [x] **Step 3: Check the protocol against the tool.** Run every example invocation in the command reference of `docs/tutor/protocol.md` against a `tempRepo()` copy (`TUTOR_ROOT=<copy> TUTOR_NO_GIT=1 ./tutor …`). Fix the document where they differ.
- [x] **Step 4: Run the standing checks.**
- [x] **Step 5: Commit**: `git commit -m "test(tutor): cover a full course cycle through the CLI"`

---

## Phase 3: Card answers in the app

### Task 15: Reveal the answer on the Review page

**Files:**
- Modify: `web/src/pages/review/QuestionRunner.tsx`, `web/src/styles/global.css`
- Test: `web/src/pages/ReviewPage.test.tsx`

**Interfaces:**
- Consumes: `QuizCard.kind` and `QuizCard.answer` (Task 5).

Behaviour: under the question, a `Show answer` button (`aria-expanded`, `aria-controls="quiz-answer"`) reveals the reference answer as text with line breaks kept. A card with an empty answer shows no such button. `Show note` stays. The meta line gains a badge reading `Interview` for interview cards. Moving to the next card hides the answer again.

- [x] **Step 1: Write the failing tests** (in `ReviewPage.test.tsx`, following its existing setup)

```tsx
it('reveals the reference answer before grading', async () => {
  // render the Review page with a snapshot stub whose first card has answer 'Reference text'
  expect(screen.queryByText('Reference text')).not.toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Show answer' }))
  expect(screen.getByText('Reference text')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Got it' }))
  expect(screen.getByRole('button', { name: 'Show answer' })).toHaveAttribute('aria-expanded', 'false')
})
it('labels interview cards and omits the button when there is no answer', async () => {})
```

- [x] **Step 2: Run and see them fail.** Run: `yarn --cwd web test --run src/pages/ReviewPage.test.tsx`.
- [x] **Step 3: Implement** in `QuestionRunner.tsx`, with a `.quiz-answer` rule in `global.css` built from existing tokens.
- [x] **Step 4: Verify.** Run: `yarn --cwd web run check && yarn --cwd web test --run`. Expected: PASS, including the axe test for the Review route.
- [x] **Step 5: Commit**: `git commit -m "feat(review): reveal a reference answer on question cards"`

---

## Phase 4: Content retrofit

Rules for every task in this phase:
- Never reword a question bullet. Add the answer as a nested bullet of one to three sentences.
- Use only what the note says. If the note lacks the answer, take it from a source the note lists, and add that card to a list in the commit body headed `Answered from sources:`.
- After each task: `./tutor sync && yarn --cwd web run generate:data && yarn --cwd web run test:scripts`.

### Task 16: ClickHouse course outline and history

**Files:**
- Create: `notes/clickhouse/curriculum/course.json`, `notes/progress.jsonl`
- Modify: `notes/clickhouse/curriculum/learning-path.md`, `notes/clickhouse/curriculum/learning-log.md`, `notes/clickhouse/README.md`
- Create (generated): `notes/clickhouse/curriculum/learner.md`

- [x] **Step 1: Write `course.json`.** Ten modules with ids `00-environment-and-sql`, `01-types-ingestion-time`, `02-mergetree-model`, `03-schema-and-key-design`, `04-query-performance`, `05-analytical-sql`, `06-transformations-and-lifecycle`, `07-operations`, `08-distributed`, `09-capstone`. Titles, goals and evidence come verbatim from the "Course sequence" table. `reading` comes from "Existing material mapped to the path". Lessons: module 03 gets `ordering-key-tradeoffs` (note `lessons/01-schema-design/ordering-key-tradeoffs.md`). Module 04 gets `projections`, `materialized-view-serving-table` (both under `lessons/02-multiple-read-paths/`), `data-skipping-indexes`, `skip-index-granularity` (both under `lessons/03-query-performance/`) and a new `skip-index-types` (title "Skip-index types for different predicate shapes", note `lessons/04-query-performance/skip-index-types.md`). All evidence kinds are `sql`. Other modules have no lessons.
- [x] **Step 2: Write `notes/progress.jsonl`.** By `retrofit`, timestamps at `T12:00:00+00:00`: for each of the five finished lessons a `lesson opened` and a `lesson closed` event with `legacy: true`, on 2026-12-05 for the first three and 2026-12-09 for the two skip-index lessons; then three `question opened` events (`q-20261209-1` to `-3`) for the items under "Open questions carried forward".
- [x] **Step 3: Trim the hand-written pages.** In `learning-path.md` delete the "Course sequence" table, "Existing material mapped to the path" and "Our next lesson"; keep "Guiding model", "How we will keep this current" and "Source baseline". In `learning-log.md` delete "Current position", both lesson history tables, the template and the open questions; keep "Foundations covered before the structured path". In `notes/clickhouse/README.md` replace the four-step list under "Learning path and record" with one sentence pointing to `AGENTS.md` and `docs/tutor/protocol.md`.
- [x] **Step 4: Generate.** Run: `./tutor sync && ./tutor brief | head -12`
Expected: the brief proposes `exam` for module "Schema and key design", part lab. The README `next:` reads `Exam for module "Schema and key design": lab.`
- [x] **Step 5: Commit**: `git commit -m "docs(clickhouse): move the course to a generated outline and event log"`

### Task 17: ClickHouse lesson notes

**Files:**
- Modify: the five notes under `notes/clickhouse/lessons/`

For each note: add `lesson: <ref>` and `legacy: true` to the frontmatter; reorganise into the Task 10 sections without dropping content (existing "Prediction" or "Hypothesis" text goes under "My prediction", "Experiment", "Results" and explanations under their headings, depth material under "Depth"); write at least three recall cards and two interview cards with answers drawn from the note; rebuild the "Check-in" table from the recorded answers, reconstructing each question from its answer, leaving "My answer" as `not recorded` and putting the recorded text under "Correction". Keep every existing link working.

- [x] **Step 1: Rewrite the five notes.**
- [x] **Step 2: Verify.** Run: `./tutor sync && ./tutor check 2>&1 | grep -c 'notes/clickhouse/lessons' ; yarn --cwd web run generate:data`
Expected: `0`, and the generator reports no broken link.
- [x] **Step 3: Commit**: `git commit -m "docs(clickhouse): bring the five lessons to the lesson format with cards"`

### Task 18: Reference answers for ClickHouse and Ethereum concept notes

**Files:**
- Modify: the six notes under `notes/clickhouse/concepts/`, and `notes/ethereum/ethereum-basics.md` (26 questions)

- [x] **Step 1: Add a nested answer under every question bullet.**
- [x] **Step 2: Verify.** Run: `./tutor check 2>&1 | grep -E 'notes/(clickhouse/concepts|ethereum)' | grep -c 'reference answer'`. Expected: `0`.
- [x] **Step 3: Verify no question changed.** Run: `git diff -U0 -- notes/clickhouse/concepts notes/ethereum | grep -E '^-[-*] ' | wc -l`. Expected: `0`.
- [x] **Step 4: Commit**: `git commit -m "docs(notes): add reference answers to ClickHouse and Ethereum questions"`

### Task 19: Go notes: answers and interview drills

**Files:**
- Modify: the 18 notes in `notes/go/` (104 questions, 18 drill sections)

Drill conversion: `- _"Question?"_ → answer. See [link](#anchor).` becomes a top-level bullet `Question?` (the quoted text, without quotes or italics) with a nested bullet `Answer. See [link](#anchor).` A drill that is a statement, such as "We pool buffers with `sync.Pool` and memory still grows.", keeps its text unchanged.

- [x] **Step 1: Convert and answer, six notes at a time** (alphabetical thirds; the three batches may run in parallel since no file is shared).
- [x] **Step 2: Verify.** Run: `./tutor check 2>&1 | grep -c 'notes/go'`. Expected: `0`. Run: `git diff -U0 -- notes/go | grep -E '^-[-*] ' | grep -v '_"' | wc -l`. Expected: `0` (only drill lines were replaced).
- [x] **Step 3: Verify the anchors.** Run: `yarn --cwd web run generate:data`. Expected: no broken link or heading.
- [x] **Step 4: Commit**: `git commit -m "docs(go): add reference answers and turn interview drills into cards"`

### Task 20: Go and Ethereum course outlines

**Files:**
- Create: `notes/go/curriculum/course.json`, `notes/ethereum/curriculum/course.json`
- Modify: `notes/go/README.md`, `notes/ethereum/README.md` (a short "Course" section linking the curriculum pages)
- Create (generated): the three curriculum pages for each topic

- [x] **Step 1: Write the Go outline.** Modules with no lessons: `01-concurrency-foundations`, `02-synchronization-internals`, `03-data-representation`, `04-memory-and-performance`, `05-failure-modes`, `06-production-diagnostics`. `reading` lists the notes of the matching row of the README's reading-path table; module 06 has none and its goal is the README's `next` ("Add pprof and runtime/trace workflows").
- [x] **Step 2: Write the Ethereum outline.** Six modules from the README's learning path, in order, with no lessons. The first lists `ethereum-basics.md` as reading.
- [x] **Step 3: Generate and check the whole repository.** Run: `./tutor sync && ./tutor check && make readme && git status --short`
Expected: `./tutor check` exits 0 with no error. The root README table shows generated `focus` and `next` for all three topics.
- [x] **Step 4: Run the standing checks and the browser tests.** Run: `yarn --cwd web run generate:data && yarn --cwd web run check && yarn --cwd web test --run && yarn --cwd web run test:scripts && make platform-e2e`.
- [x] **Step 5: Commit**: `git commit -m "docs(notes): add Go and Ethereum course outlines"`

---

## Phase 5: Local API

### Task 21: Platform state and the HTTP handler

**Files:**
- Create: `web/src/data/tutor-types.ts`, `web/scripts/tutor/platform.ts`, `web/scripts/tutor/api.ts`
- Test: `web/scripts/tutor/api.test.ts`

**Interfaces:**
- Produces in `tutor-types.ts` (types only, no imports of runtime code):

```ts
export type TutorLessonStatus = 'planned' | 'open' | 'core-done' | 'depth-done' | 'closed'
export type TutorModuleStatus = 'planned' | 'in-progress' | 'awaiting-exam' | 'complete' | 'placed-out'
export interface TutorLesson { ref: string; title: string; idea: string; status: TutorLessonStatus; legacy: boolean; noteSlug?: string }
export interface TutorReading { path: string; title: string; noteSlug: string }
export interface TutorModule { id: string; title: string; goal: string; evidence: string; status: TutorModuleStatus; examLab: boolean; examInterview: boolean; reading: TutorReading[]; lessons: TutorLesson[] }
export interface TutorCourse { topic: string; title: string; goal: string; next: string; modules: TutorModule[] }
export interface TutorReview { cardId: string; reviewedAt: string; outcome: 'success' | 'needs-review' }
export interface TutorWeakSpot { id: string; topic: string; concept: string; statement: string; origin: string; card: string; openedDay: string; resolvedDay?: string }
export interface TutorMissedAnswer { topic: string; lesson?: string; module?: string; question: string; grade: string; day: string; source: 'check-in' | 'exam' }
export interface TutorStaleConcept { topic: string; concept: string; lastDay: string | null }
export interface TutorSession { id: string; by: string; type: string; topic?: string; lesson?: string; module?: string; day: string; minutes?: number; summary?: string; handoff?: string; closed: boolean; warmup: { asked: number; success: number }; result?: string }
export interface TutorProposal { type: string; topic?: string; lesson?: string; module?: string; part?: string; title: string; reason: string }
export interface TutorState { proposal: TutorProposal; dueCount: number; reviews: TutorReview[]; courses: TutorCourse[]; weakSpots: TutorWeakSpot[]; shakyCards: string[]; missedAnswers: TutorMissedAnswer[]; staleConcepts: TutorStaleConcept[]; questions: { id: string; topic: string; text: string; openedDay: string }[]; sessions: TutorSession[]; logProblems: string[] }
```

- Produces in `platform.ts`: `platformState(root: string, now: Date): TutorState`. `STALE_AFTER_DAYS = 30`: a concept that has cards is stale when neither a review of one of its cards nor a closed lesson covering it falls within 30 days. `TutorSession.result` is `check-in passed`, `check-in failed`, `exam lab passed` and so on, taken from events between the session's start and end.
- Produces in `api.ts`: `createTutorApi(options: { root: string; now?: () => Date }): (req: IncomingMessage, res: ServerResponse, next: () => void) => void`. Routes, relative to where it is mounted:
  - `GET /state` returns `TutorState`.
  - `POST /reviews` with `{ card, outcome }` appends a `review` by `web`, answers `{ at }`.
  - `POST /reviews/undo` with `{ card, at }` appends `review-undo`.
  - `POST /reviews/import` with `{ reviews: TutorReview[] }` appends each review not already present. Presence is compared by card and by instant (`Date.parse`), so `…Z` and offset forms of one moment match. Timestamps are rewritten with `timestamp()`. Unknown cards are skipped. Answers `{ imported, skipped }`.
  - Anything else calls `next()`.
- Write rules: only `POST`; `Content-Type` must be `application/json` (else 415); an `Origin` header, when present, must have the same host as the `Host` header (else 403); body limit 1 MiB (else 413); invalid JSON or fields give 400 with `{ error }`.

- [x] **Step 1: Write the failing tests** (`api.test.ts`; start `http.createServer` on port 0 with the handler and a 404 `next`)

```ts
test('state carries courses, reviews, proposal and timeline', async () => {
  const state = await get('/state')
  assert.equal(state.courses[0].topic, 'demo'); assert.equal(state.courses[0].modules[0].lessons[0].status, 'closed')
  assert.equal(state.proposal.type, 'core'); assert.equal(state.reviews.length, 2); assert.equal(state.sessions.length, 2)
})
test('posting a review appends one event by web', async () => {
  const before = readEvents(root).events.length
  const { at } = await post('/reviews', { card: firstCard, outcome: 'success' })
  const events = readEvents(root).events; assert.equal(events.length, before + 1)
  assert.deepEqual([events.at(-1)!.by, events.at(-1)!.kind, events.at(-1)!.at], ['web', 'review', at])
})
test('undo voids that review', async () => { /* reviews length returns to its earlier value in /state */ })
test('import skips reviews already in the log and unknown cards', async () => {
  /* the fixture's 2026-12-02 review given as 2026-12-02T…Z => skipped; one new => imported 1; an unknown card => skipped */
})
test('cross-origin and non-JSON writes are refused', async () => {
  assert.equal((await raw('POST', '/reviews', '{}', { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await raw('POST', '/reviews', '{}', { 'content-type': 'application/json', origin: 'https://evil.example' })).status, 403)
})
test('a bad body is a 400, an unknown card too', async () => {})
test('unknown paths fall through', async () => { /* 404 from next */ })
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement** `tutor-types.ts`, `platform.ts` and `api.ts`.
- [x] **Step 4: Run again.** Expected: PASS. Then `yarn --cwd web run check`.
- [x] **Step 5: Commit**: `git commit -m "feat(tutor): serve platform state and reviews over a local API"`

### Task 22: Dev-server wiring and build scope

**Files:**
- Create: `web/scripts/tutor/vite-plugin.ts`, `web/src/lib/scope.ts`
- Modify: `web/vite.config.ts`, `web/src/vite-env.d.ts` (create if absent)
- Test: `web/scripts/tutor/vite-plugin.test.ts`

**Interfaces:**
- Produces: `tutorPlugin(options?: { root?: string }): Plugin` with `name: 'compscie-tutor'` and `apply: 'serve'`. In `configureServer` it mounts `createTutorApi` at `<base>api/tutor` and watches `<root>/notes`; a change to any file there other than `progress.jsonl` runs `node scripts/generate-repository-data.mjs` once per 300 ms burst. `root` defaults to `repoRoot()`.
- Produces: `export const APP_SCOPE: 'full' | 'leetcode'` in `scope.ts`, `'leetcode'` exactly when `import.meta.env.VITE_APP_SCOPE === 'leetcode'`; and `export const TUTOR_API = \`${import.meta.env.BASE_URL}api/tutor\``.

- [x] **Step 1: Write the failing test** (`vite-plugin.test.ts`)

```ts
test('the plugin is dev-only and mounts the API under the base path', async () => {
  const plugin = tutorPlugin({ root: tempRepo() })
  assert.equal(plugin.apply, 'serve')
  const mounted: [string, unknown][] = []
  const server = { config: { base: '/compscie/' }, middlewares: { use: (route: string, handler: unknown) => mounted.push([route, handler]) }, watcher: { add() {}, on() {} } }
  await (plugin.configureServer as (s: unknown) => unknown)(server)
  assert.equal(mounted[0]?.[0], '/compscie/api/tutor')
})
```

- [x] **Step 2: Run and see it fail.**
- [x] **Step 3: Implement** the plugin, `scope.ts`, and add `tutorPlugin()` to `vite.config.ts`.
- [x] **Step 4: Verify by hand.** Run: `TUTOR_ROOT=$(mktemp -d) sh -c 'cp -R web/scripts/tutor/fixtures/repo/. "$TUTOR_ROOT" && (yarn --cwd web run dev --port 5199 >/dev/null 2>&1 & echo $! > /tmp/tutor-dev.pid) && sleep 6 && curl -s localhost:5199/compscie/api/tutor/state | head -c 120; kill $(cat /tmp/tutor-dev.pid)'`
Expected: JSON starting with `{"proposal":`.
- [x] **Step 5: Run the standing checks, then commit**: `git commit -m "feat(platform): mount the tutor API on the dev server"`

### Task 23: Repository-backed reviews in the app

**Files:**
- Create: `web/src/data/tutor.ts`, `web/src/state/tutor-state.tsx`
- Modify: `web/src/App.tsx`, `web/src/components/AppShell.tsx`, `web/src/pages/ReviewPage.tsx`, `web/src/pages/review/QuestionRunner.tsx`, `web/src/pages/TodayPage.tsx`, `web/src/pages/today/ReviewCard.tsx`, `web/src/state/learning-state.tsx`, `web/src/domain/personal-types.ts`, `web/src/state/backup.ts`, `web/src/components/SettingsDialog.tsx`, `web/src/test/fixtures.ts`
- Test: `web/src/state/tutor-state.test.tsx`, updates to `ReviewPage.test.tsx`, `TodayPage.test.tsx`, `App.test.tsx`, `a11y.test.tsx`, `SettingsDialog.test.tsx`, `backup.test.ts`, `learning-state.test.tsx`

**Interfaces:**
- Produces in `tutor.ts`: `fetchTutorState(): Promise<TutorState>`, `postReview(card: string, outcome: SolveOutcome): Promise<{ at: string }>`, `undoReview(card: string, at: string): Promise<void>`, `importReviews(reviews: readonly TutorReview[]): Promise<{ imported: number; skipped: number }>`. Each rejects on a non-2xx answer.
- Produces in `tutor-state.tsx`:

```ts
export type TutorStatus = 'loading' | 'ready' | 'unavailable'
export interface TutorContextValue { status: TutorStatus; state: TutorState | null; reviews: readonly CardReview[]; recordReview(cardId: string, outcome: SolveOutcome): Promise<string | null>; undoReview(cardId: string, at: string): Promise<void>; refresh(): Promise<void> }
export function TutorProvider(props: PropsWithChildren): JSX.Element
export function useTutor(): TutorContextValue
```

Behaviour:
- `TutorProvider` is mounted in `App.tsx` only when `APP_SCOPE === 'full'`. Outside a provider `useTutor()` returns `{ status: 'unavailable', state: null, reviews: [] }` with no-op actions.
- It fetches the state on mount and again when the window regains focus. `recordReview` posts, then appends the review locally and resolves to the timestamp; on failure it resolves to `null` and sets `unavailable`.
- `QuestionRunner`, `ReviewPage`, `AppShell` and `ReviewCard` take reviews from `useTutor().reviews` instead of `state.cardReviews`.
- When `status` is `unavailable`, the note-questions card shows: "Note questions need the local platform. Start it with `make platform`." Problem reviews keep working.
- Migration: once per load, when `status` is `ready` and `state.cardReviews` is not empty, call `importReviews`; on success dispatch the new action `{ type: 'cardReviewsMigrated' }`, which empties the list. The `cardReviewed` and `cardReviewUndone` actions are removed.
- `createBackup` omits `cardReviews` when it is empty. Importing an old backup that has them keeps them in state, which triggers the migration.
- The Settings summary line about question answers is removed. The footer text becomes "Tasks and LeetCode sessions stay in this browser".

- [x] **Step 1: Write the failing tests**

```tsx
// tutor-state.test.tsx — vi.stubGlobal('fetch', …) serving a TutorState fixture
it('loads reviews from the API', async () => { /* status loading → ready; reviews length matches */ })
it('recording a review posts it and adds it locally', async () => { /* fetch called with POST …/reviews and JSON body; reviews grows by one */ })
it('is unavailable when the API fails, and says how to start it', async () => {
  // fetch rejects → render ReviewPage → the notice text with `make platform` is shown, the problems section still renders
})
it('migrates browser reviews once, then clears them', async () => {
  // localStorage seeded with two cardReviews → POST …/reviews/import with both → stored state has cardReviews: []
})
it('without a provider, pages render with no reviews and no crash', () => {})
```

Update the existing page tests to wrap pages in `TutorProvider` with a stubbed fetch, or to assert the unavailable notice.

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Verify.** Run: `yarn --cwd web run check && yarn --cwd web test --run`. Then by hand: `make platform`, grade one question, and see one new `"by":"web"` line in `git diff notes/progress.jsonl`; undo it with the toast and see the `review-undo` line; `git checkout notes/progress.jsonl`.
- [x] **Step 5: Commit**: `git commit -m "feat(review): keep note reviews in the repository event log"`

---

## Phase 6: Views

Shared rules: every new page uses `usePageTitle`, `PageHeader` and existing card classes; states for loading, unavailable (the Task 23 notice) and empty; a Vitest file; an entry in `a11y.test.tsx`.

### Task 24: Courses

**Files:**
- Create: `web/src/pages/CoursesPage.tsx`, `web/src/pages/CoursePage.tsx`, `web/src/pages/courses/ModuleList.tsx`
- Modify: `web/src/App.tsx` (routes `/courses`, `/courses/:topic`), `web/src/components/AppShell.tsx` (nav item `Courses`, icon `book`), `web/src/domain/search.ts` (`PAGE_ITEMS`), `web/src/pages/map/TopicCard.tsx` (link "Course" when the topic has one), `web/src/styles/global.css`
- Test: `web/src/pages/CoursesPage.test.tsx`

Behaviour:
- `/courses`: one card per course: title, goal, a progress line (`<complete or placed out> of <n> modules`), the `next` sentence, and a link to the course.
- `/courses/:topic`: modules in order. Each shows its status badge (`Planned`, `In progress`, `Awaiting exam`, `Complete`, `Placed out`), goal, evidence, exam marks for lab and interview, lessons with status and a link to `/notes/<topic>/<noteSlug>` when `noteSlug` is set, and reading links. An unknown topic renders the not-found page.

- [x] **Step 1: Write the failing tests**

```tsx
it('lists each course with progress and its next step', async () => { /* fixture: "0 of 2 modules", next sentence shown, link to /courses/demo */ })
it('shows modules, lesson status and note links', async () => { /* closed lesson links to /notes/demo/l1; m2 shows "Planned" and "No lessons yet" */ })
it('an unknown topic is not found', async () => {})
it('shows the start notice when the API is unavailable', async () => {})
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Verify.** Run: `yarn --cwd web run check && yarn --cwd web test --run`.
- [x] **Step 5: Commit**: `git commit -m "feat(platform): add the course view"`

### Task 25: Progress: weak spots and session timeline

**Files:**
- Create: `web/src/pages/ProgressPage.tsx`, `web/src/pages/progress/WeakSpots.tsx`, `web/src/pages/progress/Timeline.tsx`
- Modify: `web/src/App.tsx` (route `/progress`), `web/src/components/AppShell.tsx` (nav item `Progress`, icon `chart`; add the icon to `Icon.tsx` if absent), `web/src/domain/search.ts`, `web/src/styles/global.css`
- Test: `web/src/pages/ProgressPage.test.tsx`

Behaviour:
- **Weak spots**, grouped by topic then concept: open weak spots (statement, origin, opened day, a link to the card's note); shaky cards (question text looked up in the snapshot, link to the note); missed check-in and exam answers (question, grade, day); stale concepts ("no lesson or review for 30+ days"). A topic with nothing to show is omitted. With nothing at all: "No weak spots recorded."
- **Timeline**, newest first: day, agent, session type, topic and lesson title, minutes, warm-up score as `3/4`, result, and the hand-off note. An unclosed session is labelled "Not closed".
- The navigation holds six items. At 360px it must not overflow; reuse the existing icon-only narrow layout.

- [x] **Step 1: Write the failing tests**

```tsx
it('groups weak spots by topic and concept', async () => {})
it('lists shaky cards by their question text', async () => {})
it('shows sessions newest first with warm-up score and hand-off', async () => {})
it('says so when there is nothing to show', async () => {})
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Verify.** Run: `yarn --cwd web run check && yarn --cwd web test --run`.
- [x] **Step 5: Commit**: `git commit -m "feat(platform): add weak spots and the session timeline"`

### Task 26: Today shows the tutor's proposal

**Files:**
- Create: `web/src/pages/today/ProposalCard.tsx`
- Modify: `web/src/pages/TodayPage.tsx`, `web/src/styles/global.css`
- Test: `web/src/pages/TodayPage.test.tsx`

Behaviour: above the task card, a card titled "Tutor proposal" shows `proposal.title`, `proposal.reason`, the due-card count, and the line "Open an agent in this repository and say: continue". It links to the course when the proposal has a topic. It is absent while loading and when the API is unavailable. The existing task recommendation stays as it is.

- [x] **Step 1: Write the failing tests**

```tsx
it('shows the proposal title, reason and how to start', async () => {})
it('is absent when the API is unavailable', async () => {})
```

- [x] **Step 2: Run and see them fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Verify.** Run: `yarn --cwd web run check && yarn --cwd web test --run`.
- [x] **Step 5: Commit**: `git commit -m "feat(today): show the tutor's proposal"`

---

## Phase 7: Hosted build, CI and documentation

### Task 27: LeetCode-only hosted build and two browser suites

**Files:**
- Modify: `web/src/App.tsx`, `web/src/components/AppShell.tsx`, `web/src/components/CommandPalette.tsx`, `web/src/domain/search.ts`, `web/scripts/generate-repository-data.mjs`, `web/package.json`, `web/playwright.config.ts`
- Modify: `web/e2e/smoke.spec.ts` (split into `web/e2e/hosted.spec.ts` and `web/e2e/local.spec.ts`, sharing `web/e2e/helpers.ts`)
- Test: `web/src/App.test.tsx`

Behaviour:
- With `APP_SCOPE === 'leetcode'`: routes are `/` and `/leetcode`, both rendering `LeetCodePage`; any other path is not found. The primary navigation is not rendered. The command palette offers problems and the theme and Settings actions only. The footer reads "Personal data stays in this browser".
- `generate-repository-data.mjs`, when `VITE_APP_SCOPE=leetcode`, writes `topics: []` and `notes: []` into the snapshot and skips note rendering.
- `web/package.json` gains `"build:hosted": "VITE_APP_SCOPE=leetcode yarn run build"`.
- Playwright has two projects. `hosted`: `VITE_APP_SCOPE=leetcode` build plus `vite preview` on 4173, running `hosted.spec.ts` (LeetCode route at 360/390/1280, both colour schemes, solution tabs, palette, Settings dialog). `local`: `vite dev` on 4174 with `TUTOR_ROOT` set to a temporary copy of the fixture repository created in a global setup, running `local.spec.ts`. That file keeps the old checks for Today, Review, the Knowledge Map and notes, adds `/courses`, `/courses/demo` and `/progress` to the width and contrast loops, and adds one flow: grade a question, expect a new line in the temporary `notes/progress.jsonl`.
- The local suite reads the real `notes/` for content and the temporary root only for the API. Keep it that way: `tutorPlugin` takes its root from `TUTOR_ROOT`, the generator from its own location.

- [x] **Step 1: Write the failing unit test** (`App.test.tsx`)

```tsx
it('the leetcode scope has only the LeetCode page and no primary navigation', async () => {
  vi.stubEnv('VITE_APP_SCOPE', 'leetcode'); vi.resetModules()
  const { App } = await import('./App')
  render(<App />)
  expect(await screen.findByRole('heading', { level: 1, name: /LeetCode/ })).toBeVisible()
  expect(screen.queryByRole('navigation', { name: 'Primary' })).toBeNull()
})
```

- [x] **Step 2: Run and see it fail.**
- [x] **Step 3: Implement** the scope switch, the generator flag, and the Playwright split.
- [x] **Step 4: Verify.** Run: `yarn --cwd web run check && yarn --cwd web test --run && make platform-e2e`. Expected: both projects pass. Then `git status --short` shows no change under `notes/` and `web/src/data/generated/` holds the full snapshot (regenerate without the flag if the hosted build overwrote it).
- [x] **Step 5: Commit**: `git commit -m "feat(platform): ship a LeetCode-only hosted build and test both builds"`

### Task 28: CI and hooks

**Files:**
- Modify: `.github/workflows/ci.yml`, `.github/workflows/learning-platform.yml`, `.github/workflows/update-readme.yml`
- Create: `.github/workflows/clickhouse-labs.yml`

Changes:
- `ci.yml`, job `validate`: after "Set up Node.js" add a step "Tutor check" running `./tutor check` from the repository root (`working-directory: .`), before dependencies are installed, which proves the tool needs none. Replace "Build production site" with `yarn run build:hosted`. The Playwright step runs both projects; for the hosted project in CI the web server only previews the build.
- `learning-platform.yml`, job `deploy`: build with `yarn --cwd web run build:hosted`.
- `update-readme.yml`: add `actions/setup-node@v7` with `node-version: 22`, run `./tutor sync` before `python3 tools/notes.py sync`.
- `clickhouse-labs.yml`: on `pull_request` with `paths: ['notes/clickhouse/labs/**', '.github/workflows/clickhouse-labs.yml']` and on `workflow_dispatch`. One job: `docker compose up -d --wait` in `notes/clickhouse/labs` (add a healthcheck to the compose file if `--wait` needs one: `clickhouse-client --user lab --password lab --query "SELECT 1"`), then for each `sql/*.sql` in name order `docker compose exec -T clickhouse clickhouse-client --user lab --password lab --queries-file /sql/<name>`, failing on the first error; `docker compose down -v` always.

- [x] **Step 1: Edit the workflows.**
- [x] **Step 2: Validate the YAML.** Run: `for f in .github/workflows/*.yml; do python3 -c "import sys,yaml; yaml.safe_load(open(sys.argv[1]))" "$f" && echo "ok $f"; done` (if PyYAML is absent, `node -e` with a JSON round-trip is not possible; use `ruby -ryaml -e 'YAML.load_file(ARGV[0])'`).
- [x] **Step 3: Run the lab job's commands locally** if Docker is running: the loop above. Expected: seven scripts finish without error. If Docker is not available, say so in the commit body and leave the check to CI.
- [x] **Step 4: Run** `./tutor check && make platform-test && make platform-e2e`.
- [x] **Step 5: Commit**: `git commit -m "ci: run the tutor check and ClickHouse labs, deploy the hosted build"`

### Task 29: Documentation

**Files:**
- Modify: `README.md` (hand-written parts only; the tables are generated), `docs/superpowers/specs/2026-11-17-learning-platform-design.md`, `Makefile`

- [x] **Step 1: Update the root README.** Add a "Learning with an agent" section before "Learning platform": what to type in an agent ("continue"), what the brief does, the session shape, where the rules live (`AGENTS.md`, `docs/tutor/protocol.md`), and `make brief` and `make tutor-check`. In "Learning platform": the local build has Today, Review, Courses, Progress, Knowledge Map and LeetCode; note reviews are stored in `notes/progress.jsonl`; the hosted build is LeetCode-only; cards reveal a reference answer.
- [x] **Step 2: Add a dated revision** "Revision 2026-12-09: agent tutor" to the 2026-11-17 spec, listing what the tutor design supersedes: "no runtime network requests" becomes "no third-party requests"; note reviews moved from `localStorage` to the repository; the hosted build is LeetCode-only; the spec link.
- [x] **Step 3: Regenerate and verify.** Run: `make readme && make help && ./tutor check && git status --short`.
- [x] **Step 4: Commit**: `git commit -m "docs: describe the agent tutor and the two platform builds"`

---

## After the last task

- [x] Run the whole suite once more from a clean tree: `./tutor check && yarn --cwd web run check && yarn --cwd web test --run && yarn --cwd web run test:scripts && make platform-e2e && make lint`.
- [x] Walk the spec's ten acceptance criteria. Criteria 1 and 2 need a real session in each agent; record which were exercised and which are left for the learner to run.

### Result of the last run (2026-12-09)

`./tutor check` passed. Type-check passed. 395 unit tests, 20 generator tests and 168 tutor tests passed. Both browser suites passed (130 tests after the header fix below), also in CI mode with a cold dev-server cache. `make lint`: gofmt, rustfmt and prettier passed; ruff failed on the local `mise` shim (no version set) and passes when run as CI runs it (`ruff@0.17.4`, 145 files); google-java-format and sqlfluff were skipped locally. This branch changes no file those formatters cover.

### Acceptance walk (2026-12-09)

| # | Criterion | How it was checked | Left for the learner |
| --- | --- | --- | --- |
| 1 | "continue" starts a brief in each agent | Not exercised in a fresh agent session. `AGENTS.md` and `CLAUDE.md` carry the rule. | Say `continue` in Codex, Claude Code and Hermes. |
| 2 | A full lesson across agents ends in one merged pull request | Rehearsed with the real tool and real git in a throwaway clone with a local bare remote: module entry, open, core, depth, check-in, a refused close, close, land, with sessions signed by `claude`, `codex` and `hermes`. `gh` was a stand-in script. | The first real lesson: `gh pr create`, the wait for CI, and the squash merge on GitHub. |
| 3 | The next brief lists the lesson's cards and does not propose it again | In the rehearsal the next brief proposed the following lesson. Card order and weak spots in the brief are covered by unit tests. | |
| 4 | A card answered in one place is not offered again that day in the other | API tests, state tests and the `local-write` browser test. Checked by hand on the real repository as well; that record line was undone and the file restored. | |
| 5 | `./tutor check` fails on the four listed defects | Unit tests of the check. | |
| 6 | The next lesson is stated in generated pages only | `./tutor check` passes on the repository and fails on a stale page (unit test). | |
| 7 | A new topic gets an outline and a first lesson; ClickHouse starts with the module 3 exam | Rehearsed in a clone: `make topic NAME=kafka`, placement, `course init`, module entry, `course add-lessons`, first lesson proposed. On the repository the brief proposes the "Schema and key design" exam, lab part. | |
| 8 | The local platform shows courses, weak spots and the timeline; the hosted build shows LeetCode only | Both browser suites. The hosted bundle holds no topics, no notes and no reference to the tutor API. | |
| 9 | Every question bullet and interview drill is a card with an answer | `./tutor check` on the repository (250 cards). | |
| 10 | CI runs the tutor check and the ClickHouse labs; both builds pass | On pull request #167 all ten checks pass: the tutor check, type-check, tests, the hosted build and both browser suites in "Test, type-check, and build", the Ethereum lab, the first run of "ClickHouse labs", and the format checks. | |

### Where the work differs from this plan

- Task 27: `build:hosted` is `node scripts/build-hosted.mjs`, not `VITE_APP_SCOPE=leetcode yarn run build`. The snapshot is typed `as const`, so the code does not type-check against a snapshot without topics, and the script puts the full snapshot back after the build.
- Task 27: the local browser suite reads a temporary copy of the real `notes/` with a small fixed record, not the fixture repository: card ids must match the snapshot the page is built from. Its routes are `/courses/clickhouse`, not `/courses/demo`. The one writing test lives in a third project, `local-write`, which runs last.
- Task 29: the root README is generated by `tools/organize.py`, so the new text lives there.
- Found while rehearsing, fixed after Task 29: the warm-up stayed at three cards when one topic was at its cap, and `lesson open` failed on the branch an abandoned lesson leaves behind.
- Found on the pull request: GitHub had rejected `ci.yml` as a "workflow file issue" since 2026-12-05, on `main` too, because of an unquoted 64-digit hex value, so no test, build or Pages deploy had run since. Quoting the value brought CI back.
- Found by that first CI run: with the wider fallback font of a Linux runner the six-item header overflowed at 768, 1024 and 1200px. The header's widths and link padding now leave room for it, and the browser test checks every edge with a wide font as well.
