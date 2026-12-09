# compscie

My learning log: deep-dive notes on whatever I'm studying, plus LeetCode solutions.

## Notes

One folder per subject under [notes/](notes/), with notes organized inside concept and lesson folders. Start a topic with `make topic NAME=<slug>`, a note with `make note TOPIC=<topic> NOTE=<folder>/<slug>`.

| Topic | Status | Notes | Focus / next | Started | Last note |
| --- | --- | ---: | --- | --- | --- |
| [ClickHouse](notes/clickhouse/) | active | 11 | Schema and key design: Derive columns, `ORDER BY`, `PRIMARY KEY`, and partitioning from actual query patterns. → Exam for module "Schema and key design": lab. | 2026-10-18 | 2026-12-09 |
| [Ethereum](notes/ethereum/) | active | 1 | Ethereum basics: Explain the network model, state, transactions, blocks, and finality. → Module entry for "Ethereum basics". | 2026-11-23 | 2026-11-23 |
| [Go](notes/go/) | active | 18 | Concurrency foundations: Explain how goroutines are scheduled, how channels hand values over, and what the memory model guarantees. → Module entry for "Concurrency foundations". | 2026-08-23 | 2026-08-23 |

## LeetCode

**641 problems solved**, filed by difficulty - one folder each, with one file per language I solved it in. Full index: [leetcode/README.md](leetcode/README.md).

| | Count |
| --- | ---: |
| [Easy](leetcode/README.md#easy) | 302 |
| [Medium](leetcode/README.md#medium) | 306 |
| [Hard](leetcode/README.md#hard) | 24 |
| [Misc](leetcode/README.md#misc) | 9 |
| **Total** | **641** |

### Languages

![Top languages by solved problems](docs/leetcode-languages.svg)

## Learning platform

A local-first React workspace over this repository, in [web/](web/): Today, Review, Knowledge Map, and LeetCode. Run it with `make platform`, or open the [hosted build](https://kitanoyoru.github.io/compscie/). Tasks, sessions, and settings live only in your browser; the repository stays the source of truth.

- **Review:** a practiced problem comes back 1 day after "needs review", and 3, 7, 14, 30, then 60 days after clean solves. The Review page lists what is due and what is coming up this week; the nav badge counts what is due.
- **Notes:** every note opens inside the workspace from the Knowledge Map, with a table of contents and links between notes. The build checks every note link and heading anchor.
- **Note questions:** each "Questions this answers" bullet is a self-quiz card on the Review page, on the same schedule as problems, with up to 5 new questions a day. Rewording a question starts its card over.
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
make platform-e2e                           # browser smoke tests
```
