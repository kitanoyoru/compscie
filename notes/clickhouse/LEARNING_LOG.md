---
date: 2026-12-05
---

# ClickHouse learning log

This is the running record of what we have covered. It complements the deeper
topic notes: the notes preserve explanations and experiments, while this file
preserves sequence, decisions, and what we should revisit.

## Current position

- **Stage:** applied schema design; measured a second read path with a projection.
- **Next lesson:** compare a projection with a separately maintained serving table.
- **Working rule:** treat each claim as a hypothesis; verify it in the local
  lab and retain the SQL that demonstrated it.

## Covered before the structured path

| Date | Topic | Outcome | Evidence / follow-up |
| --- | --- | --- | --- |
| 2026-10-24 | `ORDER BY` and `PRIMARY KEY` | Learned that the sort order controls physical layout and a primary key can be a shorter prefix. | [`primary-key-vs-order-by.md`](primary-key-vs-order-by.md); apply it to competing event schemas. |
| 2026-10-24 | Data parts | Covered immutable parts, merges, names, layouts, and the cost of too many small inserts. | [`data-part.md`](data-part.md); consolidate with the smoke-test lab. |
| 2026-10-24 | Granules | Covered the minimum read unit, marks, adaptive granularity, and point-lookup trade-offs. | [`granule.md`](granule.md); measure read rows in the next schema lab. |
| 2026-10-31 | Sparse indexes | Covered the per-granule primary index and why key-prefix filters matter. | [`sparse-index.md`](sparse-index.md); use `EXPLAIN indexes = 1` in every performance lesson. |
| 2026-11-17 | Date and time functions | Covered numeric date extractors, display labels, and explicit timezones. | [`date-time-functions.md`](date-time-functions.md); define the event-table time contract. |
| 2026-11-19 | Partitioning | Covered partition lifecycle, pruning trade-offs, and whole-partition operations. | [`partitioning.md`](partitioning.md); decide whether the event workload needs a time partition. |

## Lesson history

| Date | Topic | Outcome | Evidence / follow-up |
| --- | --- | --- | --- |
| 2026-12-05 | Ordering-key trade-offs | Compared two schemas using the same 2M events. The matching leading key cut the project query to 16,384 rows and the user query to 8,192, versus 660,000 with the incompatible key. | [`schema-design-ordering-key.md`](schema-design-ordering-key.md) and [`02-ordering-key-tradeoffs.sql`](labs/sql/02-ordering-key-tradeoffs.sql); next, examine a second access path for workloads that need both queries fast. |
| 2026-12-05 | `MinMax` versus `PrimaryKey` | Identified the two pruning layers: `MinMax` comes from the `PARTITION BY` expression and `PrimaryKey` comes from `ORDER BY`. | Added the explanation to [`schema-design-ordering-key.md`](schema-design-ordering-key.md). |
| 2026-12-05 | Benchmark interpretation | Learned not to rank single local runs by duration: cold OS caches made a 2-mark query appear slower than an 81-mark scan. | Recorded repeated-run evidence and measurement rules in [`schema-design-ordering-key.md`](schema-design-ordering-key.md). |
| 2026-12-05 | Ordering-key check-in | Confirmed the difference between partition and granule pruning, and corrected the two-workload design: one compound key cannot make independent project and user predicates both leading-key lookups. | The answer review and next-step options are in [`schema-design-ordering-key.md`](schema-design-ordering-key.md). |

## Lesson history

| Date | Topic | Outcome | Evidence / follow-up |
| --- | --- | --- | --- |
| 2026-12-05 | User-ordered projection | Confirmed automatic projection selection: the user lookup changed from 81 marks / 660,000 rows to 1 mark / 8,192 rows. The full projection increased on-disk size from 8.93 MiB to 19.98 MiB. | [`projections-second-access-path.md`](projections-second-access-path.md) and [`03-user-projection.sql`](labs/sql/03-user-projection.sql); next, compare the operational trade-offs with a separate serving table. |

## Lesson-entry template

Append one row here for every lesson, then add links to any dedicated note and
SQL file. Use the same date as the actual lab or discussion.

| Date | Topic | Outcome | Evidence / follow-up |
| --- | --- | --- | --- |
| YYYY-MM-DD | Lesson title | What you can now explain or do; include the key decision. | Note, SQL lab, measurement, open question, or next step. |

## Open questions carried forward

- How should a raw timestamp range interact with an ordering key that starts
  with a time-bucketing expression?
- When does TTL aligned to partitions allow cheap data removal, and what are
  the operational trade-offs?
- How do hash partitions affect pruning and maintenance compared with a normal
  time partition?
