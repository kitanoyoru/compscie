-- Data-skipping-index lesson: index GRANULARITY is the number of table
-- granules covered by one skip-index summary. Keep everything else fixed.
--
-- Run:
-- docker compose exec clickhouse clickhouse-client --user lab --password lab \
--   --queries-file /sql/06-skip-index-granularity.sql

DROP TABLE IF EXISTS skip_region_granularity_1;
DROP TABLE IF EXISTS skip_region_granularity_4;

CREATE TABLE skip_region_granularity_1
(
    project_id UInt16,
    event_time DateTime('UTC'),
    region LowCardinality(String),
    value UInt32,
    INDEX region_set region TYPE set(10) GRANULARITY 1
)
ENGINE = MergeTree
ORDER BY (project_id, event_time);

CREATE TABLE skip_region_granularity_4
(
    project_id UInt16,
    event_time DateTime('UTC'),
    region LowCardinality(String),
    value UInt32,
    INDEX region_set region TYPE set(10) GRANULARITY 4
)
ENGINE = MergeTree
ORDER BY (project_id, event_time);

-- One region per project. The ordering key keeps each region localized, which
-- makes a set index viable. Insert exactly the same rows into both tables.
INSERT INTO skip_region_granularity_1
SELECT
    toUInt16(number % 100) AS project_id,
    toDateTime('2026-09-01 00:00:00', 'UTC') + number AS event_time,
    arrayElement(['eu', 'us', 'apac', 'latam', 'mea'], (number % 100) % 5 + 1) AS region,
    toUInt32(number % 1000) AS value
FROM numbers(2000000);

INSERT INTO skip_region_granularity_4
SELECT
    toUInt16(number % 100) AS project_id,
    toDateTime('2026-09-01 00:00:00', 'UTC') + number AS event_time,
    arrayElement(['eu', 'us', 'apac', 'latam', 'mea'], (number % 100) % 5 + 1) AS region,
    toUInt32(number % 1000) AS value
FROM numbers(2000000);

OPTIMIZE TABLE skip_region_granularity_1 FINAL;
OPTIMIZE TABLE skip_region_granularity_4 FINAL;

EXPLAIN indexes = 1
SELECT count()
FROM skip_region_granularity_1
WHERE region = 'eu';

EXPLAIN indexes = 1
SELECT count()
FROM skip_region_granularity_4
WHERE region = 'eu';

SELECT count()
FROM skip_region_granularity_1
WHERE region = 'eu'
SETTINGS log_comment = 'skip_granularity_1';

SELECT count()
FROM skip_region_granularity_4
WHERE region = 'eu'
SETTINGS log_comment = 'skip_granularity_4';

SYSTEM FLUSH LOGS;

SELECT
    log_comment,
    argMax(read_rows, event_time_microseconds) AS read_rows,
    argMax(read_bytes, event_time_microseconds) AS read_bytes,
    argMax(ProfileEvents['SelectedParts'], event_time_microseconds) AS selected_parts,
    argMax(ProfileEvents['SelectedMarks'], event_time_microseconds) AS selected_marks
FROM system.query_log
WHERE type = 'QueryFinish'
  AND log_comment LIKE 'skip_granularity_%'
GROUP BY log_comment
ORDER BY log_comment;
