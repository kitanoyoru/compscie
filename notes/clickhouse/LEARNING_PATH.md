---
date: 2026-12-05
---

# ClickHouse learning path

This is our syllabus and definition of done. We will learn by making and
measuring a small event-analytics workload in the local lab, rather than by
collecting isolated syntax facts.

## Guiding model

For the tables we build, `ORDER BY` decides the on-disk order and normally the
sparse primary index; `PARTITION BY` divides data-management units; data is
written and queried as MergeTree parts and granules. We will use `EXPLAIN
indexes = 1`, `system.parts`, and query-log measurements to test our mental
models.

## Course sequence

| Module | Goal | Evidence of completion | Status |
| --- | --- | --- | --- |
| 0. Environment and SQL orientation | Run the lab, inspect server metadata, and write basic `SELECT`, `WHERE`, `GROUP BY`, and `ORDER BY` queries. | A small query workbook and a clean smoke test. | Planned |
| 1. Types, ingestion, and time | Choose correct numeric, string, nullable, low-cardinality, UUID, and time types; load CSV/JSON and handle time zones. | An event table and import experiment with an explicit time contract. | Planned |
| 2. MergeTree mental model | Explain parts, merges, granules, marks, and sparse primary indexes. | Inspect part metadata and predict a query's read granules. | Covered — consolidate in one baseline lab |
| 3. Schema and key design | Derive columns, `ORDER BY`, `PRIMARY KEY`, and partitioning from actual query patterns. | Compare at least two candidate table designs with the same data and measurements. | In progress |
| 4. Query performance | Read `EXPLAIN`, query-log metrics, pruning, projections, and data-skipping indexes; recognize bad scans. | Improve a deliberately slow query and explain the before/after. | Planned |
| 5. Analytical SQL | Build reliable aggregations, window functions, joins, arrays, maps, and date/time analysis. | A dashboard-shaped query set over the event data. | Planned |
| 6. Transformations and lifecycle | Use materialized views, aggregate-state tables, TTL, mutations, deletes, and partition operations with their costs understood. | An ingest-to-summary pipeline plus a retention/backfill exercise. | Planned |
| 7. Operations | Monitor inserts, merges, memory, disk, and query behavior; learn backups and safe schema changes. | An operational checklist backed by system-table queries. | Planned |
| 8. Distributed ClickHouse | Understand replication, ClickHouse Keeper, sharding, distributed queries, and failure trade-offs. | A two-node design exercise (local only if useful). | Planned |
| 9. Capstone | Design, load, validate, and tune a realistic dataset end to end. | A documented schema decision record, benchmark, and runbook. | Planned |

## Existing material mapped to the path

| Existing note | Module | What it already gives us |
| --- | --- | --- |
| [`data-part.md`](data-part.md) | 2 | Immutable parts, merges, layouts, and part lifecycle. |
| [`granule.md`](granule.md) | 2 | Read granularity, marks, and primary-index behavior. |
| [`sparse-index.md`](sparse-index.md) | 2, 4 | How sparse-index pruning works. |
| [`primary-key-vs-order-by.md`](primary-key-vs-order-by.md) | 3 | Separating physical sort order from a shorter primary-key prefix. |
| [`partitioning.md`](partitioning.md) | 3, 6 | Partition trade-offs and whole-partition operations. |
| [`date-time-functions.md`](date-time-functions.md) | 1, 5 | Calendar and clock extraction with timezone awareness. |

## Our next lesson: baseline schema design

We will create one compact `events` dataset representing product activity
(`event_time`, `user_id`, `event_type`, `project_id`, and a metric). Before
writing the table, we will state three expected query patterns. Then we will
compare two ordering keys against identical data, using `EXPLAIN indexes = 1`
and query-log read metrics. The goal is to turn the internals notes into a
repeatable schema-design decision, not to memorize a default key.

Completion means that you can explain why the winning key serves the chosen
filters, what it makes worse, and whether partitioning helps the workload.

## How we will keep this current

- A module is **covered** once its existing notes are accurate and runnable;
  it becomes **complete** only after you can apply it in a new lab.
- Each finished lesson gets a dated entry in [`LEARNING_LOG.md`](LEARNING_LOG.md).
- A new concept gets a dedicated note when it needs more than a few paragraphs
  or a runnable experiment; otherwise it is recorded in the log and linked to
  the lesson that introduced it.
- Open questions stay visible until answered, disproved by a lab, or explicitly
  deferred.

## Source baseline

The current official ClickHouse guidance frames `ORDER BY`, `PARTITION BY`, and
`PRIMARY KEY` as distinct MergeTree layout choices and recommends comparing
indexes and read metrics when choosing a key. These are the practices this
course will use; the individual lesson notes will link their primary sources.
