---
date: 2026-12-09
concepts: Sparse indexing, Query performance
status: complete
---

# Data-skipping indexes: structure before syntax

> A skip index can reject a granule only when that granule's index summary
> proves the predicate cannot match. The same index definition can be powerful
> or useless depending on the values grouped together in each granule.

## Experiment

[`05-set-skip-index.sql`](../../labs/sql/05-set-skip-index.sql) creates two
tables with exactly the same schema, ordering key, and `set(10)` skip index on
`region`. It changes only the inserted data:

- `skip_region_clustered`: one region per project; project ordering keeps
  regions localized within granules.
- `skip_region_random`: every project contains all five regions repeatedly;
  every granule's set includes `eu`.

Both tables run the same query:

```sql
SELECT count() FROM table_name WHERE region = 'eu';
```

## Prediction

The clustered table should show `region_set` under `Skip` in `EXPLAIN indexes =
1` and reduce selected granules. The random table should retain all granules:
its index summary cannot prove that any granule lacks `eu`.

## Results

The experiment ran locally on ClickHouse 25.8. Both queries returned 400,000
rows. Their primary-key conditions were `true`, so the primary index retained
all 245 granules in both tables; `region` is not part of
`ORDER BY (project_id, event_time)`.

| Table | `region_set` selected marks | Rows read | What the index knew |
| --- | ---: | ---: | --- |
| `skip_region_clustered` | 68 / 245 | 557,056 | Most granules' region sets did not contain `eu`. |
| `skip_region_random` | 245 / 245 | 2,000,000 | Every granule's region set contained `eu`. |

The clustered table had 20 project ranges for `eu`. Granule boundaries crossed
some project boundaries, so the index retained 68 rather than an exact multiple
of 20; it still pruned about 72% of candidate granules. The random table proved
the counterexample: an index definition alone does not help when every summary
includes the requested value.

## Lesson check-in: answers

1. The clustered table pruned effectively because the project ordering grouped
   long runs of the same region into granules with small region sets.
2. The random table could not prune because every granule included all five
   regions, including `eu`.
3. A `set` skip index is therefore useful only when the expression has low
   **local** cardinality per indexed granule. It is not a general-purpose
   secondary index.

## Sources

- ClickHouse: [data-skipping index examples](https://clickhouse.com/docs/concepts/features/performance/skip-indexes/skipping-indexes-examples)
- ClickHouse: [using data-skipping indexes](https://clickhouse.com/docs/concepts/best-practices/using-data-skipping-indices)
