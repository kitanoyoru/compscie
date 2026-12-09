# Agent Tutor Design

Date: 2026-12-09. Status: awaiting approval.

## Intent

This repository is the learner's study platform. He learns a topic (ClickHouse, Go, Ethereum) in short sessions with a coding agent in the terminal: Codex, Claude Code or Hermes. Today each agent teaches its own way, forgets what the previous one did, and writes notes that never reach the review loop.

The goal is that any of the three agents, opened in this repository, behaves as the same good tutor: it knows where the learner is, teaches in a way that makes him think, records what happened, and leaves the repository ready for the next session with any agent. The repository holds the method, the syllabus and the memory. The agents supply the teaching.

## Where things stand (verified 2026-12-09 on `main` @ f25b233)

- No `AGENTS.md`, `CLAUDE.md` or skill exists. The only protocol is a four-step checklist in `notes/clickhouse/README.md`.
- The five notes under `notes/clickhouse/lessons/` have no `## Questions this answers` section, so they add no cards to the Review page. Their check-in sections keep the answers but not the questions and not what the learner answered.
- "Next lesson" lives in three places that disagree: the `next` key in `notes/clickhouse/README.md`, "Our next lesson" in `curriculum/learning-path.md` (a lesson finished on 2026-12-09) and "Current position" in `curriculum/learning-log.md`.
- The course layout (`curriculum/`, `lessons/`, `labs/`) exists only for ClickHouse and was built by hand. `make topic` creates a bare README. The web app skips `curriculum/` entirely.
- Review results live in browser `localStorage`. No agent can see which questions the learner finds hard.
- 130 question bullets (Go 104, ClickHouse 22, Ethereum 4) have no stored answer. 18 Go notes have an `## Interview drills` section with answers that are not cards.
- Codex and Hermes read `AGENTS.md` in the project directory. Claude Code reads `CLAUDE.md`, which can import another file.
- `main` is not a protected branch. The repository is public.

## What the learner reported

All four problems apply: he forgets material after a week, the tutor does the thinking, agents start cold, and lessons are both too large for one sitting and too shallow.

## Goals

1. One rulebook that Codex, Claude Code and Hermes all load, so a session runs the same way whichever agent teaches.
2. A session opens with a brief built from repository state: where the learner is, what is proposed for today, which questions are due, which weak spots are open.
3. Lessons make the learner predict, write the queries or code, and explain, in 20-40 minute sessions.
4. Everything a lesson teaches becomes review cards with reference answers, on the existing spaced schedule.
5. Mistakes, weak spots and review results are recorded in the repository and steer later sessions.
6. One source of truth for the syllabus and for "what is next", with the markdown pages generated from it.
7. The local web platform shows courses, weak spots and the session timeline, and shares one review record with the agents.
8. CI rejects content that breaks the lesson format.
9. Existing material is brought up to the new format.

## Non-goals

- Coaching LeetCode practice. The LeetCode workspace stays as it is.
- An LLM inside the web platform. It stays static; agents tutor in the terminal.
- Homework between sessions.
- Cloud or remote agents. All three agents run locally.
- Syncing state between devices, accounts, or more than one learner.
- An MCP server for tutoring.

## Anti-goals

These would make the result a failure even if it works technically:

- A tutor that lectures: long explanations, answers given before the learner has tried.
- Lesson notes written entirely by the agent.
- Bookkeeping the learner must do by hand, or that each agent does differently.
- A second place that says what the next lesson is.
- Generous grading that lets a shaky lesson pass.

## Constraints

- Three agents with different tool sets. Anything the tutor must do reliably has to work through a shell command and files, not through an agent-specific feature.
- The repository is public. Learner data is committed by the learner's choice; it must never contain secrets or private details beyond learning.
- Existing tooling stays: `tools/notes.py` and its pre-commit hook, `tools/organize.py`, the `make` targets, the note format with `date` and `concepts` frontmatter, and the generator rule that every note concept is defined in the topic README.
- Card ids are `<note path>::<question slug>`. Existing review history depends on them; rewording a question starts its card over, as today.
- The web platform keeps React and React Router as its only runtime dependencies.
- Local Node is v26.13.1 and CI uses Node 22. Node runs `.ts` files directly from v22.18.0, so that version becomes the minimum; `web/package.json` still allows `^20.19.0` and must be raised.
- The tutor tool uses Node built-ins only. `./tutor`, the pre-commit hook and the CI check must work without `yarn install`.
- All three agents and the local platform run on this one machine, in one working tree.
- Sessions are 20-40 minutes. A lesson step that cannot stop cleanly inside that box is designed wrong.

