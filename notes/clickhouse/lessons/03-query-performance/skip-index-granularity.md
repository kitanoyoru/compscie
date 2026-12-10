---
date: 2026-12-09
concepts: Sparse indexing, Query performance
lesson: 04-query-performance/skip-index-granularity
legacy: true
---

# Skip-index granularity: precision versus overhead

> `GRANULARITY` controls how many table granules a single skip-index summary
> covers. A smaller value can reject data more precisely; a larger value stores
> fewer, broader summaries.

## Questions this answers

- What does `GRANULARITY` control in a skip index?
  - How many table granules one index summary covers. `GRANULARITY 1` keeps one summary per table granule, `GRANULARITY 4` one per four.
- Why does `GRANULARITY 4` keep table granules that do not contain the value?
  - One summary covers four table granules. If any of them contains the value, the summary contains it and ClickHouse cannot discard any of the four.
- What did the larger granularity cost in this experiment?
  - Twice the read: 128 of 245 marks and 1,048,576 rows with `GRANULARITY 4`, against 68 marks and 557,056 rows with `GRANULARITY 1`.
- Why is `GRANULARITY 1` not automatically the best choice?
  - It produces more summaries, which are more index data to write, merge, store and examine at query time. It has to earn that overhead in measured pruning.

## Core

### Scenario

Two tables hold the same 2M clustered rows with the same primary ordering key
and a `set(10)` index on `region`.

| Table | Only difference |
| --- | --- |
| `skip_region_granularity_1` | `GRANULARITY 1`: one index summary per table granule. |
| `skip_region_granularity_4` | `GRANULARITY 4`: one index summary per four table granules. |

Both queries filter `region = 'eu'`, a value that is localized by the existing
`ORDER BY (project_id, event_time)` layout. The primary key cannot use that
predicate, so `region_set` is responsible for any pruning.

### My prediction

The `GRANULARITY 1` index should select fewer table marks. With
`GRANULARITY 4`, one summary must keep all four underlying marks if *any* of
them could contain `eu`; it trades pruning precision for a smaller index.

### Experiment

Run [`06-skip-index-granularity.sql`](../../labs/sql/06-skip-index-granularity.sql).
It creates the two tables, loads identical data, and runs the same query
against both.

### Results

The experiment ran locally on ClickHouse 25.8. Both queries returned 400,000
rows. As expected, their primary-key conditions were `true`: `region` is not
in `ORDER BY (project_id, event_time)`. The skip index caused the difference.

| Index granularity | `region_set` selected marks | Rows read |
| --- | ---: | ---: |
| 1 | 68 / 245 | 557,056 |
| 4 | 128 / 245 | 1,048,576 |

### Why

`GRANULARITY 4` doubled the retained table marks. One index summary covers four
table granules, so if the summary contains `eu`, ClickHouse cannot discard any
of those four—even when some individual table granules do not contain it.

## Depth

### Edge cases and failure modes

`GRANULARITY 1` does not make `set` universally useful: the predicate still
requires low local cardinality and a distribution that lets summaries reject
data. On the random table of the previous lesson no granularity would prune.

### In production

`GRANULARITY 1` is not automatically best. It produces more index summaries,
which means more index data to maintain and examine during inserts, merges, and
queries. Choose it only when the additional pruning is worth that cost for the
real workload.

## Interview drills

- How would you choose `GRANULARITY` for a skip index?
  - Measure it on real data: compare the granules kept under `Skip` in `EXPLAIN indexes = 1` and the rows read at each candidate value. Take a smaller value only when the extra pruning is worth the additional index data that inserts, merges and queries must handle.
- A skip index with `GRANULARITY 4` reads about twice the rows of the same index with `GRANULARITY 1`. Why?
  - Each summary covers four table granules, and a summary that contains the value keeps all four, including neighbours that do not contain it. Here that kept 128 marks where per-granule summaries kept 68.
- Does lowering `GRANULARITY` fix a skip index that does not prune?
  - Only when coarse summaries were the problem. If the values are spread through every granule, each summary contains the searched value at any granularity and nothing is rejected.

## Check-in

This lesson was taught before answers were recorded. Only the corrections
survive, so "My answer" and the grades are empty.

| Question | My answer | Grade | Correction |
| --- | --- | --- | --- |
| Why does `GRANULARITY 4` retain a table granule that does not match? | not recorded | not recorded | Its one four-granule summary contains `eu` from a neighbouring granule. |
| Does `GRANULARITY 1` make `set` universally useful? | not recorded | not recorded | No: the predicate still requires low local cardinality and a distribution that lets summaries reject data. |
| What does the smaller value cost? | not recorded | not recorded | More index summaries to write, merge, store, and evaluate; it must earn that overhead in measured pruning. |

## Sources

- ClickHouse: [data-skipping index examples](https://clickhouse.com/docs/concepts/features/performance/skip-indexes/skipping-indexes-examples)
- ClickHouse: [using data-skipping indexes](https://clickhouse.com/docs/concepts/best-practices/using-data-skipping-indices)
