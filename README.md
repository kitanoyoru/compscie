# compscie

My learning log: deep-dive notes on whatever I'm studying, plus LeetCode solutions.

## Notes

One folder per subject under [notes/](notes/), with notes organized inside concept and lesson folders. Start a topic with `make topic NAME=<slug>`, a note with `make note TOPIC=<topic> NOTE=<folder>/<slug>`.

| Topic | Status | Notes | Focus / next | Started | Last note |
| --- | --- | ---: | --- | --- | --- |
| [ClickHouse](notes/clickhouse/) | active | 12 | Schema and key design: Derive columns, `ORDER BY`, `PRIMARY KEY`, and partitioning from actual query patterns. → Exam for module "Schema and key design": interview. | 2026-10-18 | 2026-12-09 |
| [Ethereum](notes/ethereum/) | active | 1 | Ethereum basics: Explain the network model, state, transactions, blocks, and finality. → Module entry for "Ethereum basics". | 2026-11-23 | 2026-11-23 |
| [Go](notes/go/) | active | 18 | Concurrency foundations: Explain how goroutines are scheduled, how channels hand values over, and what the memory model guarantees. → Lesson "Syscalls vs the netpoller": core session. | 2026-08-23 | 2026-08-23 |

## LeetCode

**644 problems solved**, filed by difficulty - one folder each, with one file per language I solved it in. Full index: [leetcode/README.md](leetcode/README.md).

| | Count |
| --- | ---: |
| [Easy](leetcode/README.md#easy) | 302 |
| [Medium](leetcode/README.md#medium) | 308 |
| [Hard](leetcode/README.md#hard) | 25 |
| [Misc](leetcode/README.md#misc) | 9 |
| **Total** | **644** |

### Languages

![Top languages by solved problems](docs/leetcode-languages.svg)

## Learning with an agent

Any coding agent that reads [AGENTS.md](AGENTS.md) can teach here: Claude Code, Codex, Hermes. Open one in this repository and say `continue`. The agent runs `./tutor brief`, says in one line what it proposes and why, and waits for your answer.

- **The brief** reads the course outlines and the learning record and proposes one session: the next phase of an open lesson, a review, a module exam, the next lesson, or a placement for a new topic. It also lists the warm-up cards, open weak spots and parked questions. To pick the topic yourself: `./tutor brief --topic <slug>`.
- **A session** takes 20 to 40 minutes: about 5 minutes of review cards answered from memory, one main part, and a short wrap-up that records the session and a hand-off note. The next session starts from that note, whichever agent runs it.
- **A lesson** is one idea in three steps: core (predict, then measure in a lab), depth (edge cases, production, interview questions), and a check-in with no hints that gates the lesson. One lesson is one branch and one pull request, which the tool merges once CI passes.
- **The record** has two sources of truth, both written by `./tutor`: `notes/<topic>/curriculum/course.json` (the course outline) and `notes/progress.jsonl` (every session, review, check-in, exam and weak spot, append-only). The curriculum pages and the "Focus / next" column above are generated from them.
- **The rules:** [AGENTS.md](AGENTS.md) holds the conduct (one question at a time, hints by a ladder, strict grading, your own words stay yours), [docs/tutor/protocol.md](docs/tutor/protocol.md) the procedure, and [docs/tutor/learner.md](docs/tutor/learner.md) who is being taught.

```sh
make brief        # today's proposal, warm-up cards and steps
make tutor-check  # validate courses, lesson notes, card answers and generated pages
```

The tool needs Node 22.18 or newer and nothing else. A topic with `status: paused` in its README is left alone.

## Learning platform

A local-first React workspace over this repository, in [web/](web/). There are two builds:

- **Local** (`make platform`): Today, Review, Courses, Progress, Knowledge Map, and LeetCode. It reads the course outlines and the learning record through the dev server, so it shows what the agents recorded and saves your answers to note questions next to theirs.
- **Hosted** ([kitanoyoru.github.io/compscie](https://kitanoyoru.github.io/compscie/)): the LeetCode workspace only. It carries no notes and no learning record.

Tasks, practice sessions, and settings live only in your browser. Answers to note questions live in `notes/progress.jsonl`; the repository stays the source of truth.

- **Review:** a practiced problem comes back 1 day after "needs review", and 3, 7, 14, 30, then 60 days after clean solves. The Review page lists what is due and what is coming up this week; the nav badge counts what is due.
- **Notes:** every note opens inside the workspace from the Knowledge Map, with a table of contents and links between notes. The build checks every note link and heading anchor.
- **Note questions:** each "Questions this answers" and "Interview drills" bullet is a self-quiz card on the Review page, on the same schedule as problems, with up to 5 new questions a day. Answer from memory, then reveal the reference answer and grade yourself. A card answered in an agent's warm-up is not offered again that day, and the reverse. Rewording a question starts its card over.
- **Courses:** each topic's modules and lessons with their state (open, closed, exam passed, placed out), linked to the lesson notes and the reading.
- **Progress:** open weak spots by topic and concept, shaky cards, parked questions, and the timeline of sessions with their summaries and hand-off notes.
- **Today** shows the tutor's proposal for the next session beside your own tasks.
- **Your solutions:** the LeetCode session panel shows your own code for the problem, one tab per language, highlighted at build time. It starts collapsed, so a review starts from memory.
- **Theme** (sun/moon button in the header): flips between light and dark. Landing on your system's theme clears the stored choice, so the app follows the system again.
- **Settings** (button in the header): JSON backup export and import, and reset. Import is validated and asks before replacing anything.
- **Search** (button in the header, or `Cmd+K` / `Ctrl+K` anywhere): pages, topics, notes, note sections, and problems (type a number such as `42` to jump to a problem), plus the theme and Settings actions.
- **Shortcuts:** `Cmd/Ctrl+K` opens search, `/` focuses LeetCode search, `Esc` clears it, `Ctrl/Cmd+Z` triggers Undo while a toast shows, and `Ctrl/Cmd+Enter` saves a practice session.
- **Languages** show as brand icons from `tools/languages.json`. After solving in a new language, add it there and run `yarn --cwd web run vendor:icons`; a unit test fails until you do.
- Days and weeks follow your local time zone.
- A running timer and reflection draft survive navigation and reload in the same tab.

```sh
make platform-test                          # unit and accessibility tests
yarn --cwd web run check                    # type check
yarn --cwd web playwright install chromium  # first time only
make platform-e2e                           # browser tests of both builds
make platform-hosted                        # the LeetCode-only site GitHub Pages serves
```
