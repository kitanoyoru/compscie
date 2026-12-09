-- Data-skipping-index lesson: identical DDL, different data distribution.
--
-- Run:
-- docker compose exec clickhouse clickhouse-client --user lab --password lab \
--   --queries-file /sql/05-set-skip-index.sql

DROP TABLE IF EXISTS skip_region_clustered;
DROP TABLE IF EXISTS skip_region_random;

CREATE TABLE skip_region_clustered
(
    project_id UInt16,
    event_time DateTime('UTC'),
    region LowCardinality(String),
    value UInt32,
    INDEX region_set region TYPE set(10) GRANULARITY 1
)
ENGINE = MergeTree
ORDER BY (project_id, event_time);

CREATE TABLE skip_region_random
(
    project_id UInt16,
    event_time DateTime('UTC'),
    region LowCardinality(String),
    value UInt32,
    INDEX region_set region TYPE set(10) GRANULARITY 1
)
ENGINE = MergeTree
ORDER BY (project_id, event_time);

-- Each project has one region. Since rows are ordered by project_id, most
-- granules contain one region (a boundary granule can contain two).
INSERT INTO skip_region_clustered
SELECT
    toUInt16(number % 100) AS project_id,
    toDateTime('2026-09-01 00:00:00', 'UTC') + number AS event_time,
    arrayElement(['eu', 'us', 'apac', 'latam', 'mea'], (number % 100) % 5 + 1) AS region,
    toUInt32(number % 1000) AS value
FROM numbers(2000000);

-- Each project contains all five regions repeatedly. Sorting still groups the
-- project, but every granule's region_set contains the queried value.
INSERT INTO skip_region_random
SELECT
    toUInt16(number % 100) AS project_id,
    toDateTime('2026-09-01 00:00:00', 'UTC') + number AS event_time,
    arrayElement(['eu', 'us', 'apac', 'latam', 'mea'], (intDiv(number, 100) % 5) + 1) AS region,
    toUInt32(number % 1000) AS value
FROM numbers(2000000);

OPTIMIZE TABLE skip_region_clustered FINAL;
OPTIMIZE TABLE skip_region_random FINAL;

-- Both queries return 400,000 rows. Only their ability to skip non-matching
-- granules should differ.
EXPLAIN indexes = 1
SELECT count()
FROM skip_region_clustered
WHERE region = 'eu';

EXPLAIN indexes = 1
SELECT count()
FROM skip_region_random
WHERE region = 'eu';

SELECT count()
FROM skip_region_clustered
WHERE region = 'eu'
SETTINGS log_comment = 'skip_lab_clustered';

SELECT count()
FROM skip_region_random
WHERE region = 'eu'
SETTINGS log_comment = 'skip_lab_random';

SYSTEM FLUSH LOGS;

SELECT
    log_comment,
    argMax(read_rows, event_time_microseconds) AS read_rows,
    argMax(read_bytes, event_time_microseconds) AS read_bytes,
    argMax(ProfileEvents['SelectedParts'], event_time_microseconds) AS selected_parts,
    argMax(ProfileEvents['SelectedMarks'], event_time_microseconds) AS selected_marks
FROM system.query_log
WHERE type = 'QueryFinish'
  AND log_comment LIKE 'skip_lab_%'
GROUP BY log_comment
ORDER BY log_comment;