## Approaches considered

1. **Rulebook only.** `AGENTS.md` describes the session and agents hand-edit the markdown log, learning path and learner file. About two pull requests. Rejected: it repeats today's failure. Hand-edited pointers drift, sections go missing, and the web app cannot reliably read or write a markdown review record.
2. **Rulebook plus a tutor CLI and structured files. Selected by the learner.** The rulebook holds teaching behaviour only. One command-line tool does the bookkeeping and owns a course outline and an append-only event log. Markdown pages are generated from those, the way `tools/notes.py` already generates READMEs. CI runs the tool's check, and the local platform reads and writes the same files.
3. **A tutor MCP server.** The same files exposed as MCP tools. Tightest guardrails, but every agent needs MCP configuration and a server process must stay alive. Rejected: more setup with no gain for one learner.

## The learner's decisions

These came from the learner's answers. They are fixed.

**Sessions**

- 20-40 minutes, most days, in English.
- The tutor proposes what today's session covers, across all active topics. The learner accepts or overrides.
- Every session opens with a warm-up of 3-5 recall questions, which may come from any active topic. The tutor grades them and records the results.
- No homework.

**Lessons**

- The tutor leads by "predict, then measure": it poses a concrete scenario, the learner commits to a prediction, they run the lab, and the gap is explained.
- The tutor prepares tables and data. The learner writes and runs the queries or code that carry the lesson. The tutor reviews and hints.
- One lesson is one idea, taught in two sessions. The core session covers the idea. The depth session covers edge cases, failure modes and interview follow-ups on the same idea. The lesson closes only after both.
- A check-in gates the next lesson. The learner must answer it mostly right without hints. A missed part is re-taught or becomes the next warm-up.
- The tutor drafts the lab and results. The learner writes the summary and the check-in answers himself. The tutor only corrects them.

**Courses**

- A new topic starts with a placement quiz and a syllabus the learner approves.
- A module is complete after an unseen lab solved without help and a mock interview with follow-up questions. Weak answers become review cards.
- The goal of a topic is to pass senior interviews and to use the technology in production.
- Future topics cover databases, languages and runtimes, distributed systems and design, and protocols. Some have no runnable lab.

**Memory**

- Mistakes, weak spots and review results are committed to this public repository.
- There is one review record, shared by agent warm-ups and the web Review page, and it is a file in the repository.

**Web platform**

- Add a course view, a weak-spot view and a session timeline.
- A review card shows the question, reveals a short reference answer, then the learner grades himself.
- The platform is used locally through `make platform`. The hosted GitHub Pages build stays but shows the LeetCode page only.
- LeetCode practice sessions and Today-page tasks stay in the browser, as today.

**Hygiene**

- Retrofit: the five ClickHouse lessons, reference answers for the existing question bullets, the Go interview drills as cards, and course files for Go and Ethereum.
- CI fails when a lesson breaks the format or a pointer is stale.
- CI runs the ClickHouse lab scripts. It proves they run; it does not compare measured numbers.
- Agents work on one branch per lesson and open one pull request when the lesson closes. Review results on days without lesson work go straight to `main`.
- The agent merges the lesson pull request once CI passes. The pull request stays as the record.
- ClickHouse module 3, marked complete before exams existed, gets no exemption: it awaits its exam.

## Design

### 1. Rulebook

- `AGENTS.md` at the repository root is the single rulebook. It holds a short repository map, the commands, the trigger ("when the learner wants to learn, continue, review or start a topic, run `./tutor brief` and follow it"), and the conduct rules below. It stays short, because Codex and Hermes load it for every task in this repository, including LeetCode commits.
- `CLAUDE.md` at the root contains only an import of `AGENTS.md`.
- `docs/tutor/protocol.md` is the full session protocol.
- `docs/tutor/learner.md` is a short profile the learner edits by hand: goals, session length, background. It starts with only what he has stated here: senior interviews and production use, 20-40 minute daily sessions, English.
- The brief is the prompt. `./tutor brief` prints the steps for the proposed session type, so the protocol reaches the agent at the moment it is needed even if the agent skimmed the rulebook.

