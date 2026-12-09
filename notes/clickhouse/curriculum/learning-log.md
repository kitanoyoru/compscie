---
date: 2026-12-05
---

# ClickHouse learning log

This is the running record of what we have covered. Deep concept and lesson
notes preserve the explanation and lab; this log preserves sequence, decisions,
and what to revisit.

## Current position

- **Stage:** query performance; measured the precision trade-off of skip-index granularity.
- **Next lesson:** choose between skip-index types for different predicate shapes.
- **Working rule:** treat each claim as a hypothesis; verify it in the local
  lab and retain the SQL that demonstrated it.

## Foundations covered before the structured path

| Date | Topic | Outcome | Evidence / follow-up |
| --- | --- | --- | --- |
| 2026-10-24 | `ORDER BY` and `PRIMARY KEY` | Learned that the sort order controls physical layout and a primary key can be a shorter prefix. | [`primary-key-vs-order-by.md`](../concepts/indexing/primary-key-vs-order-by.md); apply it to competing event schemas. |
| 2026-10-24 | Data parts and granules | Covered immutable parts, merges, marks, and the minimum read unit. | [`data-part.md`](../concepts/merge-tree/data-part.md) and [`granule.md`](../concepts/merge-tree/granule.md); measure read rows in labs. |
| 2026-10-31 | Sparse indexes | Covered the per-granule primary index and why key-prefix filters matter. | [`sparse-index.md`](../concepts/indexing/sparse-index.md); use `EXPLAIN indexes = 1` in performance lessons. |
| 2026-11-17 | Date and time functions | Covered numeric date extractors, display labels, and explicit timezones. | [`date-time-functions.md`](../concepts/sql/date-time-functions.md); define the event-table time contract. |
| 2026-11-19 | Partitioning | Covered partition lifecycle, pruning trade-offs, and whole-partition operations. | [`partitioning.md`](../concepts/merge-tree/partitioning.md); use partitioning for data management, not as a substitute for key design. |

## Lesson history

| Date | Topic | Outcome | Evidence / follow-up |
| --- | --- | --- | --- |
| 2026-12-05 | Ordering-key trade-offs | Compared two schemas using the same 2M events. Matching leading keys cut the project query to 16,384 rows and the user query to 8,192, versus 660,000 with the incompatible key. | [`ordering-key-tradeoffs.md`](../lessons/01-schema-design/ordering-key-tradeoffs.md) and [`02-ordering-key-tradeoffs.sql`](../labs/sql/02-ordering-key-tradeoffs.sql). |
| 2026-12-05 | `MinMax`, primary keys, and measurement | Distinguished partition `MinMax` pruning from primary-key granule pruning, and learned not to rank single cold-cache runs by duration. | [`ordering-key-tradeoffs.md`](../lessons/01-schema-design/ordering-key-tradeoffs.md). |
| 2026-12-05 | User-ordered projection | Confirmed automatic projection selection: the user lookup changed from 81 marks / 660,000 rows to 1 mark / 8,192 rows. The full projection increased on-disk size from 8.93 MiB to 19.98 MiB. | [`projections.md`](../lessons/02-multiple-read-paths/projections.md) and [`03-user-projection.sql`](../labs/sql/03-user-projection.sql). |
| 2026-12-05 | Materialized-view serving table | Backfilled 2M rows, then confirmed a new source insert was routed to the explicit target. The user query used 1 mark / 8,192 rows on the target versus 80 marks / 655,360 rows on the project-ordered source. | [`materialized-view-serving-table.md`](../lessons/02-multiple-read-paths/materialized-view-serving-table.md) and [`04-user-serving-table.sql`](../labs/sql/04-user-serving-table.sql). |

## Recent lesson history

| Date | Topic | Outcome | Evidence / follow-up |
| --- | --- | --- | --- |
| 2026-12-09 | Set data-skipping index | With identical DDL, clustered data read 68 / 245 marks and 557,056 rows; random data read all 245 marks and 2M rows. | [`data-skipping-indexes.md`](../lessons/03-query-performance/data-skipping-indexes.md) and [`05-set-skip-index.sql`](../labs/sql/05-set-skip-index.sql). |
| 2026-12-09 | Skip-index granularity | With the same clustered data and `set(10)` index, summaries over one table granule read 68 marks / 557,056 rows; summaries over four read 128 marks / 1,048,576 rows. | [`skip-index-granularity.md`](../lessons/03-query-performance/skip-index-granularity.md) and [`06-skip-index-granularity.sql`](../labs/sql/06-skip-index-granularity.sql). |

## Lesson-entry template

Append one row here for every finished lesson, then link its note and SQL lab.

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
