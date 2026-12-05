-- Materialized-view lesson: maintain an explicit, user-ordered serving table.
--
-- Run after 02-ordering-key-tradeoffs.sql:
-- docker compose exec clickhouse clickhouse-client --user lab --password lab \
--   --queries-file /sql/04-user-serving-table.sql

DROP VIEW IF EXISTS events_to_user_serving;
DROP TABLE IF EXISTS events_by_user_serving;
DROP TABLE IF EXISTS events_project_source_mv;

CREATE TABLE events_project_source_mv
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

INSERT INTO events_project_source_mv SELECT * FROM events_by_project;

CREATE TABLE events_by_user_serving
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

CREATE MATERIALIZED VIEW events_to_user_serving
TO events_by_user_serving
AS
SELECT
    event_time,
    user_id,
    project_id,
    event_type,
    value
FROM events_project_source_mv;

-- The view now handles future INSERT blocks. It does not reread rows that were
-- already in the source, so backfill those explicitly and separately.
INSERT INTO events_by_user_serving
SELECT
    event_time,
    user_id,
    project_id,
    event_type,
    value
FROM events_project_source_mv;
OPTIMIZE TABLE events_by_user_serving FINAL;

SELECT
    (SELECT count() FROM events_project_source_mv) AS source_rows,
    (SELECT count() FROM events_by_user_serving) AS target_rows;

-- Prove that a future source insert flows to the explicit target automatically.
INSERT INTO events_project_source_mv VALUES
    ('2026-11-01 12:00:00', 4242, 7, 'support_note', 1);

SELECT
    (SELECT count() FROM events_project_source_mv WHERE event_type = 'support_note') AS source_new_rows,
    (SELECT count() FROM events_by_user_serving WHERE event_type = 'support_note') AS target_new_rows;

-- The target table is named explicitly in the query. Unlike a projection, this
-- is a visible serving table with its own independent lifecycle.
EXPLAIN indexes = 1
SELECT count()
FROM events_project_source_mv
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00';

EXPLAIN indexes = 1
SELECT count()
FROM events_by_user_serving
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00';

SELECT count()
FROM events_project_source_mv
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00'
SETTINGS log_comment = 'serving_lab_base_user_query';

SELECT count()
FROM events_by_user_serving
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00'
SETTINGS log_comment = 'serving_lab_target_user_query';

SYSTEM FLUSH LOGS;

SELECT
    log_comment,
    argMax(read_rows, event_time_microseconds) AS read_rows,
    argMax(read_bytes, event_time_microseconds) AS read_bytes,
    argMax(ProfileEvents['SelectedParts'], event_time_microseconds) AS selected_parts,
    argMax(ProfileEvents['SelectedMarks'], event_time_microseconds) AS selected_marks
FROM system.query_log
WHERE type = 'QueryFinish'
  AND log_comment LIKE 'serving_lab_%'
GROUP BY log_comment
ORDER BY log_comment;

SELECT
    table,
    sum(rows) AS total_rows,
    formatReadableSize(sum(bytes_on_disk)) AS on_disk
FROM system.parts
WHERE database = currentDatabase()
  AND table IN ('events_project_source_mv', 'events_by_user_serving')
  AND active
GROUP BY table
ORDER BY table;

-- Questions:
-- 1. Which write is the manual backfill, and which is processed by the view?
-- 2. What makes this target operationally different from a projection?
-- 3. When is the explicit target worth its additional lifecycle and backfill work?