That Hermes loads `AGENTS.md` comes from the Hermes tool reference shipped with the superpowers plugin; it is not verified in this repository. Acceptance criterion 1 tests it. If Hermes needs another file name, add a one-line pointer file.

Conduct rules for the tutor:

- Ask one question at a time and wait for the learner's attempt before explaining.
- Keep a turn under about 120 words unless the learner asks for more.
- Hints follow a ladder: a nudge, a pointer to the relevant concept, a partial step, then the full answer. Any hint is recorded.
- Never write the learner's parts: the summary, the prediction, the check-in answers. Copy them verbatim and put corrections beside them.
- Grade strictly. Partly right is "partial".
- Back every claim the lab does not show with a primary source. When unsure, say so and verify in the lab or the documentation.
- Stop at the time box and record where the session stopped.
- Record learning content only. Never put credentials, personal data or employer-internal details (service names, incidents, customer data) in a note or an event. Turn a work example into a generic one first.

### 2. Session protocol

Every session has three parts: warm-up (about 5 minutes), the main part (20-30 minutes), and wrap-up (about 3 minutes).

**Start.** The agent runs `./tutor brief`. The brief shows the days since the last session and who taught it, the proposed session and the reason, the warm-up cards with reference answers, open weak spots, open questions, the previous session's hand-off note, and the steps for the proposed session type.

The proposal follows these rules in order:

1. A lesson is open: continue with its next phase.
2. The learner returns after 7 or more idle days, or 15 or more cards are due: a review-only session.
3. A module has all lessons closed and no passed exam: the module exam.
4. Otherwise the next lesson. Stay on the topic of the last closed lesson, unless another active topic has had no session for 7 or more days; then take that topic. Within a topic, stay in the current module, which is the one with the most recent lesson activity. When it is complete, move to the following module in outline order that is neither complete nor placed out, wrapping to the start of the outline.
5. If the module reached has never been taught, a module entry session comes before its first lesson.

**Warm-up.** Up to 5 cards: due cards first, most overdue first, across all active topics; at least one tied to an open weak spot when one exists; at most 3 from one topic; new cards fill the rest, within the shared allowance of 5 new cards per day. The learner answers from memory. The agent grades each answer "success" or "needs-review" against the reference answer, gives the correction in a sentence or two, and records it.

**Main part, by session type.**

- *Core session.* Scenario and question. The learner commits to a prediction, recorded verbatim. The tutor provides the setup; the learner writes and runs the key queries or code. The learner explains the gap between prediction and result first; the tutor then corrects. One idea, then stop.
- *Depth session.* The same idea: two or three edge cases or failure modes, each predicted before it is run where it can be run; the production angle (how you would notice this in production and what you would look at); two or three interview-style questions with one follow-up each. Then the check-in.
- *Check-in.* Four to six questions without hints, mixing recall, applying the idea to a new case, and a trade-off. Each answer is graded correct, partial or wrong; an answer that needed a hint counts as partial. The check-in passes with no wrong answer and at most one partial. On a fail, the tutor re-teaches the missed part briefly, the missed questions become weak spots with cards due the next day, and the next session retries the missed questions plus one new one. If time runs out, the check-in is its own session.
- *Module exam.* Two parts, usually two sessions. The unseen lab is a new task with stated success criteria; the tutor may clarify the task but not help. The mock interview is five or six questions with follow-ups, each scored 1-4 for correctness, depth, trade-offs and production awareness. It passes with an average of 3 or more and no question scored 1 for correctness. Weak answers become weak spots and cards.
- *Placement.* For a new topic: a short goal interview, then eight to ten questions of rising difficulty that stop after three misses. The tutor proposes modules and lessons; the learner approves before the course file is written. Modules the quiz shows he knows are marked "placed out".
- *Module entry.* For a module with no taught lessons: three or four questions on the module's goal. If all are answered correctly without hints, the module is placed out. Otherwise the tutor proposes three to six one-idea lessons for it and the learner approves them. This is how the untaught parts of existing topics (ClickHouse modules 0-2, Go, Ethereum) are placed, with no guess made during the retrofit.
- *Review-only.* A longer warm-up of 10-12 cards and nothing new.

