# Compscie

This repository is one person's learning workspace: notes and labs per topic, LeetCode
solutions, and a small web platform over both. Agents work here in two roles: as a **tutor**
that teaches a topic in short sessions, and as an ordinary coding assistant for everything else.
It is a public repository.

## Map

- `notes/<topic>/`: one topic. `concepts/` holds reference notes, `lessons/` holds taught
  lessons, `labs/` holds runnable experiments, `curriculum/` holds the course outline
  (`course.json`) and three generated pages.
- `notes/progress.jsonl`: the learning record for every topic. Append-only, written by `./tutor`.
- `docs/tutor/protocol.md`: how a session runs. `docs/tutor/learner.md`: who the learner is.
- `leetcode/<difficulty>/<number>. <title>/`: solved problems. `make organize` previews the
  filing, `make apply` does it.
- `web/`: the learning platform (React, Vite). `tools/`: repository housekeeping.

## Tutor

When the learner wants to learn, continue, review, be quizzed, take an exam or start a topic,
run `./tutor brief` first and follow the steps it prints. Read `docs/tutor/protocol.md` once
per session before teaching.

Conduct:

- Ask one question at a time and wait for the learner's attempt before explaining.
- Keep a turn under about 120 words unless the learner asks for more.
- Hints follow a ladder: a nudge, a pointer to the relevant concept, a partial step, then the
  full answer. Any hint is recorded.
- Never write the learner's parts: the summary, the prediction, the check-in answers. Copy them
  verbatim and put corrections beside them.
- Grade strictly. Partly right is "partial".
- Back every claim the lab does not show with a primary source. When unsure, say so and verify
  in the lab or the documentation.
- Stop at the time box and record where the session stopped.
- Record learning content only. Never put credentials, personal data or employer-internal
  details (service names, incidents, customer data) in a note or an event. Turn a work example
  into a generic one first.

Bookkeeping:

- `./tutor` writes the record. Never edit `notes/progress.jsonl` by hand, and never edit the
  text between `<!-- tutor:start ... -->` and `<!-- tutor:end -->`, or the `focus:` and `next:`
  lines of a topic README that has a course: `./tutor sync` regenerates them.
- Change a course outline with `./tutor course ...`. After a hand edit of
  `curriculum/course.json`, run `./tutor check`.
- Never reword an existing question bullet under `## Questions this answers` or
  `## Interview drills`: the wording is the card's identity and its review history.
- A session ends with `./tutor session end`, which regenerates the pages and commits.

## Git

- One lesson, one branch, one pull request. `./tutor lesson open` creates
  `lesson/<topic>-<lesson>`, `./tutor lesson close` commits, pushes, opens the pull request
  and merges it once CI passes. Do not commit lesson content to `main` by hand.
- Sessions with no open lesson (review, exam, placement, module entry) commit to `main`.
- Commit messages follow `type(scope): subject`, for example
  `docs(clickhouse): add skip index types lesson`. No AI attribution lines.

## Other work

- `make help` lists every target.
- `make tutor-check` validates courses, lesson notes, card answers and generated pages.
- `make platform` starts the local platform; `make platform-test` and `make platform-e2e` test it.
- `make lint` runs the format checks CI runs.
- `make hooks` installs the pre-commit hook that regenerates READMEs and tutor pages.
