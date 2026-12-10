---
date: 2026-12-09
concepts: Sparse indexing, Query performance
status: in-progress
---

# MinMax skip indexes: narrow ranges, useful pruning

> A `minmax` skip-index summary stores the smallest and largest expression
> value in its block. It can reject a range predicate only if the requested
> range does not overlap that block's stored range.

## Controlled experiment

[`07-minmax-skip-index.sql`](../../labs/sql/07-minmax-skip-index.sql) creates
two tables with the same DDL: both are ordered by `(project_id, event_time)`
and use `INDEX value_minmax value TYPE minmax GRANULARITY 1`.

The filter is intentionally not on the ordering key:

```sql
WHERE value >= 900
```

| Table | Values after rows are ordered by `project_id` |
| --- | --- |
| `minmax_value_correlated` | Each project has one value, so individual granules have narrow ranges. |
| `minmax_value_random` | Each project has values spread roughly from 0 to 999, so granule ranges are wide. |

## Prediction

The correlated table should let `value_minmax` discard most granules whose
maximum value is less than 900. The random table should retain nearly all
granules because each summary has a maximum near 999 and overlaps the query.

## Measurement

Run the lab, then record `EXPLAIN indexes = 1` and query-log measurements.

## Lesson check-in

After seeing the result, explain:

1. What two numbers does a `minmax` summary store for each indexed block?
2. Why does `WHERE value >= 900` reject a block whose summary is `[420, 420]`?
3. Why can it not reject a block whose summary is `[0, 999]`?

## Sources

- ClickHouse: [data-skipping index examples](https://clickhouse.com/docs/concepts/features/performance/skip-indexes/skipping-indexes-examples)
- ClickHouse: [using data-skipping indexes](https://clickhouse.com/docs/concepts/best-practices/using-data-skipping-indices)
