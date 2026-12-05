-- Projection lesson: add a second, user-oriented physical access path while
-- retaining the project-oriented base ordering.
--
-- Run after 02-ordering-key-tradeoffs.sql:
-- docker compose exec clickhouse clickhouse-client --user lab --password lab \
--   --queries-file /sql/03-user-projection.sql

DROP TABLE IF EXISTS events_with_user_projection;

CREATE TABLE events_with_user_projection
(
    event_time DateTime('UTC'),
    user_id UInt64,
    project_id UInt16,
    event_type String,
    value UInt32,
    PROJECTION by_user
    (
        SELECT *
        ORDER BY (user_id, event_time, project_id)
    )
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(event_time)
ORDER BY (project_id, event_time, user_id);

-- The base table and this table receive identical rows. The projection is built
-- with the inserted parts and maintained for future inserts.
INSERT INTO events_with_user_projection SELECT * FROM events_by_project;
OPTIMIZE TABLE events_with_user_projection FINAL;

-- The base table has only the project-oriented primary key. The projected table
-- should show a Projection node and use the by_user primary key for this query.
EXPLAIN indexes = 1
SELECT count()
FROM events_by_project
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00';

EXPLAIN indexes = 1
SELECT count()
FROM events_with_user_projection
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00';

SELECT count()
FROM events_by_project
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00'
SETTINGS log_comment = 'projection_lab_base_user_query';

SELECT count()
FROM events_with_user_projection
WHERE user_id = 4242
  AND event_time >= '2026-09-01 00:00:00'
  AND event_time < '2026-09-08 00:00:00'
SETTINGS log_comment = 'projection_lab_projected_user_query';

SYSTEM FLUSH LOGS;

SELECT
    log_comment,
    argMax(read_rows, event_time_microseconds) AS read_rows,
    argMax(read_bytes, event_time_microseconds) AS read_bytes,
    argMax(ProfileEvents['SelectedParts'], event_time_microseconds) AS selected_parts,
    argMax(ProfileEvents['SelectedMarks'], event_time_microseconds) AS selected_marks
FROM system.query_log
WHERE type = 'QueryFinish'
  AND log_comment LIKE 'projection_lab_%'
GROUP BY log_comment
ORDER BY log_comment;

-- Questions:
-- 1. Which primary key is the projection query using?
-- 2. What data is duplicated to make this additional read path possible?
-- 3. Why is a projection an appropriate fit here, and when would a separate
--    serving table be easier to operate?