**Wrap-up.** The agent records the session with a summary and a hand-off note for the next agent, regenerates the markdown pages, and commits according to the git flow below.

### 3. Repository data

Two files are the source of truth. Everything else is generated.

**Course outline: `notes/<topic>/curriculum/course.json`.** The syllabus only, with no status fields:

- topic goal;
- modules in order, each with an id, title, goal, the evidence that proves completion, and optional reference reading (paths to existing concept notes);
- lessons in order inside a module, each with an id, title, the one idea it teaches, its evidence kind (`sql`, `code` or `design`), and the path of its note. The path is explicit because existing lesson folders such as `lessons/01-schema-design/` do not match module ids, and those files do not move.

A module may have no lessons while it is planned; they are added at module entry. An outline with no lessons and no events is valid.

**Event log: `notes/progress.jsonl`.** One append-only file for all topics, one JSON object per line. Every event has a schema version, a timestamp, the writer (`claude`, `codex`, `hermes` or `web`) and a topic where one applies. Event kinds:

| Kind | Records |
| --- | --- |
| session | type (core, depth, check-in, exam, placement, review), lesson, duration, summary, hand-off note |
| review | card id and outcome (`success` or `needs-review`) |
| lesson | a lesson opened, a phase finished, a lesson closed or abandoned |
| check-in | per question: the question, grade, whether a hint was used; overall pass or fail |
| weak spot | opened with a one-sentence statement, a concept, its origin and the card that drills it; or resolved |
| question | an open question raised or answered |
| exam | part (lab or interview), scores, pass or fail |
| placement | per-question results and the modules placed out |

Status is derived from events, never stored: a lesson is planned, open, core done, depth done or closed; a module is planned, in progress, awaiting exam, complete or placed out. A weak spot resolves by itself when its card has two clean reviews on different days after it was opened; it can also be resolved by hand.

**Days and outcomes.** Events store a timestamp with the writer's UTC offset, for example `2026-12-10T19:03:11+03:00`. An event's day is the calendar date written in that timestamp, so generated pages come out the same on this machine and in CI, which runs in UTC. "Due today" is still computed in local time when the brief or the platform runs, as the app does today. Agent-graded and self-graded reviews use the same two outcomes and climb the same ladder, and the allowance of 5 new cards per day counts both.

**Generated pages.** The tool rewrites marked blocks, in the style of the existing `<!-- notes:start -->` markers, and leaves hand-written text around them alone:

- `curriculum/learning-path.md`: module table with status, lessons, reference reading, and the next lesson;
- `curriculum/learning-log.md`: session and lesson history;
- `curriculum/learner.md`: open and resolved weak spots, shaky cards, check-in and exam results, open questions;
- the `focus` and `next` keys in the topic README frontmatter, which feed the root README table and the web app. They become generated values for any topic that has a course file.

### 4. Notes and cards

**Card format.** A question is a top-level bullet. Its reference answer is the content nested under it. This applies under two headings: `## Questions this answers` (recall cards) and `## Interview drills` (interview cards). Card ids keep their current form, so existing questions keep their history.

```md
## Questions this answers

- What is a granule, and how big is it?
  - The smallest block of rows ClickHouse reads from a part: 8192 rows by default, or fewer once it reaches 10 MiB.
```

**Lesson note.** A new template, `notes/_template/lesson.md`. Frontmatter adds `lesson: <module id>/<lesson id>`. Sections:

| Section | Written by |
| --- | --- |
| Opening summary (blockquote) | learner, corrected by tutor |
| Questions this answers (cards with answers) | tutor |
| Core: scenario, my prediction, experiment, results, why | prediction by learner verbatim; rest by tutor |
| Depth: edge cases and failure modes, in production | tutor |
| Interview drills (cards with answers) | tutor |
| Check-in: question, my answer, grade, correction | answers by learner verbatim |
| Sources | tutor |

**Evidence.** A `sql` or `code` lesson links at least one runnable file under the topic's `labs/`. A `design` lesson, for topics with nothing to run, links a written artefact under `labs/design/` that the learner produced: a worked trace or a decision record. The prediction step still applies.

