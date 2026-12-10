---
date: 2026-12-05
concepts: MergeTree storage, Sparse indexing
lesson: 03-schema-and-key-design/ordering-key-tradeoffs
legacy: true
---

# Schema design: choosing an ordering key from a workload

> Start from the filters people actually run. A MergeTree ordering key gives
> the sparse primary index its useful prefix; it cannot make every unrelated
> filter equally selective.

## Questions this answers

- Which filters does a MergeTree ordering key make selective?
  - Filters on its leading columns. A predicate on a column that is not a usable key prefix falls back to generic exclusion search and can keep every granule of the part.
- What does `PARTITION BY` prune, and what does `ORDER BY` prune?
  - `PARTITION BY` gives each part min/max metadata for the partition expression, so a date range rejects whole parts. `ORDER BY` feeds the sparse primary index, which decides how many granules inside a surviving part are read.
- Why does `EXPLAIN indexes = 1` list `event_time` under `MinMax` and `project_id` under `PrimaryKey`?
  - `MinMax` is per-part metadata for the columns of the partition expression, here `toYYYYMM(event_time)`. `project_id` is the first ordering-key column, so it belongs to the primary-key layer. There is no automatic MinMax index for every `ORDER BY` column.
- Why can a query that reads fewer rows take longer on a single run?
  - A first run pays for a cold operating-system page cache, planning and scheduling, which dominate a millisecond-scale local test. Rank designs by selected marks, `read_rows` and `read_bytes`, and compare durations only as medians of repeated warm runs.
- Does `ORDER BY (project_id, user_id, event_time)` make a filter on `user_id` alone selective?
  - No. Rows are grouped by project first, so one user's rows are scattered through every project range and the predicate has no leading key prefix to use.

## Core

### Scenario

We are modelling product events with five fields:

| Field | Meaning | Contract for this lab |
| --- | --- | --- |
| `event_time` | Time at which the event occurred | `DateTime('UTC')`; report in another timezone only at presentation time. |
| `project_id` | Product/project whose event occurred | 100 synthetic projects. |
| `user_id` | Actor that generated the event | 50,000 synthetic users. |
| `event_type` | Kind of activity | Four example activity names. |
| `value` | Example numeric measurement | A synthetic unsigned metric. |

The competing questions are deliberately simple:

1. “How many events did project 7 receive in this seven-day interval?”
2. “What activity did user 4242 generate in the same interval?”

### My prediction

`ORDER BY (project_id, event_time, user_id)` should make the project query
selective because `project_id` is the leading key and `event_time` follows it.
It should not make a user-only predicate equally selective. Reversing those
first two dimensions should reverse the advantage.

The tables use a monthly time partition only to keep the exercise realistic and
to introduce the distinction between **part pruning** and **primary-key
granule pruning**. The partition is not the reason a project or user filter is
fast; the ordering-key prefix is the hypothesis under test.

### Experiment

Run [`labs/sql/02-ordering-key-tradeoffs.sql`](../../labs/sql/02-ordering-key-tradeoffs.sql).
It builds the same deterministic events in two tables. The timestamp generator
varies by a block of source rows rather than the same row remainder used for
the project identifier, so each project is represented in every day of the
synthetic period:

| Table | Ordering key | Expected winner |
| --- | --- | --- |
| `events_by_project` | `(project_id, event_time, user_id)` | Project report |
| `events_by_user` | `(user_id, event_time, project_id)` | User investigation |

Read the `EXPLAIN indexes = 1` output first. Then compare the recorded
`read_rows`, `read_bytes`, selected marks, and duration. Rows and marks are the
primary evidence; duration is useful but varies with local caching and load.

### Results

The experiment ran locally on 2026-12-05 against ClickHouse 25.8. The
seven-day September window returned 1,540 project events and 4 user events.

| Workload | Table | Selected marks | Rows read | Interpretation |
| --- | --- | ---: | ---: | --- |
| Project 7, seven days | `events_by_project` | 2 | 16,384 | `project_id` then `event_time` is a usable key prefix. |
| Project 7, seven days | `events_by_user` | 81 | 660,000 | `project_id` is not a usable leading prefix; all September granules were read. |
| User 4242, seven days | `events_by_project` | 81 | 660,000 | `user_id` is not a usable leading prefix; all September granules were read. |
| User 4242, seven days | `events_by_user` | 1 | 8,192 | `user_id` then `event_time` is a usable key prefix. |

### Why

`EXPLAIN indexes = 1` showed the same `MinMax` and `Partition` pruning in
every case: the date range reduced the three monthly parts to September's one
part. The key difference happened after that. A matching leading key used a
binary search and selected one or two September granules; the incompatible
layout used generic exclusion search and retained all 81. The time partition
therefore narrowed the candidate part, while `ORDER BY` decided whether the
query could avoid scanning that part's data.

#### Why `MinMax` lists `event_time`, not `project_id`

The table definition has two separate layout expressions:

```sql
PARTITION BY toYYYYMM(event_time)
ORDER BY (project_id, event_time, user_id)
```

`MinMax` is the per-part min/max metadata for the column(s) used by the
partition expression. Because the partition expression is derived from
`event_time`, `EXPLAIN` lists `event_time` under `MinMax`; there is no automatic
MinMax index for every `ORDER BY` column. The date predicate uses that metadata
to reject the August and October parts, leaving September.

