---
date: 2026-12-05
concepts: MergeTree storage, Schema design
lesson: 04-query-performance/materialized-view-serving-table
legacy: true
---

# Materialized views: an explicit user-serving table

> An incremental materialized view transforms each new source insert into rows
> for an explicit target table. It does not retrospectively scan old source
> parts, so a target created after the source needs a deliberate backfill.

## Questions this answers

- What does an incremental materialized view do when rows are inserted into its source?
  - It transforms the inserted block and inserts the result into its explicit target table. It reacts to new inserts only.
- Why does a target table created after its source need a backfill?
  - The view does not scan parts that already exist in the source. The old rows must be copied once by hand with `INSERT INTO target SELECT ... FROM source`.
- How is a serving table read differently from a projection?
  - The query has to name the target table: the planner does not choose it. A projection is selected automatically while the query still names the base table.
- What does a user-ordered serving table cost in storage compared with a full projection?
  - About the same. Source plus target took 19.99 MiB here against 19.98 MiB for the table with a full projection, because both keep a second ordered copy of the rows.

## Core

### Scenario

We need the same user-oriented lookup path from the projection lesson, but we
want to see the alternative where the read model is a real table with its own
name and lifecycle.

```text
events_project_source_mv → events_to_user_serving → events_by_user_serving
```

The lab copies the earlier source events into a fresh project-ordered source so
it can be rerun safely. Its target is optimized for user lookups with:

```sql
ORDER BY (user_id, event_time, project_id)
```

### My prediction

After manually backfilling the old rows, an insert into
`events_project_source_mv`
will immediately cause the materialized view to insert its transformed row into
`events_by_user_serving`. A user query issued against the target will use its
user-oriented sparse primary index; the same query against the source will not.

### Experiment

Run [`labs/sql/04-user-serving-table.sql`](../../labs/sql/04-user-serving-table.sql)
after the ordering-key lab. It creates the target and view, backfills existing
events, inserts one new sentinel event, and compares the base and target read
paths.

### Results

The experiment ran locally on ClickHouse 25.8. The manual backfill copied the
2,000,000 existing source rows into the target. After that, one
`support_note` inserted into `events_project_source_mv` appeared in both source
and target, confirming that the new insert block flowed through the view.

| Table queried | Plan/read path | Selected marks | Rows read | Bytes read |
| --- | --- | ---: | ---: | ---: |
| `events_project_source_mv` | Project-oriented primary key; generic exclusion search | 80 | 655,360 | 5,285,016 |
| `events_by_user_serving` | User-oriented primary key; binary search | 1 | 8,192 | 98,304 |

After the one new event, the source was 8.94 MiB and the user-serving target
was 11.05 MiB. The total, 19.99 MiB, is almost the same as the full projection
experiment (19.98 MiB). Different sort orders also change compression, so the
two physical copies do not have to be identical sizes.

### Why

The target is explicit in the query, and `EXPLAIN` showed its primary-key
condition beginning with `user_id`. This matches the projection lesson's read
benefit, but the query planner did not choose it transparently—the application
or query author selected the target table.

## Depth

### Edge cases and failure modes

The view only sees new insert blocks. In the lab,
`INSERT INTO events_by_user_serving SELECT ... FROM events_project_source_mv`
was the manual historical backfill, and only the later
`INSERT INTO events_project_source_mv VALUES (...)` was processed by the
materialized view. A target that is created after its source and never
backfilled silently misses every older row.

### In production

The serving table is visible and queried explicitly. This makes its schema,
transformations, retention, backfill, and operational ownership explicit too.
That flexibility also means we must manage historical backfill and keep the
target's lifecycle correct. A projection is transparent to the query and
automatically maintained alongside the source, but is more constrained.

The explicit target is worth the added lifecycle work when it needs a
distinct schema or transformation, its own lifecycle, or a clearly owned
read API. For a small number of transparent alternative orders of the same
rows, a projection is usually the simpler first option.

## Interview drills

- You add a materialized view to a table that already holds two years of data. What does the target contain?
  - Only rows inserted into the source after the view was created. The view does not scan existing parts, so the history must be backfilled with an explicit `INSERT INTO target SELECT ... FROM source`.
- Projection or materialized view with a serving table: how do you choose?
  - Use a projection for a small number of alternative sort orders of the same rows, where automatic selection by the planner is useful. Use a serving table when the read model needs its own schema or transformation, its own retention, or a clearly owned read API, and accept that queries must name it and that backfill is your job.
- How would you verify that a new insert went through the view?
  - Insert one recognizable row into the source and query both tables: it must appear in the source and in the target. Then run `EXPLAIN indexes = 1` on the target to confirm that the lookup uses the target's own primary key.

## Check-in

This lesson was taught before answers were recorded. Only the corrections
survive, so "My answer" and the grades are empty.

| Question | My answer | Grade | Correction |
| --- | --- | --- | --- |
| Which insert was the backfill, and which went through the view? | not recorded | not recorded | `INSERT INTO events_by_user_serving SELECT ... FROM events_project_source_mv` was the manual historical backfill. The later `INSERT INTO events_project_source_mv VALUES (...)` was processed by the materialized view. |
| How does the serving table differ from a projection? | not recorded | not recorded | The target is a visible table queried directly. Its schema, transformations, retention, and backfill are explicit operational responsibilities; a projection is selected automatically as part of its source table's plan. |
| When is the explicit target worth its lifecycle work? | not recorded | not recorded | When it needs a distinct schema or transformation, its own lifecycle, or a clearly owned read API. For a small number of transparent alternative orders of the same rows, a projection is usually the simpler first option. |

## Sources

- ClickHouse: [materialized views](https://clickhouse.com/docs/reference/statements/create/view)
- ClickHouse: [backfilling data](https://clickhouse.com/docs/guides/clickhouse/data-modelling/backfilling)