**Concept notes** keep the existing template and stay the durable reference. Lesson notes are the record of a taught lesson.

**Scaffolding.** `make topic` also creates `curriculum/` with an empty course outline and `labs/README.md`. The tutor tool creates a lesson note from the template when a lesson opens.

### 5. Tutor tool

One executable at the repository root, `./tutor`, so every agent types the same commands. `make` targets wrap the common ones for the learner.

Commands, by purpose:

- **brief**: print the session brief; a machine-readable form serves the platform.
- **session**: start and end a session.
- **review**: record one card outcome.
- **lesson**: open a lesson (creates the note and the branch), finish a phase, close or abandon it.
- **check-in, weak spot, question, exam, placement**: record those events.
- **course**: create a course outline and add or reorder modules and lessons, with validation.
- **sync**: regenerate the generated pages. The pre-commit hook runs it before `tools/notes.py`.
- **check**: validate everything; exit non-zero on any failure.

The tool refuses invalid transitions: closing a lesson without a passed check-in, a depth session before the core session, completing a module without both exam parts, opening a second lesson while one is open.

There is one implementation of question parsing, card ids and the review ladder, shared by the web app and the tool. Review history must not split because two implementations disagree.

Sharing is cheap. The ladder and card code import each other by value in three lines (`web/src/domain/quiz.ts` and `web/src/domain/review-schedule.ts`) and use no syntax that Node cannot strip. The note parser in `web/scripts/repository-data.mjs` imports only Node built-ins. Those three imports need explicit `.ts` extensions, and the app's TypeScript configuration must allow them.

Before writing an event, the tool rejects text that looks like a credential: private-key headers, common token prefixes, long random strings. It is a basic guard for a public repository, not a secret scanner.

### 6. Local platform

The dev server started by `make platform` gains a small same-origin API, backed by the same code as the tool. It exists only when the platform runs locally.

- **Read:** course outlines with derived status, cards, schedules, weak spots, the session timeline and today's proposal.
- **Write:** append a review event; undo the review just recorded.

The API accepts writes only from its own origin, binds to localhost, and writes nothing except the event log. Its repository root is configurable, so tests run against a temporary copy and never touch real notes.

Changes to the app:

- **Review page.** Note-question cards take their schedule from the event log and write to it. A card reveals its reference answer before grading; "Show note" stays as a second step. Recall and interview cards are labelled. Undo still works.
- **Migration.** On first local load, note reviews stored in the browser are appended to the event log once, without duplicates, and then removed from browser storage. Settings backups stop carrying note reviews.
- **Course view.** Per topic: modules, lessons with status, exam state, the next lesson, and links to notes and labs. Reachable from the Knowledge Map and the navigation.
- **Weak-spot view.** Per topic and concept: open weak spots with their origin and date, shaky cards (last answer "needs-review", or two or more lapses in the last five reviews), failed check-in and exam answers, and concepts with no lesson or review for 30 or more days.
- **Session timeline.** Sessions newest first: date, agent, topic, lesson and phase, warm-up score, check-in or exam result, hand-off note.
- **Today.** The recommendation shows the same proposal as the brief.
- **Freshness.** After an agent session ends, a page reload shows the new lesson, cards and progress with no other manual step.

The earlier rule "no runtime network requests" becomes "no third-party requests": the local build calls its own dev server.

### 7. Hosted build

The GitHub Pages build is produced with a scope flag and contains the LeetCode workspace only: problem browser, solution viewer, practice sessions, due markers and due-first suggestions, backup and reset, theme, and a command palette limited to problems and actions. It has no route or link to Today, Review, the Knowledge Map, notes, courses or learner data, and it never calls the local API. Its state stays in the browser.

### 8. Enforcement

`./tutor check` runs locally and in CI on every pull request. It fails when:

- a course outline is invalid, or a lesson's note or evidence file is missing;
- a note under `lessons/` belongs to no course lesson;
- a closed lesson lacks a summary, at least three recall cards with answers, at least two interview cards, a prediction, a check-in section, an evidence link that resolves, or a source;
- any card has no reference answer;
- the event log has an unknown kind, a malformed line, or a status that events do not support, such as a complete module without passed exams;
- a generated page or a generated frontmatter key is stale.