`project_id` appears under `PrimaryKey`, not `MinMax`, because it is the first
column of the ordering key. Within the surviving September part, the sparse
primary index binary-searches `(project_id, event_time)` and retains only 2 of
81 granules. In short: `PARTITION BY` determines the `MinMax` layer; `ORDER BY`
determines the `PrimaryKey` layer.

#### The decision

For the stated workload—project reporting is frequent and user investigation
is occasional—the first table is the justified serving layout:

```sql
ORDER BY (project_id, event_time, user_id)
```

That is a workload decision, not a universal default. If both access paths are
important enough to require low read volume, the next design question is how
to provide a second access path; we will evaluate the relevant ClickHouse
features when we reach query-performance techniques.

## Depth

### Edge cases and failure modes

#### The smaller scan was initially slower

The first recorded `project_id` query selected only 2 marks and read 16,384
rows, yet its `query_duration_ms` was 61 ms. The following full September scan
selected 81 marks and read 660,000 rows in 16 ms. This does **not** mean the
full scan is the better layout.

The first query ran immediately after table creation and `OPTIMIZE`, when
metadata and data had not yet been warmed in the operating-system page cache.
Its log record reported 66,031,616 `OSReadBytes`; the following full scan
reported 9,961,472, and the next query reported zero. Those OS-level reads,
plus one-time planning and scheduling costs, dominate a millisecond-scale local
experiment.

Five repeated runs with unique query IDs and the query result cache disabled
made the difference clear:

| Query shape | Marks / rows | First repeated run | Warm repeated runs |
| --- | --- | ---: | ---: |
| Matching project key | 2 / 16,384 | 9 ms | 2–3 ms |
| Incompatible project query | 81 / 660,000 | 5 ms | 2–3 ms |

For this small, cached dataset, elapsed time cannot rank the designs. The
stable evidence is the work each query requires: 2 versus 81 marks and 16,384
versus 660,000 rows.

#### One key cannot serve two unrelated filters

`ORDER BY (project_id, user_id, event_time)` does not make both workloads
fast. That order groups rows first by project, so a predicate on `user_id`
alone remains scattered through all project ranges; it does not have the
required leading key prefix.

Use two physical access paths instead: keep the project-ordered base table and
add a user-ordered projection for this compatible query shape, or maintain a
separate user-ordered serving table (often fed by a materialized view). Both
trade extra storage and write/merge work for lower read volume. We will measure
those trade-offs next rather than assume they are free.

### In production

Choose an ordering key based on the frequent, selective filters—not the
table's column order or an instinct to put time first. If two incompatible
access paths are both important, evaluate options such as a second serving
table, a projection, or a different data model rather than expecting one
sparse index to optimize every query.

In a meaningful benchmark, warm up separately, run every variant repeatedly
under the same conditions, and compare median durations alongside `read_rows`,
`read_bytes`, and selected marks.

## Interview drills

- How would you choose the ordering key for a table that serves two different filters?
  - Start from the frequent, selective filters and put their columns first; here frequent project reporting justifies `ORDER BY (project_id, event_time, user_id)`. If the second filter also needs a low read volume, give it its own physical layout, a projection or a separate serving table, and pay for that in storage and write work.
- A colleague shows one run where the full scan beat the indexed query. What do you check?
  - Whether the runs were comparable: the first query after table creation pays for a cold page cache, visible as `OSReadBytes` in the query log. Repeat every variant with unique query IDs and the query result cache disabled, and compare medians with selected marks and `read_rows`, here 2 marks against 81.
- How do you tell from `EXPLAIN indexes = 1` whether a filter used the primary key well?
  - The `PrimaryKey` layer shows the key condition and the selected granules. A matching key prefix uses binary search and keeps a few granules; an incompatible filter uses generic exclusion search and keeps them all.

## Check-in

This lesson was taught before answers were recorded. Only the corrections
survive, so "My answer" is empty.

| Question | My answer | Grade | Correction |
| --- | --- | --- | --- |
| Which leading key cuts selected marks? | not recorded | correct | `project_id` cuts marks for the project workload and `user_id` cuts marks for the user workload. |
| Does partitioning help? | not recorded | correct | It eliminates the two months outside the date range, leaving one candidate part. The primary index then decides how many granules inside that part must be read. |
| Which layout serves 95% project-reporting traffic? | not recorded | correct | `ORDER BY (project_id, event_time, user_id)`. |
| How do we make both independent workloads fast? | not recorded | not recorded | Not `ORDER BY (project_id, user_id, event_time)`: a predicate on `user_id` alone has no leading key prefix there. Use two physical access paths instead, a projection or a separate serving table. |

## Sources

- ClickHouse: [start with the ordering key](https://clickhouse.com/docs/guides/clickhouse/performance-and-monitoring/optimization-approaches)
- ClickHouse: [using `EXPLAIN indexes = 1` and query-log metrics](https://clickhouse.com/docs/guides/clickhouse/performance-and-monitoring/query-optimization-example)
- ClickHouse: [isolating bottlenecks and collecting repeatable measurements](https://clickhouse.com/docs/guides/clickhouse/performance-and-monitoring/isolate-query-bottlenecks)
- ClickHouse: [using projections selectively](https://clickhouse.com/docs/guides/clickhouse/performance-and-monitoring/optimization-approaches)
