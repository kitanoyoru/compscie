---
date: 2026-12-09
concepts: Sparse indexing, Query performance
status: complete
---

# Skip-index granularity: precision versus overhead

> `GRANULARITY` controls how many table granules a single skip-index summary
> covers. A smaller value can reject data more precisely; a larger value stores
> fewer, broader summaries.

## Controlled experiment

[`06-skip-index-granularity.sql`](../../labs/sql/06-skip-index-granularity.sql)
creates two tables with the same 2M clustered rows, primary ordering key, and
`set(10)` index on `region`.

| Table | Only difference |
| --- | --- |
| `skip_region_granularity_1` | `GRANULARITY 1`: one index summary per table granule. |
| `skip_region_granularity_4` | `GRANULARITY 4`: one index summary per four table granules. |

Both queries filter `region = 'eu'`, a value that is localized by the existing
`ORDER BY (project_id, event_time)` layout. The primary key cannot use that
predicate, so `region_set` is responsible for any pruning.

## Prediction

The `GRANULARITY 1` index should select fewer table marks. With
`GRANULARITY 4`, one summary must keep all four underlying marks if *any* of
them could contain `eu`; it trades pruning precision for a smaller index.

## Results

The experiment ran locally on ClickHouse 25.8. Both queries returned 400,000
rows. As expected, their primary-key conditions were `true`: `region` is not
in `ORDER BY (project_id, event_time)`. The skip index caused the difference.

| Index granularity | `region_set` selected marks | Rows read |
| --- | ---: | ---: |
| 1 | 68 / 245 | 557,056 |
| 4 | 128 / 245 | 1,048,576 |

`GRANULARITY 4` doubled the retained table marks. One index summary covers four
table granules, so if the summary contains `eu`, ClickHouse cannot discard any
of those four—even when some individual table granules do not contain it.

`GRANULARITY 1` is not automatically best. It produces more index summaries,
which means more index data to maintain and examine during inserts, merges, and
queries. Choose it only when the additional pruning is worth that cost for the
real workload.

## Lesson check-in

1. `GRANULARITY 4` retains a non-matching table granule because its one
   four-granule summary contains `eu` from a neighbouring granule.
2. `GRANULARITY 1` does not make `set` universally useful: the predicate still
   requires low local cardinality and a distribution that lets summaries reject
   data.
3. The smaller value creates more index summaries to write, merge, store, and
   evaluate; it must earn that overhead in measured pruning.

## Sources

- ClickHouse: [data-skipping index examples](https://clickhouse.com/docs/concepts/features/performance/skip-indexes/skipping-indexes-examples)
- ClickHouse: [using data-skipping indexes](https://clickhouse.com/docs/concepts/best-practices/using-data-skipping-indices)