A review event that points to a card which no longer exists is reported but does not fail, because rewording a question is allowed.

Lessons taught before this design carry `legacy: true` in frontmatter. They must have cards and an evidence link but are exempt from the prediction and check-in-answer requirements, because those were never recorded.

CI also gains a ClickHouse lab job on pull requests that touch `notes/clickhouse/labs/`. It starts the lab's own `docker-compose.yml`, so the server version has one home, runs every script in `labs/sql/` in order through the documented `docker compose exec` command, and fails if one errors. All seven current scripts already drop or guard what they create; lab scripts must stay safe to re-run.

**Who writes what.** The tutor tool owns the `focus` and `next` frontmatter keys of a topic README that has a course outline, and the marked blocks in `curriculum/`. `tools/notes.py` keeps the note list between its markers and the date stamps; it reads topic frontmatter but never rewrites it, so the two do not collide. `.githooks/pre-commit` runs `./tutor sync` first, then `tools/notes.py pre-commit`. If Node is missing or older than 22.18, the hook warns and skips the tutor step; the CI check is the backstop.

### 9. Git flow

- Opening a lesson creates the branch `lesson/<topic>-<lesson id>` from an up-to-date `main`. Session commits go there. Closing the lesson pushes it and opens one pull request.
- The agent merges that pull request once CI passes, then returns the working tree to `main` and pulls. If the checks are still running when the session ends, or are red, the working tree stays on the lesson branch and the next session starts by merging or fixing.
- No new lesson opens while a lesson pull request is unmerged. Warm-ups and review-only sessions continue on the branch and reach `main` with it.
- With no lesson open and no lesson pull request pending, the working tree is on `main`; review-only sessions commit and push to `main`.
- Abandoning a lesson moves its event-log lines to `main` and leaves the note and lab on the branch, which is kept.
- Reviews done on the web page are appended to the event log in the working tree and committed by the next agent session.
- One lesson is open at a time, across all topics. With one working tree, that keeps the event log free of merge conflicts.
- Commit messages follow the repository's existing style, for example `docs(clickhouse): add skip index types lesson`.

### 10. Retrofit

- **ClickHouse outline.** Build the course outline from the ten modules in `learning-path.md`, keeping their goals and evidence. Map the five finished lessons by content, not by folder name: `ordering-key-tradeoffs` to module 3; `projections`, `materialized-view-serving-table`, `data-skipping-indexes` and `skip-index-granularity` to module 4. Add one planned lesson to module 4, skip-index types for different predicate shapes, which the log names as next. Other modules get their lessons at module entry.
- **ClickHouse events.** Write lesson events for the five finished lessons from the dates in `learning-log.md`, marked as retrofit. Only this one-time migration may close a lesson without a check-in. Write no exam events: module 3 then reads "awaiting exam" and its exam is proposed first, and module 4 reads "in progress". Open questions in the log become question events.
- **ClickHouse lesson notes.** Restructure the five notes to the new sections, add recall and interview cards, and restore the check-in questions from their recorded answers, marked `legacy: true`.
- **Reference answers.** Write an answer under each of the 130 existing question bullets, one to three sentences, using only what the note itself says. Questions are never reworded, so card ids hold. Where a note does not contain the answer, answer from a source the note already lists and name those cards in the pull request for the learner to check.
- **Go interview drills.** Convert the 18 sections to the card format, keeping each "See" link inside the answer.
- **Go and Ethereum.** Create course outlines with modules only. Go's modules are the reading paths in `notes/go/README.md`, without "Version-aware interviews", which is a subset, plus production diagnostics, the README's stated next step. Ethereum's are the six items of its learning path. Existing notes attach as reference reading, and a note may serve more than one module. No lesson is planned or marked taught; module entry sessions decide what is placed out and plan the rest.
- **Documentation.** Update the root README and `notes/clickhouse/README.md`, and add a dated revision to the 2026-11-17 platform spec for the constraints this design supersedes.

## Calls I made

The learner did not decide these. Each is a proposal to check.

