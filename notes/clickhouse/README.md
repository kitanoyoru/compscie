---
title: ClickHouse
status: active
started: 2026-10-18
focus: Query performance: pruning, measurement, and data-skipping indexes.
next: Improve a deliberately slow query with a data-skipping index and measure the result.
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
questions a table must answer, then we measure the resulting read path. The
full sequence, completion criteria, and next lesson live in
[`curriculum/learning-path.md`](curriculum/learning-path.md).
[`curriculum/learning-log.md`](curriculum/learning-log.md) is
the durable record of every topic, experiment, decision, and open question we
cover together.

When we finish a lesson, we will:

1. add or update a focused concept or lesson note;
2. add a repeatable SQL experiment under `labs/sql/` when it is testable;
3. update the module and lesson status in `curriculum/learning-path.md`; and
4. append the outcome and next question to `curriculum/learning-log.md`.

## Folder guide

- [`curriculum/`](curriculum/) — learning path and running log.
- [`concepts/`](concepts/) — durable reference notes on MergeTree, indexing,
  and SQL.
- [`lessons/`](lessons/) — measured, workload-driven exercises in course order.
- [`labs/`](labs/) — Docker setup and executable SQL experiments.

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
