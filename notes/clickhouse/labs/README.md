# ClickHouse Lab

Small, repeatable experiments for the accompanying ClickHouse notes. The SQL
files are safe to run more than once unless a script says otherwise.

## Start the server

```sh
cd notes/clickhouse/labs
docker compose up -d --wait
docker compose exec clickhouse clickhouse-client --user lab --password lab
```

`--wait` returns once the server answers queries (the compose file has a healthcheck).

The server is available at `localhost:8123` (HTTP) and `localhost:9000`
(native protocol). The lab credentials are `lab` / `lab`.

## Run an experiment

Pass a script to the client from inside the container:

```sh
docker compose exec clickhouse clickhouse-client \
  --user lab \
  --password lab \
  --queries-file /sql/01-date-parts.sql
```

| Script | Purpose |
| --- | --- |
| [`00-smoke-test.sql`](sql/00-smoke-test.sql) | Confirm the server and inspect a MergeTree part. |
| [`01-date-parts.sql`](sql/01-date-parts.sql) | Extract calendar and clock parts from a timestamp. |
| [`02-ordering-key-tradeoffs.sql`](sql/02-ordering-key-tradeoffs.sql) | Compare two `ORDER BY` keys against the same product-events workload. |
| [`03-user-projection.sql`](sql/03-user-projection.sql) | Add a user-ordered projection and compare it with the project-ordered base table. |
| [`04-user-serving-table.sql`](sql/04-user-serving-table.sql) | Backfill and maintain a separate user-ordered table with an incremental materialized view. |
| [`05-set-skip-index.sql`](sql/05-set-skip-index.sql) | Compare the same set skip index over clustered and random data. |
| [`06-skip-index-granularity.sql`](sql/06-skip-index-granularity.sql) | Compare precise and broader summaries over identical clustered data. |

Every script runs against a fresh server in CI when a file in this folder changes
(`.github/workflows/clickhouse-labs.yml`).

## Reset

`docker compose down` stops the server and preserves the lab data. To remove
the data as well, run `docker compose down -v`.
