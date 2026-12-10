---
date: 2026-12-09
concepts: Sparse indexing, Query performance
lesson: 04-query-performance/data-skipping-indexes
legacy: true
---

# Data-skipping indexes: structure before syntax

> A skip index can reject a granule only when that granule's index summary
> proves the predicate cannot match. The same index definition can be powerful
> or useless depending on the values grouped together in each granule.

## Questions this answers

- When can a skip index reject a granule?
  - Only when the granule's index summary proves that the predicate cannot match any row in it. If the summary could contain the value, the granule is read.
- Why did the same `set(10)` index prune one table and not the other?
  - In the clustered table each granule held few regions, so most summaries did not contain `eu` and 68 of 245 granules were kept. In the random table every granule contained all five regions, so every summary contained `eu` and all 245 were kept.
- What property of the data makes a `set` skip index useful?
  - Low local cardinality: each indexed granule holds only a few distinct values of the expression. It is not a general-purpose secondary index.
- Where does a skip index show up in `EXPLAIN indexes = 1`?
  - Under `Skip`, after the primary-key step, with the index name and the granules it kept. Here the primary-key condition was `true`, because `region` is not in the ordering key, so the skip index did all the pruning.

## Core

### Scenario

Two tables have exactly the same schema, ordering key
`ORDER BY (project_id, event_time)`, and `set(10)` skip index on `region`. Only
the inserted data differs:

- `skip_region_clustered`: one region per project; project ordering keeps
  regions localized within granules.
- `skip_region_random`: every project contains all five regions repeatedly;
  every granule's set includes `eu`.

Both tables run the same query:

```sql
SELECT count() FROM table_name WHERE region = 'eu';
```

### My prediction

The clustered table should show `region_set` under `Skip` in `EXPLAIN indexes =
1` and reduce selected granules. The random table should retain all granules:
its index summary cannot prove that any granule lacks `eu`.

### Experiment

Run [`05-set-skip-index.sql`](../../labs/sql/05-set-skip-index.sql). It creates
the two tables, loads the clustered and the random data, and runs the query
against both.

### Results

The experiment ran locally on ClickHouse 25.8. Both queries returned 400,000
rows. Their primary-key conditions were `true`, so the primary index retained
all 245 granules in both tables; `region` is not part of
`ORDER BY (project_id, event_time)`.

| Table | `region_set` selected marks | Rows read | What the index knew |
| --- | ---: | ---: | --- |
| `skip_region_clustered` | 68 / 245 | 557,056 | Most granules' region sets did not contain `eu`. |
| `skip_region_random` | 245 / 245 | 2,000,000 | Every granule's region set contained `eu`. |

### Why

The clustered table pruned effectively because the project ordering grouped
long runs of the same region into granules with small region sets. The random
table could not prune because every granule included all five regions,
including `eu`. An index definition alone does not help when every summary
includes the requested value.

## Depth

### Edge cases and failure modes

The clustered table had 20 project ranges for `eu`. Granule boundaries crossed
some project boundaries, so the index retained 68 rather than an exact multiple
of 20; it still pruned about 72% of candidate granules.

The random table is the counterexample: identical DDL, no pruning at all. The
index was still built and stored for every granule.

### In production

A `set` skip index is useful only when the expression has low **local**
cardinality per indexed granule. It is not a general-purpose secondary index.
Before adding one, look at how the ordering key lays the column out, and
confirm the pruning in `EXPLAIN indexes = 1` on real data.

## Interview drills

- You add a skip index on a column and the query reads as many rows as before. What is the likely cause?
  - The values are spread across all granules, so every index summary contains the searched value and none can be rejected. Check the granules kept under `Skip` in `EXPLAIN indexes = 1`, then look at how the ordering key clusters that column.
- How does a skip index differ from the primary index?
  - The primary index locates ranges of granules through the sorted ordering key. A skip index stores a summary per block of granules for some other expression and can only rule granules out, which works when the data happens to be localized for that expression.
- The clustered table has 20 project ranges with `eu`, yet the index kept 68 granules. Why is that not a multiple of 20?
  - Granule boundaries do not line up with project boundaries. A granule that crosses from one project into the next holds two regions and is kept if either one is `eu`, so the count depends on where the boundaries fall.

## Check-in

This lesson was taught before answers were recorded. Only the corrections
survive, so "My answer" and the grades are empty.

| Question | My answer | Grade | Correction |
| --- | --- | --- | --- |
| Why did the clustered table prune effectively? | not recorded | not recorded | The project ordering grouped long runs of the same region into granules with small region sets. |
| Why could the random table not prune? | not recorded | not recorded | Every granule included all five regions, including `eu`. |
| When is a `set` skip index useful? | not recorded | not recorded | Only when the expression has low **local** cardinality per indexed granule. It is not a general-purpose secondary index. |

## Sources

- ClickHouse: [data-skipping index examples](https://clickhouse.com/docs/concepts/features/performance/skip-indexes/skipping-indexes-examples)
- ClickHouse: [using data-skipping indexes](https://clickhouse.com/docs/concepts/best-practices/using-data-skipping-indices)
