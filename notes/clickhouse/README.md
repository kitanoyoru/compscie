---
title: ClickHouse
status: active
started: 2026-10-18
focus: Schema and key design: Derive columns, `ORDER BY`, `PRIMARY KEY`, and partitioning from actual query patterns.
next: Exam for module "Schema and key design": interview.
concepts: MergeTree storage, Sparse indexing, Date/time queries, Schema design, Query performance
---

# ClickHouse

<!-- status: planned | active | paused | done. The root README reads the block above.
     concepts: comma-separated, in the order the Knowledge Map draws them; each note lists the ones it covers. -->

## Why I'm learning this

- Understand ClickHouse internals well enough to design schemas and debug slow queries from first principles, not from folklore.
- Know which knobs matter in production: ordering keys, merges, parts, memory, replication.

## Hands-on lab

[`labs/`](labs/) runs a local server. Every note should end with a query I actually ran there.

```sh
cd notes/clickhouse/labs
docker compose up -d
docker compose exec clickhouse clickhouse-client --user lab --password lab
```

## Learning path and record

The course is deliberately **query-first**: every design choice begins with the
questions a table must answer, then we measure the resulting read path.
[`curriculum/learning-path.md`](curriculum/learning-path.md) holds the modules,
their completion criteria and the next step.
[`curriculum/learning-log.md`](curriculum/learning-log.md) lists every session
and lesson, and [`curriculum/learner.md`](curriculum/learner.md) lists weak
spots and open questions.

A tutor agent runs the sessions and keeps these pages current: see
[`AGENTS.md`](../../AGENTS.md) and [`docs/tutor/protocol.md`](../../docs/tutor/protocol.md).

## Folder guide

- [`curriculum/`](curriculum/): the course outline and the generated learning path, log and
  learner record.
- [`concepts/`](concepts/): durable reference notes on MergeTree, indexing,
  and SQL.
- [`lessons/`](lessons/): measured, workload-driven lessons in course order.
- [`labs/`](labs/): Docker setup and executable SQL experiments.

## Resources

- Official docs: <https://clickhouse.com/docs>
- Source code: <https://github.com/ClickHouse/ClickHouse>
- Examples: <https://github.com/ClickHouse/examples>
- Paper: _ClickHouse - Lightning Fast Analytics for Everyone_ (VLDB 2024)
- Course: [Data Warehousing with ClickHouse](https://learn.clickhouse.com/data-warehousing-with-clickhouse-1/569044) - ClickHouse Academy, 3 levels (needs an Academy login). Path overview: <https://clickhouse.com/learn/data-warehousing>

## Notes

Notes are grouped by concept and lesson. Start one with
`make note TOPIC=clickhouse NOTE=<folder>/<slug>`; the list below rebuilds on
commit.

<!-- notes:start - generated, newest first -->

- 2026-12-09 - [Data-skipping indexes: structure before syntax](lessons/03-query-performance/data-skipping-indexes.md)
- 2026-12-09 - [MinMax skip indexes: narrow ranges, useful pruning](lessons/03-query-performance/minmax-skip-indexes.md)
- 2026-12-09 - [Skip-index granularity: precision versus overhead](lessons/03-query-performance/skip-index-granularity.md)
- 2026-12-05 - [Schema design: choosing an ordering key from a workload](lessons/01-schema-design/ordering-key-tradeoffs.md)
- 2026-12-05 - [Materialized views: an explicit user-serving table](lessons/02-multiple-read-paths/materialized-view-serving-table.md)
- 2026-12-05 - [Projections: a second access path in one table](lessons/02-multiple-read-paths/projections.md)
- 2026-11-19 - [ClickHouse Partitioning](concepts/merge-tree/partitioning.md)
- 2026-11-17 - [ClickHouse date and time functions](concepts/sql/date-time-functions.md)
- 2026-10-31 - [ClickHouse Sparse Index](concepts/indexing/sparse-index.md)
- 2026-10-24 - [ClickHouse PRIMARY KEY vs ORDER BY](concepts/indexing/primary-key-vs-order-by.md)
- 2026-10-24 - [ClickHouse Data Part](concepts/merge-tree/data-part.md)
- 2026-10-24 - [ClickHouse Granule](concepts/merge-tree/granule.md)

<!-- notes:end -->