1. The tool and the dev-server API are TypeScript under `web/scripts/`, run directly by Node, importing the app's own scheduling modules. A Python tool would need a second copy of card ids and the ladder.
2. One global event log, `notes/progress.jsonl`, not one per topic. Warm-ups and review-only sessions span topics.
3. While a lesson branch is open or its pull request is unmerged, review results ride on that branch and reach `main` with it. They go straight to `main` only when no lesson is open.
4. One open lesson at a time across all topics. Switching topic mid-lesson means abandoning the open lesson, which returns it to planned.
5. Check-in pass rule: no wrong answer, at most one partial, a hinted answer counts as partial. Mock-interview pass rule: average 3 of 4 or more, no correctness score of 1.
6. Proposal rule 4: stay on the last topic unless another active topic has been idle for 7 or more days.
7. Lesson status is derived from events and never stored in the course outline.
8. `focus` and `next` in topic README frontmatter become generated.
9. Go and Ethereum notes attach as reference reading with no lesson marked taught, since no tutor taught them with a check-in.
10. Retrofitted check-ins are marked legacy instead of inventing what the learner answered.
11. Answers sit in the note as nested bullets, visible on GitHub. The Review card hides them until revealed.
12. Weak spots resolve automatically after two clean reviews of their card on different days.
13. A module entry session of three or four questions places a module or plans its lessons. Lessons are planned when a module starts, not for the whole course up front.
14. Module order: finish the current module, then the following one in outline order, wrapping to the start.
15. Abandoning a lesson keeps its events on `main` and its note on the branch.
16. The tool refuses to record text that looks like a credential, and the rulebook bans employer-internal details.
17. The ClickHouse lab job uses the lab's own compose file and runs only on pull requests that touch the labs.
18. If Node is missing, the pre-commit hook skips the tutor step with a warning; CI catches stale pages.
19. Where a note cannot answer one of its own questions, the answer comes from a source the note lists and is flagged for the learner.

## Left to the builder

- Command names, flags and exact output of the tool; field names in the course outline and events.
- How the scope flag and the local API are wired into Vite, and how the hosted bundle drops data it does not show.
- How the running local platform notices new notes and events.
- Whether the tool runs git commands itself or the rulebook instructs the agent, as long as branch names and commit messages are the same for every agent.
- Route names, layout and visual design of the three new views, following the existing design tokens and accessibility checks.
- How nested answers render on the note page.
- Test layout, following the existing pattern: Node tests on fixture directories for scripts, Vitest and Testing Library for pages, axe checks for new routes, Playwright smoke tests for both builds.

## Acceptance criteria

1. In each of Codex, Claude Code and Hermes, the message "continue" in this repository makes the agent run the brief and propose a session, with no other instructions.
2. A full lesson (core, depth, check-in) run with one agent and continued by another leaves a lesson note with learner-written summary, prediction and check-in answers, at least three recall cards and two interview cards, a lab file, and one pull request that the agent merges after CI passes.
3. The next day's brief, read from `main`, lists that lesson's cards and any weak spot it opened, and does not propose the lesson again.
4. A card answered in an agent warm-up is not offered again that day on the web Review page, and the reverse.
5. `./tutor check` fails on a lesson without cards, a card without an answer, a stale generated page, and a module marked complete without exams.
6. The next lesson for a topic is stated in the generated pages only, and they agree.
7. `make topic NAME=x` followed by a placement session yields an approved course outline and a first proposed lesson. After the retrofit, the first ClickHouse proposal is the module 3 exam.
8. The local platform shows the course view, weak-spot view and session timeline from repository files. The hosted build shows only the LeetCode workspace.
9. Every existing question bullet and interview drill is a card that reveals an answer.
10. CI runs the tutor check and the ClickHouse lab scripts, and the existing platform checks still pass for both builds.

## Suggested delivery order

Agent-side pieces come first, because they fix the reported problems soonest.

1. Rulebook, templates, course outline and event log, the tool's brief, sync and check, and the ClickHouse course outline.
2. The tool's recording commands and the full protocol.
3. Card answers: parser, note format, reveal on the Review page.
4. Content retrofit: ClickHouse lessons, reference answers, Go drills, Go and Ethereum courses.
5. Local API, repository-backed reviews, migration from browser storage.
6. Course view, weak-spot view, session timeline, Today proposal.
7. Hosted LeetCode-only build, CI jobs, documentation.
