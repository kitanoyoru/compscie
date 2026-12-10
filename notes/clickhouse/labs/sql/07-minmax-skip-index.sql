-- MinMax skip-index lesson: identical DDL, different value locality.
--
-- Run:
-- docker compose exec clickhouse clickhouse-client --user lab --password lab \
--   --queries-file /sql/07-minmax-skip-index.sql

DROP TABLE IF EXISTS minmax_value_correlated;
DROP TABLE IF EXISTS minmax_value_random;

CREATE TABLE minmax_value_correlated
(
    project_id UInt16,
    event_time DateTime('UTC'),
    value UInt32,
    INDEX value_minmax value TYPE minmax GRANULARITY 1
)
ENGINE = MergeTree
ORDER BY (project_id, event_time);

CREATE TABLE minmax_value_random
(
    project_id UInt16,
    event_time DateTime('UTC'),
    value UInt32,
    INDEX value_minmax value TYPE minmax GRANULARITY 1
)
ENGINE = MergeTree
ORDER BY (project_id, event_time);

-- Each project has one value. Sorting by project_id leaves narrow min/max
-- ranges in most table granules.
INSERT INTO minmax_value_correlated
SELECT
    toUInt16(number % 100) AS project_id,
    toDateTime('2026-09-01 00:00:00', 'UTC') + number AS event_time,
    toUInt32((number % 100) * 10) AS value
FROM numbers(2000000);

-- The same project and time shape, but each project now has values spanning
-- roughly 0..999. Its min/max summaries cannot reject value >= 900.
INSERT INTO minmax_value_random
SELECT
    toUInt16(number % 100) AS project_id,
    toDateTime('2026-09-01 00:00:00', 'UTC') + number AS event_time,
    toUInt32(cityHash64(number) % 1000) AS value
FROM numbers(2000000);

OPTIMIZE TABLE minmax_value_correlated FINAL;
OPTIMIZE TABLE minmax_value_random FINAL;

EXPLAIN indexes = 1
SELECT count()
FROM minmax_value_correlated
WHERE value >= 900;

EXPLAIN indexes = 1
SELECT count()
FROM minmax_value_random
WHERE value >= 900;

SELECT count()
FROM minmax_value_correlated
WHERE value >= 900
SETTINGS log_comment = 'minmax_lab_correlated';

SELECT count()
FROM minmax_value_random
WHERE value >= 900
SETTINGS log_comment = 'minmax_lab_random';

SYSTEM FLUSH LOGS;

SELECT
    log_comment,
    argMax(read_rows, event_time_microseconds) AS read_rows,
    argMax(read_bytes, event_time_microseconds) AS read_bytes,
    argMax(ProfileEvents['SelectedParts'], event_time_microseconds) AS selected_parts,
    argMax(ProfileEvents['SelectedMarks'], event_time_microseconds) AS selected_marks
FROM system.query_log
WHERE type = 'QueryFinish'
  AND log_comment LIKE 'minmax_lab_%'
GROUP BY log_comment
ORDER BY log_comment;
