-- Schema design lesson: the same events, two different ordering keys.
--
-- Run:
-- docker compose exec clickhouse clickhouse-client --user lab --password lab \
--   --queries-file /sql/02-ordering-key-tradeoffs.sql
--
-- Workload assumptions:
--   1. A product team frequently filters one project over a time range.
--   2. Support occasionally investigates one user's activity over a time range.
--
-- The data is synthetic and deterministic: 2M events, 100 projects, 50k users,
-- spread across 90 UTC days. Do not infer a production key from this alone; the
-- exercise is to make the cost of the leading key visible.

DROP TABLE IF EXISTS events_by_project;
DROP TABLE IF EXISTS events_by_user;

CREATE TABLE events_by_project
(
    event_time DateTime('UTC'),
    user_id UInt64,
    project_id UInt16,
    event_type String,
    value UInt32
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(event_time)
ORDER BY (project_id, event_time, user_id);

CREATE TABLE events_by_user
(
    event_time DateTime('UTC'),
    user_id UInt64,
    project_id UInt16,
    event_type String,
    value UInt32
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(event_time)
ORDER BY (user_id, event_time, project_id);

INSERT INTO events_by_project
SELECT
    toDateTime('2026-08-01 00:00:00', 'UTC')
        + (intDiv(number, 1000) % 90) * 86400
        + (number % 86400) AS event_time,
    (number * 37) % 50000 AS user_id,
    (number * 13) % 100 AS project_id,
    arrayElement(['page_view', 'signup', 'purchase', 'error'], (number % 4) + 1) AS event_type,
    number % 1000 AS value
FROM numbers(2000000);

INSERT INTO events_by_user SELECT * FROM events_by_project;
OPTIMIZE TABLE events_by_project FINAL;
OPTIMIZE TABLE events_by_user FINAL;

-- First inspect physical layout. Two monthly partitions are expected from the
-- 90-day range; every table has a different primary index because ORDER BY differs.
SELECT table, partition, rows, marks
FROM system.parts
WHERE database = currentDatabase()
  AND table IN ('events_by_project', 'events_by_user')
  AND active
ORDER BY table, partition;

-- Hypothesis A: project filter is key-prefix selective only on events_by_project.
EXPLAIN indexes = 1
SELECT count()
FROM events_by_project
WHERE project_id = 7
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00';

EXPLAIN indexes = 1
SELECT count()
FROM events_by_user
WHERE project_id = 7
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00';

-- Hypothesis B: user filter is key-prefix selective only on events_by_user.
EXPLAIN indexes = 1
SELECT count()
FROM events_by_project
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00';

EXPLAIN indexes = 1
SELECT count()
FROM events_by_user
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00';

-- Execute each workload query once. log_comment lets us collect exact read
-- metrics below without matching query text.
SELECT count()
FROM events_by_project
WHERE project_id = 7
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00'
SETTINGS log_comment = 'key_lab_v2_project_on_project';

SELECT count()
FROM events_by_user
WHERE project_id = 7
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00'
SETTINGS log_comment = 'key_lab_v2_project_on_user';

SELECT count()
FROM events_by_project
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00'
SETTINGS log_comment = 'key_lab_v2_user_on_project';

SELECT count()
FROM events_by_user
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00'
SETTINGS log_comment = 'key_lab_v2_user_on_user';

SYSTEM FLUSH LOGS;

SELECT
    log_comment,
    argMax(read_rows, event_time_microseconds) AS read_rows,
    argMax(read_bytes, event_time_microseconds) AS read_bytes,
    argMax(query_duration_ms, event_time_microseconds) AS query_duration_ms,
    argMax(ProfileEvents['SelectedParts'], event_time_microseconds) AS selected_parts,
    argMax(ProfileEvents['SelectedMarks'], event_time_microseconds) AS selected_marks
FROM system.query_log
WHERE type = 'QueryFinish'
  AND log_comment LIKE 'key_lab_v2_%'
GROUP BY log_comment
ORDER BY log_comment;

-- Questions for the lesson:
-- 1. Which leading key cuts selected marks for each workload query?
-- 2. Does partitioning help either query here, or only limit the candidate parts?
-- 3. If project reporting is 95% of traffic, which layout would you ship?
-- 4. What would you do if both workloads must be fast?
