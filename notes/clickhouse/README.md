---
title: ClickHouse
status: active
started: 2026-10-18
focus: Applied MergeTree schema design and multiple read paths.
next: Compare projections with a separately maintained serving table.
concepts: MergeTree storage, Sparse indexing, Date/time queries, Schema design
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
[`LEARNING_PATH.md`](LEARNING_PATH.md). [`LEARNING_LOG.md`](LEARNING_LOG.md) is
the durable record of every topic, experiment, decision, and open question we
cover together.

When we finish a lesson, we will:

1. add or update a focused note in this directory;
2. add a repeatable SQL experiment under `labs/sql/` when it is testable;
3. update the module and lesson status in `LEARNING_PATH.md`; and
4. append the outcome and next question to `LEARNING_LOG.md`.

## Resources

- Official docs: <https://clickhouse.com/docs>
- Source code: <https://github.com/ClickHouse/ClickHouse>
- Examples: <https://github.com/ClickHouse/examples>
- Paper: _ClickHouse - Lightning Fast Analytics for Everyone_ (VLDB 2024)
- Course: [Data Warehousing with ClickHouse](https://learn.clickhouse.com/data-warehousing-with-clickhouse-1/569044) - ClickHouse Academy, 3 levels (needs an Academy login). Path overview: <https://clickhouse.com/learn/data-warehousing>

## Notes

One file per note, flat in this folder. Start one with `make note TOPIC=clickhouse NOTE=<slug>`; the list below rebuilds on commit.

<!-- notes:start - generated, newest first -->

- 2026-12-05 - [ClickHouse learning log](LEARNING_LOG.md)
- 2026-12-05 - [ClickHouse learning path](LEARNING_PATH.md)
- 2026-12-05 - [Projections: a second access path in one table](projections-second-access-path.md)
- 2026-12-05 - [Schema design: choosing an ordering key from a workload](schema-design-ordering-key.md)
- 2026-11-19 - [ClickHouse Partitioning](partitioning.md)
- 2026-11-17 - [ClickHouse date and time functions](date-time-functions.md)
- 2026-10-31 - [ClickHouse Sparse Index](sparse-index.md)
- 2026-10-24 - [ClickHouse Data Part](data-part.md)
- 2026-10-24 - [ClickHouse Granule](granule.md)
- 2026-10-24 - [ClickHouse PRIMARY KEY vs ORDER BY](primary-key-vs-order-by.md)

<!-- notes:end -->
