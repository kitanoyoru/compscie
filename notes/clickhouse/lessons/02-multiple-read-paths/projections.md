---
date: 2026-12-05
concepts: Sparse indexing, Schema design
status: complete
---

# Projections: a second access path in one table

> A projection stores an alternative physical layout and primary index alongside
> a MergeTree table. It can let ClickHouse choose the better layout for a query
> without changing the query's table name.

## Problem

Our base events table is deliberately optimized for frequent project reports:

```sql
ORDER BY (project_id, event_time, user_id)
```

That makes `WHERE user_id = …` an incompatible access path. We need a
user-oriented layout without giving up the base table's project-oriented order.

## Prediction

We will add a `by_user` projection ordered by:

```sql
ORDER BY (user_id, event_time, project_id)
```

For the user lookup, `EXPLAIN indexes = 1` should show a projection read and a
primary-key condition beginning with `user_id`. It should select far fewer
granules than the same query against `events_by_project`.

## Experiment

Run [`labs/sql/03-user-projection.sql`](../../labs/sql/03-user-projection.sql) after
the ordering-key lab. It creates a table with the same project-oriented base
order plus a user-oriented projection, then compares the user lookup to the
unprojected base table.

## Results

The experiment ran locally on ClickHouse 25.8 using the same 2M events as the
ordering-key lesson. The prediction was correct:

| Table queried | Plan/read path | Selected marks | Rows read | Bytes read |
| --- | --- | ---: | ---: | ---: |
| `events_by_project` | Base project-oriented primary key; generic exclusion search | 81 | 660,000 | 5,322,136 |
| `events_with_user_projection` | `by_user` projection; binary search on `(user_id, event_time)` | 1 | 8,192 | 98,304 |

The projected plan's `ReadFromMergeTree (by_user)` node confirms that ClickHouse
chose the projection even though the query named
`events_with_user_projection`. The base table still serves project-oriented
queries; the projection supplies the second physical access path.

### Storage cost observed

Both tables contain exactly 2,000,000 source rows. `system.parts` reported:

| Table | On-disk size |
| --- | ---: |
| Base project-ordered table | 8.93 MiB |
| Same table with full `by_user` projection | 19.98 MiB |

The alternative layout added about 11.05 MiB (roughly 2.24× the base table's
total size). A full-column projection keeps another ordered copy of the data;
the exact multiplier also depends on compression and metadata. This is why a
projection is justified only for an important access path.

## Cost model

The projection is not a logical index over the original rows. It stores a
second ordered layout with its own primary index, so it consumes extra storage
and adds work during inserts and merges. ClickHouse can select it automatically
when it is applicable; the query still names the base table.

## Lesson check-in: answers

1. The query used the projection's `(user_id, event_time, project_id)` primary
   key, not the base table's project-oriented key.
2. The projection duplicated the columns selected by `SELECT *` in a second
   sort order, including its own marks and primary index.
3. A projection fits when the same rows need a small number of alternative
   access paths and transparent query selection is useful. A separate serving
   table is often easier to operate when the second representation needs a
   different schema, transformations, many distinct layouts, or an explicit
   data lifecycle.

## Sources

- ClickHouse: [using projections selectively](https://clickhouse.com/docs/guides/clickhouse/performance-and-monitoring/optimization-approaches)
- ClickHouse: [projections as an alternative ordering](https://clickhouse.com/docs/guides/clickhouse/data-modelling/sparse-primary-indexes)
