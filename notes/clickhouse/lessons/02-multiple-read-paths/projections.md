---
date: 2026-12-05
concepts: Sparse indexing, Schema design
lesson: 04-query-performance/projections
legacy: true
---

# Projections: a second access path in one table

> A projection stores an alternative physical layout and primary index alongside
> a MergeTree table. It can let ClickHouse choose the better layout for a query
> without changing the query's table name.

## Questions this answers

- What does a projection store?
  - A second ordered layout of the selected columns with its own marks and primary index, kept inside the table's parts. It is not a logical index over the original rows.
- How does a query end up reading a projection?
  - The query still names the base table. ClickHouse selects the projection automatically when it is applicable, and `EXPLAIN` then shows a `ReadFromMergeTree` node named after the projection.
- What does a full-column projection cost?
  - Another ordered copy of the data: here the table grew from 8.93 MiB to 19.98 MiB. It also adds work to every insert and merge.
- When does a projection fit, and when is a separate serving table the better choice?
  - A projection fits when the same rows need a small number of alternative access paths and transparent query selection is useful. A separate table is easier to operate when the second representation needs a different schema, transformations, many layouts or its own data lifecycle.

## Core

### Scenario

Our base events table is deliberately optimized for frequent project reports:

```sql
ORDER BY (project_id, event_time, user_id)
```

That makes `WHERE user_id = …` an incompatible access path. We need a
user-oriented layout without giving up the base table's project-oriented order.

### My prediction

We will add a `by_user` projection ordered by:

```sql
ORDER BY (user_id, event_time, project_id)
```

For the user lookup, `EXPLAIN indexes = 1` should show a projection read and a
primary-key condition beginning with `user_id`. It should select far fewer
granules than the same query against `events_by_project`.

### Experiment

Run [`labs/sql/03-user-projection.sql`](../../labs/sql/03-user-projection.sql) after
the ordering-key lab. It creates a table with the same project-oriented base
order plus a user-oriented projection, then compares the user lookup to the
unprojected base table.

### Results

The experiment ran locally on ClickHouse 25.8 using the same 2M events as the
ordering-key lesson. The prediction was correct:

| Table queried | Plan/read path | Selected marks | Rows read | Bytes read |
| --- | --- | ---: | ---: | ---: |
| `events_by_project` | Base project-oriented primary key; generic exclusion search | 81 | 660,000 | 5,322,136 |
| `events_with_user_projection` | `by_user` projection; binary search on `(user_id, event_time)` | 1 | 8,192 | 98,304 |

Both tables contain exactly 2,000,000 source rows. `system.parts` reported:

| Table | On-disk size |
| --- | ---: |
| Base project-ordered table | 8.93 MiB |
| Same table with full `by_user` projection | 19.98 MiB |

### Why

The projected plan's `ReadFromMergeTree (by_user)` node confirms that ClickHouse
chose the projection even though the query named
`events_with_user_projection`. The base table still serves project-oriented
queries; the projection supplies the second physical access path.

The projection is not a logical index over the original rows. It stores a
second ordered layout with its own primary index, so it consumes extra storage
and adds work during inserts and merges. ClickHouse can select it automatically
when it is applicable; the query still names the base table.

## Depth

### Edge cases and failure modes

The alternative layout added about 11.05 MiB (roughly 2.24× the base table's
total size). A full-column projection keeps another ordered copy of the data;
the exact multiplier also depends on compression and metadata. This is why a
projection is justified only for an important access path.

### In production

A projection fits when the same rows need a small number of alternative
access paths and transparent query selection is useful. A separate serving
table is often easier to operate when the second representation needs a
different schema, transformations, many distinct layouts, or an explicit
data lifecycle.

## Interview drills

- A table ordered by `(project_id, event_time, user_id)` must also answer lookups by `user_id`. What are the options, and what does each cost?
  - Add a projection ordered by `user_id`, or maintain a separate user-ordered serving table. Both keep a second ordered copy, so both cost storage and extra insert and merge work. The projection is chosen by the planner; the serving table must be named in the query and managed as its own table.
- How do you prove that a query used a projection?
  - Run `EXPLAIN indexes = 1`: the plan shows a `ReadFromMergeTree` node named after the projection and a primary-key condition that starts with the projection's leading column. Selected marks and rows read drop accordingly, here from 81 marks to 1.
- Why not add a projection for every filter a table might see?
  - Each full-column projection is another ordered copy of the data with its own index. Here one projection took the table from 8.93 MiB to 19.98 MiB and added work to every insert and merge, so it has to be justified by an important access path.

## Check-in

This lesson was taught before answers were recorded. Only the corrections
survive, so "My answer" and the grades are empty.

| Question | My answer | Grade | Correction |
| --- | --- | --- | --- |
| Which primary key did the user lookup use? | not recorded | not recorded | The projection's `(user_id, event_time, project_id)` primary key, not the base table's project-oriented key. |
| What did the projection duplicate? | not recorded | not recorded | The columns selected by `SELECT *` in a second sort order, including its own marks and primary index. |
| When does a projection fit, and when a separate serving table? | not recorded | not recorded | A projection fits when the same rows need a small number of alternative access paths and transparent query selection is useful. A separate serving table is often easier to operate when the second representation needs a different schema, transformations, many distinct layouts, or an explicit data lifecycle. |

## Sources

- ClickHouse: [using projections selectively](https://clickhouse.com/docs/guides/clickhouse/performance-and-monitoring/optimization-approaches)
- ClickHouse: [projections as an alternative ordering](https://clickhouse.com/docs/guides/clickhouse/data-modelling/sparse-primary-indexes)
