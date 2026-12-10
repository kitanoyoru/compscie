import type { RepositorySnapshot } from '../types'

export const repositorySnapshot = {
  "generatedAt": "2026-12-09T00:00:00.000Z",
  "topics": [
    {
      "slug": "clickhouse",
      "title": "ClickHouse",
      "status": "active",
      "focus": "Schema and key design: Derive columns, `ORDER BY`, `PRIMARY KEY`, and partitioning from actual query patterns.",
      "next": "Exam for module \"Schema and key design\": interview.",
      "started": "2026-10-18",
      "lastNote": "2026-12-09",
      "noteCount": 12,
      "concepts": [
        "MergeTree storage",
        "Sparse indexing",
        "Date/time queries",
        "Schema design",
        "Query performance"
      ]
    },
    {
      "slug": "ethereum",
      "title": "Ethereum",
      "status": "active",
      "focus": "Ethereum basics: Explain the network model, state, transactions, blocks, and finality.",
      "next": "Module entry for \"Ethereum basics\".",
      "started": "2026-11-23",
      "lastNote": "2026-11-23",
      "noteCount": 1,
      "concepts": [
        "Blockchain foundations",
        "Ethereum state",
        "Accounts and transactions",
        "EVM",
        "Gas and fees",
        "Consensus"
      ]
    },
    {
      "slug": "go",
      "title": "Go",
      "status": "active",
      "focus": "Concurrency foundations: Explain how goroutines are scheduled, how channels hand values over, and what the memory model guarantees.",
      "next": "Module entry for \"Concurrency foundations\".",
      "started": "2026-08-23",
      "lastNote": "2026-08-23",
      "noteCount": 18,
      "concepts": [
        "Runtime",
        "Concurrency",
        "Memory",
        "Production diagnostics"
      ]
    }
  ],
  "notes": [
    {
      "topicSlug": "clickhouse",
      "slug": "data-skipping-indexes",
      "title": "Data-skipping indexes: structure before syntax",
      "filename": "lessons/03-query-performance/data-skipping-indexes.md",
      "path": "notes/clickhouse/lessons/03-query-performance/data-skipping-indexes.md",
      "date": "2026-12-09",
      "concepts": [
        "Sparse indexing",
        "Query performance"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "When can a skip index reject a granule?",
          "answer": "Only when the granule's index summary proves that the predicate cannot match any row in it. If the summary could contain the value, the granule is read."
        },
        {
          "kind": "recall",
          "question": "Why did the same set(10) index prune one table and not the other?",
          "answer": "In the clustered table each granule held few regions, so most summaries did not contain eu and 68 of 245 granules were kept. In the random table every granule contained all five regions, so every summary contained eu and all 245 were kept."
        },
        {
          "kind": "recall",
          "question": "What property of the data makes a set skip index useful?",
          "answer": "Low local cardinality: each indexed granule holds only a few distinct values of the expression. It is not a general-purpose secondary index."
        },
        {
          "kind": "recall",
          "question": "Where does a skip index show up in EXPLAIN indexes = 1?",
          "answer": "Under Skip, after the primary-key step, with the index name and the granules it kept. Here the primary-key condition was true, because region is not in the ordering key, so the skip index did all the pruning."
        },
        {
          "kind": "interview",
          "question": "You add a skip index on a column and the query reads as many rows as before. What is the likely cause?",
          "answer": "The values are spread across all granules, so every index summary contains the searched value and none can be rejected. Check the granules kept under Skip in EXPLAIN indexes = 1, then look at how the ordering key clusters that column."
        },
        {
          "kind": "interview",
          "question": "How does a skip index differ from the primary index?",
          "answer": "The primary index locates ranges of granules through the sorted ordering key. A skip index stores a summary per block of granules for some other expression and can only rule granules out, which works when the data happens to be localized for that expression."
        },
        {
          "kind": "interview",
          "question": "The clustered table has 20 project ranges with eu, yet the index kept 68 granules. Why is that not a multiple of 20?",
          "answer": "Granule boundaries do not line up with project boundaries. A granule that crosses from one project into the next holds two regions and is kept if either one is eu, so the count depends on where the boundaries fall."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "minmax-skip-indexes",
      "title": "MinMax skip indexes: narrow ranges, useful pruning",
      "filename": "lessons/03-query-performance/minmax-skip-indexes.md",
      "path": "notes/clickhouse/lessons/03-query-performance/minmax-skip-indexes.md",
      "date": "2026-12-09",
      "concepts": [
        "Sparse indexing",
        "Query performance"
      ],
      "cards": []
    },
    {
      "topicSlug": "clickhouse",
      "slug": "skip-index-granularity",
      "title": "Skip-index granularity: precision versus overhead",
      "filename": "lessons/03-query-performance/skip-index-granularity.md",
      "path": "notes/clickhouse/lessons/03-query-performance/skip-index-granularity.md",
      "date": "2026-12-09",
      "concepts": [
        "Sparse indexing",
        "Query performance"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What does GRANULARITY control in a skip index?",
          "answer": "How many table granules one index summary covers. GRANULARITY 1 keeps one summary per table granule, GRANULARITY 4 one per four."
        },
        {
          "kind": "recall",
          "question": "Why does GRANULARITY 4 keep table granules that do not contain the value?",
          "answer": "One summary covers four table granules. If any of them contains the value, the summary contains it and ClickHouse cannot discard any of the four."
        },
        {
          "kind": "recall",
          "question": "What did the larger granularity cost in this experiment?",
          "answer": "Twice the read: 128 of 245 marks and 1,048,576 rows with GRANULARITY 4, against 68 marks and 557,056 rows with GRANULARITY 1."
        },
        {
          "kind": "recall",
          "question": "Why is GRANULARITY 1 not automatically the best choice?",
          "answer": "It produces more summaries, which are more index data to write, merge, store and examine at query time. It has to earn that overhead in measured pruning."
        },
        {
          "kind": "interview",
          "question": "How would you choose GRANULARITY for a skip index?",
          "answer": "Measure it on real data: compare the granules kept under Skip in EXPLAIN indexes = 1 and the rows read at each candidate value. Take a smaller value only when the extra pruning is worth the additional index data that inserts, merges and queries must handle."
        },
        {
          "kind": "interview",
          "question": "A skip index with GRANULARITY 4 reads about twice the rows of the same index with GRANULARITY 1. Why?",
          "answer": "Each summary covers four table granules, and a summary that contains the value keeps all four, including neighbours that do not contain it. Here that kept 128 marks where per-granule summaries kept 68."
        },
        {
          "kind": "interview",
          "question": "Does lowering GRANULARITY fix a skip index that does not prune?",
          "answer": "Only when coarse summaries were the problem. If the values are spread through every granule, each summary contains the searched value at any granularity and nothing is rejected."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "ordering-key-tradeoffs",
      "title": "Schema design: choosing an ordering key from a workload",
      "filename": "lessons/01-schema-design/ordering-key-tradeoffs.md",
      "path": "notes/clickhouse/lessons/01-schema-design/ordering-key-tradeoffs.md",
      "date": "2026-12-05",
      "concepts": [
        "MergeTree storage",
        "Sparse indexing"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "Which filters does a MergeTree ordering key make selective?",
          "answer": "Filters on its leading columns. A predicate on a column that is not a usable key prefix falls back to generic exclusion search and can keep every granule of the part."
        },
        {
          "kind": "recall",
          "question": "What does PARTITION BY prune, and what does ORDER BY prune?",
          "answer": "PARTITION BY gives each part min/max metadata for the partition expression, so a date range rejects whole parts. ORDER BY feeds the sparse primary index, which decides how many granules inside a surviving part are read."
        },
        {
          "kind": "recall",
          "question": "Why does EXPLAIN indexes = 1 list event_time under MinMax and project_id under PrimaryKey?",
          "answer": "MinMax is per-part metadata for the columns of the partition expression, here toYYYYMM(event_time). project_id is the first ordering-key column, so it belongs to the primary-key layer. There is no automatic MinMax index for every ORDER BY column."
        },
        {
          "kind": "recall",
          "question": "Why can a query that reads fewer rows take longer on a single run?",
          "answer": "A first run pays for a cold operating-system page cache, planning and scheduling, which dominate a millisecond-scale local test. Rank designs by selected marks, read_rows and read_bytes, and compare durations only as medians of repeated warm runs."
        },
        {
          "kind": "recall",
          "question": "Does ORDER BY (project_id, user_id, event_time) make a filter on user_id alone selective?",
          "answer": "No. Rows are grouped by project first, so one user's rows are scattered through every project range and the predicate has no leading key prefix to use."
        },
        {
          "kind": "interview",
          "question": "How would you choose the ordering key for a table that serves two different filters?",
          "answer": "Start from the frequent, selective filters and put their columns first; here frequent project reporting justifies ORDER BY (project_id, event_time, user_id). If the second filter also needs a low read volume, give it its own physical layout, a projection or a separate serving table, and pay for that in storage and write work."
        },
        {
          "kind": "interview",
          "question": "A colleague shows one run where the full scan beat the indexed query. What do you check?",
          "answer": "Whether the runs were comparable: the first query after table creation pays for a cold page cache, visible as OSReadBytes in the query log. Repeat every variant with unique query IDs and the query result cache disabled, and compare medians with selected marks and read_rows, here 2 marks against 81."
        },
        {
          "kind": "interview",
          "question": "How do you tell from EXPLAIN indexes = 1 whether a filter used the primary key well?",
          "answer": "The PrimaryKey layer shows the key condition and the selected granules. A matching key prefix uses binary search and keeps a few granules; an incompatible filter uses generic exclusion search and keeps them all."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "materialized-view-serving-table",
      "title": "Materialized views: an explicit user-serving table",
      "filename": "lessons/02-multiple-read-paths/materialized-view-serving-table.md",
      "path": "notes/clickhouse/lessons/02-multiple-read-paths/materialized-view-serving-table.md",
      "date": "2026-12-05",
      "concepts": [
        "MergeTree storage",
        "Schema design"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What does an incremental materialized view do when rows are inserted into its source?",
          "answer": "It transforms the inserted block and inserts the result into its explicit target table. It reacts to new inserts only."
        },
        {
          "kind": "recall",
          "question": "Why does a target table created after its source need a backfill?",
          "answer": "The view does not scan parts that already exist in the source. The old rows must be copied once by hand with INSERT INTO target SELECT ... FROM source."
        },
        {
          "kind": "recall",
          "question": "How is a serving table read differently from a projection?",
          "answer": "The query has to name the target table: the planner does not choose it. A projection is selected automatically while the query still names the base table."
        },
        {
          "kind": "recall",
          "question": "What does a user-ordered serving table cost in storage compared with a full projection?",
          "answer": "About the same. Source plus target took 19.99 MiB here against 19.98 MiB for the table with a full projection, because both keep a second ordered copy of the rows."
        },
        {
          "kind": "interview",
          "question": "You add a materialized view to a table that already holds two years of data. What does the target contain?",
          "answer": "Only rows inserted into the source after the view was created. The view does not scan existing parts, so the history must be backfilled with an explicit INSERT INTO target SELECT ... FROM source."
        },
        {
          "kind": "interview",
          "question": "Projection or materialized view with a serving table: how do you choose?",
          "answer": "Use a projection for a small number of alternative sort orders of the same rows, where automatic selection by the planner is useful. Use a serving table when the read model needs its own schema or transformation, its own retention, or a clearly owned read API, and accept that queries must name it and that backfill is your job."
        },
        {
          "kind": "interview",
          "question": "How would you verify that a new insert went through the view?",
          "answer": "Insert one recognizable row into the source and query both tables: it must appear in the source and in the target. Then run EXPLAIN indexes = 1 on the target to confirm that the lookup uses the target's own primary key."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "projections",
      "title": "Projections: a second access path in one table",
      "filename": "lessons/02-multiple-read-paths/projections.md",
      "path": "notes/clickhouse/lessons/02-multiple-read-paths/projections.md",
      "date": "2026-12-05",
      "concepts": [
        "Sparse indexing",
        "Schema design"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What does a projection store?",
          "answer": "A second ordered layout of the selected columns with its own marks and primary index, kept inside the table's parts. It is not a logical index over the original rows."
        },
        {
          "kind": "recall",
          "question": "How does a query end up reading a projection?",
          "answer": "The query still names the base table. ClickHouse selects the projection automatically when it is applicable, and EXPLAIN then shows a ReadFromMergeTree node named after the projection."
        },
        {
          "kind": "recall",
          "question": "What does a full-column projection cost?",
          "answer": "Another ordered copy of the data: here the table grew from 8.93 MiB to 19.98 MiB. It also adds work to every insert and merge."
        },
        {
          "kind": "recall",
          "question": "When does a projection fit, and when is a separate serving table the better choice?",
          "answer": "A projection fits when the same rows need a small number of alternative access paths and transparent query selection is useful. A separate table is easier to operate when the second representation needs a different schema, transformations, many layouts or its own data lifecycle."
        },
        {
          "kind": "interview",
          "question": "A table ordered by (project_id, event_time, user_id) must also answer lookups by user_id. What are the options, and what does each cost?",
          "answer": "Add a projection ordered by user_id, or maintain a separate user-ordered serving table. Both keep a second ordered copy, so both cost storage and extra insert and merge work. The projection is chosen by the planner; the serving table must be named in the query and managed as its own table."
        },
        {
          "kind": "interview",
          "question": "How do you prove that a query used a projection?",
          "answer": "Run EXPLAIN indexes = 1: the plan shows a ReadFromMergeTree node named after the projection and a primary-key condition that starts with the projection's leading column. Selected marks and rows read drop accordingly, here from 81 marks to 1."
        },
        {
          "kind": "interview",
          "question": "Why not add a projection for every filter a table might see?",
          "answer": "Each full-column projection is another ordered copy of the data with its own index. Here one projection took the table from 8.93 MiB to 19.98 MiB and added work to every insert and merge, so it has to be justified by an important access path."
        }
      ]
    },
    {
      "topicSlug": "ethereum",
      "slug": "ethereum-basics",
      "title": "Ethereum basics",
      "filename": "ethereum-basics.md",
      "path": "notes/ethereum/ethereum-basics.md",
      "date": "2026-11-23",
      "concepts": [
        "Blockchain foundations",
        "Ethereum state",
        "Accounts and transactions",
        "EVM",
        "Gas and fees",
        "Consensus"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What problem does Ethereum solve beyond sending ETH?",
          "answer": "It is a shared, replicated state machine, not only a payments network. Smart contracts are programs whose code and storage live in that state, and every node runs the same signed transactions to reach the same next state, so independent parties agree on the result of a program and not only on balances."
        },
        {
          "kind": "recall",
          "question": "What is the difference between the blockchain, the current state, and a block?",
          "answer": "The blockchain is the ordered, tamper-evident history of state transitions. The current state (balances, nonces, contract code and storage) is the result of applying that history. A block is one batch of transactions plus the data nodes need to verify it and place it in the history."
        },
        {
          "kind": "recall",
          "question": "What happens between signing a transaction and reaching finality?",
          "answer": "Nodes check the signed transaction and share it through their own pending pools, then a proposer includes it in a block and the EVM executes it. Other nodes re-execute the block and validators attest to it. Once the consensus protocol finalizes the relevant checkpoints, reversing it would take an exceptional failure of Ethereum's security assumptions."
        },
        {
          "kind": "recall",
          "question": "Why are execution and consensus separate, and why does gas exist?",
          "answer": "They are two cooperating layers with different jobs: the execution layer validates transactions, runs the EVM and tracks state, while the consensus layer runs proof of stake, chooses the chain head and coordinates finality. Gas meters every EVM operation, so nobody can make every node do unlimited work, and it prices scarce block space."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "partitioning",
      "title": "ClickHouse Partitioning",
      "filename": "concepts/merge-tree/partitioning.md",
      "path": "notes/clickhouse/concepts/merge-tree/partitioning.md",
      "date": "2026-11-19",
      "concepts": [
        "MergeTree storage"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What is a partition on disk, and how is its ID derived?",
          "answer": "A partition is the group of parts that share one value of the PARTITION BY expression. It has no directory of its own: it exists as the part-name prefix plus partition.dat and minmax_<col>.idx in every part. Integers and dates give readable IDs (toYYYYMM(ts) gives 202610, tuple elements are joined with -), and any String in the key turns the ID into a 128-bit hash."
        },
        {
          "kind": "recall",
          "question": "Does partitioning make queries faster?",
          "answer": "Not by itself: it is a data-management tool, not an index, and the ORDER BY key does the query pruning. Point lookups on the sort key get slower, because each partition is a separate part that reads at least one granule (32 768 rows over 4 parts versus 8 192 unpartitioned). It helps only when the sort key cannot prune, for example a ts range that is not a key prefix, where partition MinMax cut the read to one month."
        },
        {
          "kind": "recall",
          "question": "What can I do with a whole partition that I cannot do cheaply with rows?",
          "answer": "Drop, detach, attach, replace or move it without rewriting data: DROP PARTITION, DETACH/ATTACH PARTITION, REPLACE PARTITION p FROM src and MOVE PARTITION p TO TABLE dst. A lightweight DELETE on the same rows touches every part and leaves the data on disk until a merge."
        },
        {
          "kind": "recall",
          "question": "How do I choose a partition key, and what happens when I choose a bad one?",
          "answer": "Default to no partition key, and add one (usually toYYYYMM, or day for short-retention observability data) only to drop, move or replace data in time-sized units. Keep it low-cardinality, under about 100 to 1 000 distinct values, and never partition by customer id or name. Too many partitions make point queries slower and add parts that never merge together, and one insert touching more than 100 partitions (max_partitions_per_insert_block) fails whole with Too many partitions for single INSERT block."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "date-time-functions",
      "title": "ClickHouse date and time functions",
      "filename": "concepts/sql/date-time-functions.md",
      "path": "notes/clickhouse/concepts/sql/date-time-functions.md",
      "date": "2026-11-17",
      "concepts": [
        "Date/time queries"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "How do I extract calendar and clock parts from a ClickHouse timestamp?",
          "answer": "Use the numeric accessors toYear, toQuarter, toMonth, toDayOfMonth, toDayOfYear, toDayOfWeek, toHour, toMinute and toSecond. toDayOfWeek returns Monday as 1 in its default mode."
        },
        {
          "kind": "recall",
          "question": "When should I use a numeric accessor versus a display label?",
          "answer": "Use numeric accessors for predicates, aggregation keys and ordering. Use dateName(part, timestamp), which returns a string such as November or Tuesday, only for result presentation, because it is not a stable numeric key."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "sparse-index",
      "title": "ClickHouse Sparse Index",
      "filename": "concepts/indexing/sparse-index.md",
      "path": "notes/clickhouse/concepts/indexing/sparse-index.md",
      "date": "2026-10-31",
      "concepts": [
        "Sparse indexing"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What does \"sparse\" mean, and how is it different from a B-tree index?",
          "answer": "A sparse index has one entry per granule (about 8192 rows), holding the key of the granule's first row, not one entry per row. It points to a range of rows, never an exact row, so a point lookup reads at least one whole granule. It needs data physically sorted by the key, enforces no uniqueness, and needs no update on insert because each new part has its own index."
        },
        {
          "kind": "recall",
          "question": "What is stored on disk and what is kept in memory?",
          "answer": "On disk each part has primary.cidx with the key values of the first row of each granule, while offsets live in the per-column mark files. The index is loaded lazily on the first query (primary_key_lazy_load = 1) and then stays in memory for the life of the part, unless use_primary_key_cache = 1 puts it in an evictable cache. Suffix key columns are not loaded when the prefix is already distinct in 90% of entries."
        },
        {
          "kind": "recall",
          "question": "Which filters can use the index, and which cannot?",
          "answer": "=, IN, <, >, BETWEEN and LIKE 'prefix%' on key columns can use it. A key prefix gets binary search, monotonic functions such as toDate(ts) or user_id + 1 still work, and a non-leading column alone uses generic exclusion search. Non-monotonic functions such as user_id % 2 or lower(s) give Condition: true and read every granule."
        },
        {
          "kind": "recall",
          "question": "Why does the order of the key columns matter so much?",
          "answer": "The index prunes well only on a key prefix, and later columns help only when the earlier ones have few distinct values. Order columns by ascending cardinality: with ORDER BY (tenant, user_id) a user_id filter read 7/122 granules, while with ORDER BY (user_id, tenant) a tenant filter read 122/122. Low-cardinality-first also compresses better."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "primary-key-vs-order-by",
      "title": "ClickHouse PRIMARY KEY vs ORDER BY",
      "filename": "concepts/indexing/primary-key-vs-order-by.md",
      "path": "notes/clickhouse/concepts/indexing/primary-key-vs-order-by.md",
      "date": "2026-10-24",
      "concepts": [
        "MergeTree storage",
        "Sparse indexing"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What does each clause control in a MergeTree table?",
          "answer": "ORDER BY sets the physical sort order of rows inside every part, and merge engines such as SummingMergeTree collapse rows with an equal sorting key. PRIMARY KEY sets which columns go into the sparse index (primary.cidx, one entry per granule). It defaults to ORDER BY and must be a prefix of it."
        },
        {
          "kind": "recall",
          "question": "When is it worth setting them differently?",
          "answer": "When you want to sort by more columns than you index. The index stays small because it is loaded into memory for every part, the extra sort columns improve compression, and merge engines collapse by the full sorting key. For example PRIMARY KEY (tenant_id, ts) ORDER BY (tenant_id, ts, user_id)."
        },
        {
          "kind": "recall",
          "question": "Does the primary key enforce uniqueness?",
          "answer": "No. It is only an index for skipping granules, and duplicate keys are stored as separate rows. For one row per key use ReplacingMergeTree and read with FINAL or argMax, since deduplication happens only at merge time."
        },
        {
          "kind": "recall",
          "question": "What can be changed later with ALTER?",
          "answer": "ALTER TABLE ... MODIFY ORDER BY can append columns added in the same ALTER and drop columns from the end while the primary key stays a prefix. It cannot add an existing column, and there is no MODIFY PRIMARY KEY, so changing it needs a new table and INSERT INTO new SELECT * FROM old. The change is metadata-only and existing parts are not rewritten."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "data-part",
      "title": "ClickHouse Data Part",
      "filename": "concepts/merge-tree/data-part.md",
      "path": "notes/clickhouse/concepts/merge-tree/data-part.md",
      "date": "2026-10-24",
      "concepts": [
        "MergeTree storage"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What does an INSERT actually create on disk?",
          "answer": "At least one new immutable part per partition it touches, which is a directory of rows sorted by the ORDER BY key. The data is written to a tmp_insert_* directory, then renamed into place and becomes Active."
        },
        {
          "kind": "recall",
          "question": "What do part names like 202610_1_2_1 mean?",
          "answer": "The format is {partition_id}_{min_block}_{max_block}{level}[{mutation}]. Here partition 202610 covers insert blocks 1 to 2 at merge level 1, so it is the merge of 202610_1_1_0 and 202610_2_2_0. An optional last number is the mutation version."
        },
        {
          "kind": "recall",
          "question": "What files are inside a part, and what is the difference between Wide and Compact?",
          "answer": "A part holds column data (<col>.bin or data.bin), marks (.cmrk2/.cmrk4), primary.cidx, minmax_<col>.idx, partition.dat, count.txt, columns.txt, checksums.txt and others. Compact keeps all columns in one data.bin with one marks file and is used for parts smaller than min_bytes_for_wide_part (10 MiB). Wide keeps one .bin and marks file per column, so a query reads only the columns it needs."
        },
        {
          "kind": "recall",
          "question": "Why do too many small inserts end in TOO_MANY_PARTS?",
          "answer": "Each insert creates a part, and merges cannot keep up with very frequent small inserts. Per partition, ClickHouse delays inserts at parts_to_delay_insert (1000) active parts and throws TOO_MANY_PARTS at parts_to_throw_insert (3000). Fix it by batching inserts, using async_insert = 1 for many small clients, and not partitioning too finely."
        }
      ]
    },
    {
      "topicSlug": "clickhouse",
      "slug": "granule",
      "title": "ClickHouse Granule",
      "filename": "concepts/merge-tree/granule.md",
      "path": "notes/clickhouse/concepts/merge-tree/granule.md",
      "date": "2026-10-24",
      "concepts": [
        "MergeTree storage",
        "Sparse indexing"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What is a granule, and how big is it?",
          "answer": "The smallest block of rows ClickHouse reads from a data part: 8192 consecutive rows in sorting-key order by default (index_granularity). It ends earlier when its data reaches index_granularity_bytes (10 MiB), which is adaptive granularity."
        },
        {
          "kind": "recall",
          "question": "How do the primary index and marks use granules?",
          "answer": "Both have one entry per granule. primary.cidx stores the sorting-key value of each granule's first row, and the marks, per column, store the offset of the compressed block in <col>.bin and the offset inside the decompressed block. The index picks the granule range, and the marks turn it into file offsets."
        },
        {
          "kind": "recall",
          "question": "Why does a point lookup still read thousands of rows?",
          "answer": "The minimum read is a whole granule, and the index can only say a granule may contain matches. WHERE user_id = 42 matching 100 rows still reads 8192 rows per touched column."
        },
        {
          "kind": "recall",
          "question": "How do I see how many granules a query reads?",
          "answer": "Run EXPLAIN indexes = 1 SELECT .... It shows the condition, Granules: x/y and the search algorithm used (binary search or generic exclusion search)."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "channels",
      "title": "Go Channels",
      "filename": "channels.md",
      "path": "notes/go/channels.md",
      "date": "2026-08-23",
      "concepts": [
        "Concurrency"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What is inside a channel, and why is it not lock-free?",
          "answer": "A channel is a pointer to a runtime hchan struct: a ring buffer (buf with sendx and recvx), two queues of parked goroutines (recvq, sendq) and a single lock. Send, receive and close all briefly take that lock, so a channel is a mutex-protected queue plus scheduler integration."
        },
        {
          "kind": "recall",
          "question": "Why does select need sudog, and how does it avoid deadlocking on its own locks?",
          "answer": "A sudog represents one waiting relationship, so one goroutine can be queued on many channels at once; whichever fires first wins and the other sudogs are dequeued. To avoid deadlock, select locks all involved channels in order sorted by address, so two selects over the same set never lock in opposite orders."
        },
        {
          "kind": "recall",
          "question": "How do you switch off a select case at runtime, and why does a closed channel make a worker spin?",
          "answer": "Set the channel variable to nil: a nil channel is never ready, so the case is disabled. A receive from a closed channel is always ready, so if the case stays in the select it fires on every iteration and the loop spins."
        },
        {
          "kind": "recall",
          "question": "Why is it safe to pass a pointer through a channel?",
          "answer": "The Go memory model: a send happens-before the corresponding receive completes, so everything the sender wrote before the send is visible to the receiver. The channel transfers ownership but does not enforce it, so the sender must stop touching the pointee."
        },
        {
          "kind": "recall",
          "question": "Who should close a channel, and why is there no isClosed()?",
          "answer": "The side or coordinator that can prove no future sends will occur closes it; with many senders, use a WaitGroup and one goroutine doing wg.Wait(); close(ch). There is no isClosed() because the channel could close between the check and the send, so any such check would race."
        },
        {
          "kind": "recall",
          "question": "When is a channel the wrong tool compared with a mutex or an atomic?",
          "answer": "For a shared counter or a simple guarded map, an atomic or mutex is substantially cheaper, because a channel adds a lock plus scheduler work. Channels earn their cost for ownership transfer, cancellation, fan-in/fan-out, or backpressure."
        },
        {
          "kind": "interview",
          "question": "What's inside a channel?",
          "answer": "A pointer to a runtime hchan struct: a mutex-protected ring buffer plus two queues of parked goroutines, integrated with the scheduler. See hchan struct."
        },
        {
          "kind": "interview",
          "question": "Why does select need sudog?",
          "answer": "One goroutine can wait on many channels at once, and a sudog represents each separate waiting relationship, while a g has only one identity. Whichever channel fires first wakes the G, and the other sudogs are dequeued. See sudog and parked goroutines."
        },
        {
          "kind": "interview",
          "question": "Is an unbuffered channel slower?",
          "answer": "Not universally. It can hand a value directly to an already-waiting peer and skip the buffer, but it imposes synchronization, and a miss may park and wake a goroutine. Benchmark the actual contention pattern. See direct handoff."
        },
        {
          "kind": "interview",
          "question": "Why does select randomize?",
          "answer": "The poll order is shuffled for fairness, so the first case is not always favoured when several are ready and others do not starve. Separately, the lock order is the channels sorted by address, which prevents deadlock between selects. See select implementation."
        },
        {
          "kind": "interview",
          "question": "How do I stop a select case from firing?",
          "answer": "Set the channel variable to nil. A nil channel is never ready, so the case is disabled without restructuring the loop. See Nil-channel idiom in select."
        },
        {
          "kind": "interview",
          "question": "Is it safe to send a pointer through a channel?",
          "answer": "Yes. A send happens-before the corresponding receive completes, so writes made before the send are visible after the receive without extra synchronization, provided the sender stops touching the pointee. See memory-model guarantees."
        },
        {
          "kind": "interview",
          "question": "Who should close?",
          "answer": "The side or coordinator that can prove no future sends will occur; with several producers, a WaitGroup and one closer. See who closes a channel. There is no isClosed() because the channel could close between the check and the send, so it would inherently race. See send and receive algorithm."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "context",
      "title": "Go Context",
      "filename": "context.md",
      "path": "notes/go/context.md",
      "date": "2026-08-23",
      "concepts": [
        "Concurrency"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "Who owns a cancel function, and what happens if nobody calls it?",
          "answer": "The function that creates a cancelable child owns the returned cancel function and should call it, normally with defer cancel(). If nobody calls it, the child and its timer stay linked in the parent's children map until the parent is cancelled or the deadline expires, a resource leak that go vet flags with lostcancel."
        },
        {
          "kind": "recall",
          "question": "Why does Done() return a channel that is closed rather than one that receives a value?",
          "answer": "Closing a channel wakes every goroutine parked on it, while a send satisfies only one waiting receiver. Many goroutines select on ctx.Done(), and closing is the only way to notify all of them with a single operation."
        },
        {
          "kind": "recall",
          "question": "How does Value() find a value, and what does it cost?",
          "answer": "Value(key) walks up the parent chain one valueCtx at a time, comparing keys, until it matches or runs out of parents and returns nil. It is a linked-list lookup, not a map, so the cost is O(depth of the context tree)."
        },
        {
          "kind": "recall",
          "question": "How do I tell a timeout from an explicit cancel, or a domain abort from a client disconnect?",
          "answer": "Err() is context.DeadlineExceeded when the timer fired the cancellation and context.Canceled when the cancel function was called. For a domain abort versus a client disconnect, use WithCancelCause and read context.Cause(ctx), because Err() stays the stable sentinel."
        },
        {
          "kind": "recall",
          "question": "When is WithoutCancel or AfterFunc the right tool?",
          "answer": "WithoutCancel suits bounded work that must outlive the request: it keeps parent values but drops cancellation and deadline, so add a fresh explicit timeout. AfterFunc(ctx, f) runs f in its own goroutine after cancellation; its stop function does not wait for an already-started callback."
        },
        {
          "kind": "recall",
          "question": "Which context patterns leak goroutines?",
          "answer": "A lost cancel, and a sender that blocks on a result channel after the receiver returned on cancellation. Any launched goroutine without a termination path leaks, so select on both the result channel and ctx.Done."
        },
        {
          "kind": "interview",
          "question": "How would you build a payment-processing pipeline that respects a per-request deadline as it fans out across several downstream service calls?",
          "answer": "Derive WithTimeout once at the entry point and pass that single ctx through every downstream call. Each call either does its own select on ctx.Done() or passes ctx into an HTTP/gRPC client that honors it natively. The deadline is then enforced consistently, without each layer tracking a remaining-time budget. See deadlines and timeouts."
        },
        {
          "kind": "interview",
          "question": "How does Value() actually find the value?",
          "answer": "A linear walk up the parent chain comparing keys, not a hashmap lookup, so the cost grows with the depth of the context tree. See values."
        },
        {
          "kind": "interview",
          "question": "Why is Done() a closed channel instead of a sent value?",
          "answer": "Closing wakes every waiter; a send wakes only one. Many goroutines observe the same Done(), so closing notifies them all at once. See why Done() closes."
        },
        {
          "kind": "interview",
          "question": "How do you tell a timeout from an explicit cancel?",
          "answer": "Err() is DeadlineExceeded when the timer fired and Canceled after an explicit cancel; use Cause for the domain reason. See cancellation causes."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "deadlock-detector",
      "title": "Go Deadlock Detector",
      "filename": "deadlock-detector.md",
      "path": "notes/go/deadlock-detector.md",
      "date": "2026-08-23",
      "concepts": [
        "Runtime",
        "Production diagnostics"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "When does fatal error: all goroutines are asleep - deadlock! appear, and when does it not?",
          "answer": "It appears when the whole program has nothing left that could run: no runnable goroutine anywhere and no blocking syscall, pending timer, cgo call or GC in progress that could produce future work. It does not appear while any other goroutine, timer or netpoller wait could still make progress, for example a running HTTP server."
        },
        {
          "kind": "recall",
          "question": "Can the detector find two goroutines stuck on each other?",
          "answer": "No. It is a global check, not a pairwise or cycle analysis. If any other goroutine is still doing legitimate work, two goroutines stuck forever leak silently."
        },
        {
          "kind": "recall",
          "question": "Can the fatal error be recovered?",
          "answer": "No. It is a fatal error, not a regular panic, so recover() cannot catch it."
        },
        {
          "kind": "recall",
          "question": "How do I find leaked goroutines in a live service?",
          "answer": "Export runtime.NumGoroutine() as a gauge and alert on its trend, and inspect /debug/pprof/goroutine?debug=2 for full stacks and wait durations. Use goleak in tests to catch leaks at PR time, and the experimental goroutineleak profile in Go 1.26."
        },
        {
          "kind": "recall",
          "question": "Which behaviours look like deadlocks but are not?",
          "answer": "main returning kills all other goroutines with no deferred functions run. All goroutines sitting in time.Sleep is not a deadlock because pending timers are future work, and an idle server blocked on the netpoller is not one either. The race detector finds unsynchronized access, not deadlocks."
        },
        {
          "kind": "interview",
          "question": "If this only catches global deadlocks, how would you detect a leaked or stuck goroutine in a live payment service?",
          "answer": "Export runtime.NumGoroutine() as a monitored and alerted metric for unbounded growth. Take periodic pprof goroutine snapshots (/debug/pprof/goroutine?debug=2), which show full stacks and pinpoint where goroutines are stuck. In code review, be suspicious of any channel operation without a context.Context cancellation path or timeout (see Go Context). See detecting leaks the runtime won't report."
        },
        {
          "kind": "interview",
          "question": "Can you recover() from all goroutines are asleep?",
          "answer": "No. It is a fatal error, not a regular panic, and the runtime treats it as an unrecoverable program state. See decision flow."
        },
        {
          "kind": "interview",
          "question": "Why doesn't an idle HTTP server trigger the detector?",
          "answer": "A goroutine blocked on a socket read is waiting on the netpoller, so the runtime knows an event could still arrive. The netpoller counts as potential future work. See precision notes."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "defer",
      "title": "Go defer",
      "filename": "defer.md",
      "path": "notes/go/defer.md",
      "date": "2026-08-23",
      "concepts": [
        "Runtime"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "When exactly does a deferred call run, and in what order?",
          "answer": "A deferred call runs when the surrounding function returns, not at the end of the enclosing block. Multiple defers in the same function run in LIFO order, like a stack."
        },
        {
          "kind": "recall",
          "question": "When are the arguments of a deferred call evaluated?",
          "answer": "Immediately, when the defer statement executes, and the same goes for the receiver of a method call. Only the invocation is postponed; variables captured inside a deferred closure are resolved when the closure runs."
        },
        {
          "kind": "recall",
          "question": "Is defer expensive, and what changed in Go 1.13 and 1.14?",
          "answer": "Before Go 1.13 every defer heap-allocated a _defer struct. Go 1.13 stack-allocates it when possible, and Go 1.14 added open-coded defers that inline the call at each return point, making the common case essentially free. Open-coding applies only to functions with at most 8 defers and none in a loop."
        },
        {
          "kind": "recall",
          "question": "How does a deferred function turn a panic into an error?",
          "answer": "It calls recover() and assigns an error into a named return value. A deferred function runs after the return expression is evaluated but before control returns to the caller, so it can still modify the named result. Without a named result there is nothing to assign into."
        },
        {
          "kind": "recall",
          "question": "Where does recover() work, and where does it silently do nothing?",
          "answer": "It works only when called directly inside a deferred function. Called anywhere else, including in a function called from a deferred function, it returns nil and does nothing."
        },
        {
          "kind": "recall",
          "question": "Why is defer inside a loop a resource-leak smell?",
          "answer": "Deferred calls run only when the function returns, not per iteration, so defer f.Close() piles up and can exhaust the file descriptor limit. It also defeats open-coding. Wrap the loop body in its own function, or close explicitly inside the loop."
        },
        {
          "kind": "interview",
          "question": "How would you detect this kind of bug in code review?",
          "answer": "Treat any defer inside a for loop body as suspect. It is not automatically wrong, but it is the most common defer-related resource-leak pattern in real codebases, because deferred calls run only when the function returns. See defer inside a loop."
        },
        {
          "kind": "interview",
          "question": "Is defer expensive?",
          "answer": "Not since Go 1.14 for the common case, thanks to open-coded defers. The old cost still applies to defers inside loops and in functions with more than 8 defers. See implementation history."
        },
        {
          "kind": "interview",
          "question": "What does this print: x := 1; defer fmt.Println(x); x = 2?",
          "answer": "It prints 1. Arguments are evaluated when the defer statement executes, so x is copied then and the later x = 2 does not affect it. See argument evaluation timing."
        },
        {
          "kind": "interview",
          "question": "Why does the recover-to-error pattern need named results?",
          "answer": "The deferred function must assign into something that outlives the return expression, and a named result is that variable. Without one there is nothing for the deferred function to assign into. See defer with named return values."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "escape-analysis-gc-tuning",
      "title": "Go Escape Analysis and GC Tuning",
      "filename": "escape-analysis-gc-tuning.md",
      "path": "notes/go/escape-analysis-gc-tuning.md",
      "date": "2026-08-23",
      "concepts": [
        "Memory",
        "Production diagnostics"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "How does the compiler decide between stack and heap?",
          "answer": "Escape analysis runs at compile time, per variable, and traces whether a pointer to it can be reached after the creating function returns. If the address can outlive its stack frame, the variable escapes to the heap; otherwise it stays on the stack."
        },
        {
          "kind": "recall",
          "question": "What are the common causes of escaping, and how do I check them?",
          "answer": "Returning a pointer to a local, storing a pointer in a global or longer-lived struct, passing a value into an interface{} parameter, closures that escape, sending pointers on a channel, sizes unknown at compile time, and calls the compiler cannot prove. Check with go build -gcflags=\"-m\", which prints lines such as moved to heap: x."
        },
        {
          "kind": "recall",
          "question": "Why is a global variable not a heap allocation, yet still a GC root?",
          "answer": "A global's own storage slot is reserved at compile and link time in the data or bss segment, not through mallocgc, so it is never heap allocated. The GC still treats all package-level pointers, and everything reachable through them, as part of its root set, like goroutine stacks."
        },
        {
          "kind": "recall",
          "question": "What do GOGC and GOMEMLIMIT control, and should I use both?",
          "answer": "GOGC sets the heap-growth target: live heap plus (live heap plus GC roots) times GOGC / 100. GOMEMLIMIT (Go 1.19+) is a soft limit on runtime-managed memory. Use both: GOGC for the normal CPU/memory trade-off and GOMEMLIMIT as a soft pressure signal, remembering it is not a hard OOM guarantee."
        },
        {
          "kind": "recall",
          "question": "What changes with Green Tea GC in Go 1.26?",
          "answer": "It is the default collector implementation. It reorganizes marking and scanning for better locality and scalability, especially for small objects, but remains Go's concurrent tracing collector with short STW transitions, write barriers, pacer and mark assists. Release notes report roughly 10-40% lower GC overhead in GC-heavy programs; the opt-out GOEXPERIMENT=nogreenteagc is expected to disappear in Go 1.27."
        },
        {
          "kind": "recall",
          "question": "What should I measure before tuning?",
          "answer": "Allocation rate, GC CPU, and live heap. Use GODEBUG=gctrace=1 and runtime/metrics, heap profiles for who retains memory and allocation profiles for who creates it, and compare with RSS and container metrics."
        },
        {
          "kind": "interview",
          "question": "Would you use GOGC or GOMEMLIMIT alone, or both?",
          "answer": "Both together. GOMEMLIMIT is the backstop and GOGC is tuned for normal-operation efficiency; GOMEMLIMIT is soft, not a hard OOM guarantee. See GC tuning knobs."
        },
        {
          "kind": "interview",
          "question": "Why is an unbounded global cache a common Go memory leak, given it has a GC?",
          "answer": "The GC only reclaims unreachable memory. A global holding stale-but-still-referenced entries keeps them reachable from a root, so they live forever regardless of whether they are logically still needed. Bound or expire the entries. See unbounded global cache."
        },
        {
          "kind": "interview",
          "question": "Does taking &x force x onto the heap?",
          "answer": "No. x escapes only if the pointer outlives the function: addOne keeps x on the stack, while newCounter returning &x moves it to the heap. Verify with go build -gcflags=\"-m\". See taking an address does not force a heap allocation."
        },
        {
          "kind": "interview",
          "question": "What do you check before touching GOGC?",
          "answer": "Allocation rate, GC CPU, and live heap, using gctrace and runtime/metrics. Heap profiles then show who retains memory and allocation profiles who creates it. See measure before tuning."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "garbage-collector",
      "title": "Go Garbage Collector",
      "filename": "garbage-collector.md",
      "path": "notes/go/garbage-collector.md",
      "date": "2026-08-23",
      "concepts": [
        "Memory",
        "Production diagnostics"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What kind of collector is Go's, and what does tri-color marking do?",
          "answer": "A concurrent, tri-color, non-generational, non-compacting mark-and-sweep collector. Marking colors objects white (unvisited), grey (visited, outgoing pointers not yet scanned) or black (fully scanned): roots start grey, grey objects are scanned until none remain, and whatever is still white is unreachable and reclaimed."
        },
        {
          "kind": "recall",
          "question": "Why is a write barrier needed, and what does the hybrid barrier shade?",
          "answer": "Mutators change the pointer graph during marking, so a black object can gain a pointer to a white object while the last grey reference to it is removed, and the white object would be freed while reachable. The hybrid barrier (since Go 1.8) shades both the old value being overwritten and the new value being written, without re-scanning any stack."
        },
        {
          "kind": "recall",
          "question": "What are the phases of a GC cycle, and which ones stop the world?",
          "answer": "Four phases: mark setup, concurrent mark, mark termination, and concurrent (lazy) sweep. Only mark setup and mark termination stop the world, and both are very brief, typically sub-millisecond."
        },
        {
          "kind": "recall",
          "question": "What is mutator assist, and why does it show up as latency?",
          "answer": "During concurrent mark, a goroutine that allocates faster than the GC workers keep up is forced to do mark work proportional to what it just allocated. The work lands on that specific goroutine, so an allocation-heavy hot path sees latency spikes lining up with GC cycles."
        },
        {
          "kind": "recall",
          "question": "Why is Go's GC not generational or compacting?",
          "answer": "Escape analysis already keeps many short-lived objects on the stack, which reduces the payoff of generational collection. Compaction would need a read barrier or STW pauses to update pointers, which conflicts with Go's low-latency priority, and unsafe.Pointer and cgo make moving objects dangerous."
        },
        {
          "kind": "recall",
          "question": "What counts as a GC root?",
          "answer": "Goroutine stacks, scanned once per goroutine during mark, plus global variables. Marking follows pointer chains from them, so a global holding stale pointers keeps everything it references alive."
        },
        {
          "kind": "interview",
          "question": "If goroutine stacks are scanned once during mark, what if the stack changes after that scan?",
          "answer": "The write barrier's shading applies to the goroutine's own pointer writes, with mutator assist cooperation. The runtime uses preemption to bring a goroutine to a safe point for its one-time scan. See the write barrier and mutator assist."
        },
        {
          "kind": "interview",
          "question": "Why not use a generational or compacting collector like Java?",
          "answer": "Escape analysis already captures much of the generational benefit. Compaction would need read barriers or STW pauses that conflict with Go's low-latency priority. See why non-generational and non-compacting."
        },
        {
          "kind": "interview",
          "question": "Why does the hybrid barrier shade both the old and the new pointer?",
          "answer": "Shading both closes the lost-object hazard from both directions and removes the need to re-scan stacks. See the write barrier."
        },
        {
          "kind": "interview",
          "question": "Which phases stop the world?",
          "answer": "Mark setup and mark termination, both very brief. Concurrent mark and concurrent sweep do not stop the world. See the four phases of a GC cycle."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "generics",
      "title": "Go Generics",
      "filename": "generics.md",
      "path": "notes/go/generics.md",
      "date": "2026-08-23",
      "concepts": [],
      "cards": [
        {
          "kind": "recall",
          "question": "How do constraints work, and what does ~ mean?",
          "answer": "A constraint is an interface that can also list a type set, such as ~int | ~float64. ~int matches any type whose underlying type is int, so type UserID int satisfies it, while a plain int in the union would reject UserID."
        },
        {
          "kind": "recall",
          "question": "When must I instantiate a generic function explicitly?",
          "answer": "Only when a type parameter appears solely in the return type, so inference has nothing to work from, for example Zeroint. Otherwise inference from the function arguments fills in the concrete types."
        },
        {
          "kind": "recall",
          "question": "How does Go implement generics compared with C++ and Java?",
          "answer": "C++ uses full monomorphization (one compiled copy per type, fast but larger binaries). Java uses type erasure (one version, boxing and casts at runtime). Go uses a hybrid called GCShape stenciling plus dictionaries."
        },
        {
          "kind": "recall",
          "question": "What is a GCShape, and why can *Foo and *Bar share compiled code?",
          "answer": "Two types share a GCShape if and only if they have the same underlying type or are both pointer types. *Foo and *Bar are both pointers, so they compile to one shared instantiation, and a hidden dictionary supplies any type-specific information."
        },
        {
          "kind": "recall",
          "question": "What can generics not do?",
          "answer": "A method cannot declare its own type parameters, only use those of its receiver type, so the workaround is a free function. Inference also cannot determine a type parameter that appears only in the return type."
        },
        {
          "kind": "recall",
          "question": "When should I use interfaces instead?",
          "answer": "Use interfaces when a simple method-based design already captures the need and the set of types is small and fixed, as in behavioural polymorphism and dependency inversion. Generics fit data structures and algorithms over arbitrary data shapes."
        },
        {
          "kind": "interview",
          "question": "Why is it safe for *Foo and *Bar to share a shape, given they point to totally different types?",
          "answer": "The shared code only dereferences, copies, or hands the pointer to the GC as a word to trace, and none of that depends on the pointed-to type. Anything that needs that type, such as calling a method or computing element size, goes through the dictionary. See the dictionary."
        },
        {
          "kind": "interview",
          "question": "When would you deliberately not use generics?",
          "answer": "When a simple interface{ Method() } design already captures the need cleanly and the type set is naturally small and fixed. Generics shine for algorithms over arbitrary data shapes (containers, Map/Filter/Reduce) and less so for classic OOP-style polymorphism where a few concrete types share behavior. See Go Interfaces."
        },
        {
          "kind": "interview",
          "question": "What does ~int do?",
          "answer": "It matches any type whose underlying type is int, including custom types such as type UserID int. Without the tilde only int itself would match. See constraints."
        },
        {
          "kind": "interview",
          "question": "How does Go implement generics?",
          "answer": "With GCShape stenciling plus dictionaries, a hybrid of monomorphization and erasure. Types that share a GCShape use one compiled instantiation that receives a hidden dictionary, and types with distinct shapes each get their own compiled copy. See GCShape stenciling and dictionaries."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "interfaces",
      "title": "Go Interfaces",
      "filename": "interfaces.md",
      "path": "notes/go/interfaces.md",
      "date": "2026-08-23",
      "concepts": [],
      "cards": [
        {
          "kind": "recall",
          "question": "What is inside an interface value, and how does eface differ from iface?",
          "answer": "A two-word pair: a type word and a data pointer. eface (any) holds a *_type and the data pointer with no method table, while iface holds an *itab and the data pointer, and the itab carries the interface type, concrete type, a hash and the method pointers."
        },
        {
          "kind": "recall",
          "question": "Why does my type not satisfy this interface?",
          "answer": "Method sets: T includes only value-receiver methods, while *T includes both value and pointer receiver methods. So a T value does not satisfy an interface whose methods use pointer receivers, and you must use &T{}. The compiler's automatic (&c).Inc() applies only to direct calls, not to interface satisfaction."
        },
        {
          "kind": "recall",
          "question": "Does converting a value to an interface allocate?",
          "answer": "It can, because the data word is a pointer, so a non-pointer value generally has to live on the heap. Pointer-shaped values are stored directly with no allocation, and small integers 0 to 255, zero-size types, constants and non-escaping values avoid allocating. Measure with -gcflags='-m' or -benchmem."
        },
        {
          "kind": "recall",
          "question": "What does calling a method through an interface cost, and what can remove that cost?",
          "answer": "It is an indirect call through fun[n], which costs a few cycles, but the larger cost is that it blocks inlining and the optimizations inlining enables. Devirtualization removes it when the compiler can prove the concrete type, and since Go 1.21 PGO devirtualizes hot indirect calls speculatively."
        },
        {
          "kind": "recall",
          "question": "Why is err != nil true when I returned a nil pointer?",
          "answer": "An interface equals nil only when both its type word and data word are nil. Returning a nil *MyError as error gives a set type/itab word with nil data, so the interface is not nil. Return a literal nil or declare the variable as the interface type."
        },
        {
          "kind": "recall",
          "question": "When should I use interfaces and when generics?",
          "answer": "Use interfaces for behavioural polymorphism and dependency inversion, and generics for data structures and algorithms over concrete types, where they avoid boxing. Method calls on a type parameter may still be indirect through the dictionary, so do not rewrite an interface hierarchy expecting free speed."
        },
        {
          "kind": "interview",
          "question": "What's in an interface value?",
          "answer": "Two words. eface holds a type pointer and a data pointer, and iface holds an itab pointer and a data pointer, where the itab has the interface type, concrete type, hash and method pointers. See internal representation and the itab."
        },
        {
          "kind": "interview",
          "question": "Why doesn't my type satisfy this interface?",
          "answer": "Usually a pointer receiver: the method set of T has only value-receiver methods, while *T has both. A T value stored in an interface is an unaddressable copy, so Go refuses to use pointer-receiver methods on it. See method sets."
        },
        {
          "kind": "interview",
          "question": "Does var x any = 42 allocate?",
          "answer": "Not necessarily. Runtime boxing may allocate, but values 0 to 255 can reuse runtime.staticuint64s, constants may live in static data, and non-escaping conversions can stay on the stack. Measure the actual expression. See boxing and allocation."
        },
        {
          "kind": "interview",
          "question": "How does polymorphism cost anything in Go?",
          "answer": "A method call through an interface is an indirect call, but the bigger cost is lost inlining and the optimizations that depend on it. PGO devirtualization (Go 1.21+) can remove the indirection on hot call sites. See the itab."
        },
        {
          "kind": "interview",
          "question": "Why is err != nil true when I returned nil?",
          "answer": "Because you returned a nil pointer of a concrete type, which builds an interface with a set type/itab word and a nil data word. i == nil needs both words nil, so the check is true. See the nil-pointer trap."
        },
        {
          "kind": "interview",
          "question": "How would you detect that bug in review or a test?",
          "answer": "Analyzers such as nilness (from golang.org/x/tools, available through gopls and golangci-lint) catch some static patterns. More reliably, write a table-driven test that asserts on the returned interface, not the concrete type. The durable fix is API discipline: never declare a concrete error type as a function's return type."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "maps-legacy-buckets",
      "title": "Go Maps: Legacy Buckets (before Go 1.24)",
      "filename": "maps-legacy-buckets.md",
      "path": "notes/go/maps-legacy-buckets.md",
      "date": "2026-08-23",
      "concepts": [
        "Memory"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "How was the bucket-based map laid out, and how did lookup work?",
          "answer": "An array of 2^B buckets, each holding up to 8 key/value pairs with a tophash byte per slot and a pointer to an overflow bucket. Lookup hashes the key, uses the low B bits to pick the bucket, compares the top 8 bits with tophash, does a full key comparison on a match, and follows the overflow chain if the bucket is full without a match."
        },
        {
          "kind": "recall",
          "question": "What triggered growth, and who did the migration work?",
          "answer": "Growth triggers were a load factor above about 6.5 entries per bucket (doubling, B plus 1) or too many overflow buckets (same-size growth). The insert that crossed the threshold allocated the new array in hashGrow(), and later writes and deletes evacuated one or two old buckets each."
        },
        {
          "kind": "recall",
          "question": "Why was growth spread across later writes?",
          "answer": "To amortize the cost instead of causing one huge pause. It has the same motivation as incremental stack growth and GC pacing."
        },
        {
          "kind": "recall",
          "question": "How did the runtime detect concurrent map access in this design?",
          "answer": "With the hashWriting bit in hmap.flags, set before a write. If it is already set, the runtime crashes with fatal error: concurrent map writes, and a read during a write gives fatal error: concurrent map read and map write."
        },
        {
          "kind": "recall",
          "question": "What did sync.Map look like before Go 1.24?",
          "answer": "A read-only read map plus a dirty map. Reads hit read with an atomic load and no lock, misses fall through to dirty under a mutex, and enough misses promote dirty to read. It cost roughly double the memory and made first writes expensive."
        },
        {
          "kind": "interview",
          "question": "Does growth cause unpredictable write latency?",
          "answer": "Yes, slightly. A write right after growth starts may also evacuate a bucket, so it does marginally more work, which is a small source of tail latency variance in high-throughput services. Preallocating with make(map[K]V, expectedSize) avoids growth on hot paths. See write latency after growth."
        },
        {
          "kind": "interview",
          "question": "How would you get deterministic map output?",
          "answer": "Extract the keys into a slice, sort it, and iterate over the sorted keys, because range order is randomized. See Go Maps: Swiss Tables."
        },
        {
          "kind": "interview",
          "question": "Who does the evacuation work?",
          "answer": "The later writes and deletes: each mapassign or mapdelete after growth evacuates one or two old buckets before doing its own work. hashGrow() itself only allocates the new array and sets oldbuckets. See who triggers growth and who migrates data."
        },
        {
          "kind": "interview",
          "question": "What were the two growth triggers?",
          "answer": "Exceeding the load factor (about 6.5 entries per bucket) caused doubling growth, where B increments by 1. Too many overflow buckets relative to live entries caused same-size growth, which reorganizes buckets to remove wasted overflow chains without adding capacity. See growth triggers."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "maps-swiss-tables",
      "title": "Go Maps: Swiss Tables (Go 1.24+)",
      "filename": "maps-swiss-tables.md",
      "path": "notes/go/maps-swiss-tables.md",
      "date": "2026-08-23",
      "concepts": [
        "Memory"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "How are Go maps implemented today, and what changed in Go 1.24?",
          "answer": "Go 1.24 (Feb 2025) replaced buckets with overflow chains by Swiss tables: groups of 8 slots with a control word matched in parallel, and large maps as a directory of bounded tables that split independently. User-visible semantics did not change."
        },
        {
          "kind": "recall",
          "question": "Why is the control word fast, and why are false positives fine?",
          "answer": "One uint64 load of the group's control word, an XOR with the broadcast h2 fingerprint, and a bit trick test all 8 slots at once. h2 is only 7 bits, so unrelated keys collide about 1 in 128 times, but a match is just a hint that triggers a full key comparison."
        },
        {
          "kind": "recall",
          "question": "What happens when a large map grows?",
          "answer": "Only one table grows at a time, and each table has at most 1024 slots (about 896 live entries at 7/8 load). A full table at the limit splits in two by the next hash bit, and the directory doubles first if needed, so there is no global rehash."
        },
        {
          "kind": "recall",
          "question": "Why do deletes leave tombstones?",
          "answer": "Clearing a slot could cut a probe sequence that runs through it and orphan entries placed later by earlier collisions, so deletion writes a 0xFE tombstone. If the deleted entry's group still has an empty slot, the slot can be marked empty instead."
        },
        {
          "kind": "recall",
          "question": "Which map semantics are the same as before, and which advice still holds?",
          "answer": "All user-visible semantics are unchanged. Iteration order stays randomized, the hash seed stays randomized, maps are still not thread-safe, elements are not addressable, missing keys give the zero value, deleting during iteration is legal, clear(m) retains capacity, maps never shrink, and len(m) is O(1)."
        },
        {
          "kind": "recall",
          "question": "What does fatal error: concurrent map writes mean, and what is the fix?",
          "answer": "The runtime's best-effort detection saw unsynchronized concurrent access to a map, and it is a fatal error that recover cannot catch. Protect the map with sync.Mutex or sync.RWMutex, use sync.Map for its specialized workloads, or shard the map across N maps with their own mutexes."
        },
        {
          "kind": "recall",
          "question": "When is sync.Map the right choice?",
          "answer": "For write-once, read-many access (such as a cache populated at startup) or for disjoint key sets per goroutine. For general workloads it is slower than RWMutex plus a plain map."
        },
        {
          "kind": "interview",
          "question": "How are Go maps implemented?",
          "answer": "With Swiss Tables since Go 1.24, and before that with buckets and overflow chains, so state the version boundary. Entries live in groups of 8 slots with a control word, and large maps are a directory of bounded tables. See why it changed."
        },
        {
          "kind": "interview",
          "question": "Why is the control word fast?",
          "answer": "The 8 fingerprints in a group are matched in parallel in one step instead of 8 byte comparisons with 8 unpredictable branches. Portable builds use SWAR bit tricks, and amd64 uses compiler intrinsics. See lookup by parallel control-byte matching."
        },
        {
          "kind": "interview",
          "question": "What happens when a map grows?",
          "answer": "A single table splits, and each table is bounded at 1024 slots (about 896 live entries at 7/8 load), so there is no global rehash. The legacy design doubled the whole bucket array and evacuated it lazily. See extendible hashing."
        },
        {
          "kind": "interview",
          "question": "Did anything change for me as a user?",
          "answer": "Nothing semantically, only performance. Iteration order, hash seed randomization, thread-safety rules, addressability and the other map semantics are the same. See what did not change."
        },
        {
          "kind": "interview",
          "question": "Why tombstones?",
          "answer": "To keep probe sequences intact. Clearing a deleted slot could truncate a probe path and orphan keys inserted later after collisions, so lookup must continue past a tombstone. See load factor and tombstones."
        },
        {
          "kind": "interview",
          "question": "How would you get deterministic map output?",
          "answer": "Extract the keys into a slice, sort it, and iterate over the sorted keys, because range order is randomized. encoding/json already sorts map keys when marshaling. See what did not change."
        },
        {
          "kind": "interview",
          "question": "Do concurrent map reads and writes panic?",
          "answer": "They crash the process with a fatal error (concurrent map writes or concurrent map read and map write), not a panic, so recover cannot catch it. See fatal error: concurrent map writes."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "memory-allocator",
      "title": "Go Memory Allocator",
      "filename": "memory-allocator.md",
      "path": "notes/go/memory-allocator.md",
      "date": "2026-08-23",
      "concepts": [
        "Memory"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "Why is Go's allocator organized as mcache, mcentral, and mheap?",
          "answer": "It follows TCMalloc: a global lock on every allocation would be a contention bottleneck, so the fast path is a lock-free per-P mcache. A locked, shared mcentral per span class refills it, and the global mheap manages arenas and talks to the OS, so more locking happens only as a request moves up."
        },
        {
          "kind": "recall",
          "question": "What are size classes, and what do they cost and buy?",
          "answer": "A fixed table of about 70 classes from 8 B up to 32 KB, with every request rounded up to the nearest class. This buys cheap allocation and free with equal-size slots and no external fragmentation, and costs some internal fragmentation, for example a 20-byte request using a 24-byte slot."
        },
        {
          "kind": "recall",
          "question": "Which allocation path does an object take: tiny, small, or large?",
          "answer": "Objects under 16 bytes with no pointers take the tiny path, packed into a 16-byte block per P. Objects up to 32 KB take the small path through mcache, mcentral and mheap, and objects over 32 KB go straight to mheap in whole pages."
        },
        {
          "kind": "recall",
          "question": "Why are scan and noscan spans separate, and how does that help the GC?",
          "answer": "The scan/noscan flag is part of the span class, so pointer-free data such as []byte backing arrays lives in separate spans. The GC only traces pointers, so it skips noscan spans entirely during marking, which cuts scan work for programs that move many raw buffers."
        },
        {
          "kind": "recall",
          "question": "What is an arena, and how does the runtime find the span for an address?",
          "answer": "An arena is the unit in which mheap manages address space, 64 MB on most 64-bit platforms, described by a heapArena that records the owning mspan for each 8 KB page. The runtime indexes the high bits of an address into a sparse multi-level table to find the heapArena, then reads the span from it."
        },
        {
          "kind": "interview",
          "question": "Why does this per-P caching design remind you of something else we've discussed?",
          "answer": "It is structurally identical to sync.Pool: a per-P local cache for the lock-free fast path, a shared tier as the slower fallback (mcentral here, cross-P stealing in the Pool), and a global tier at the top (mheap here, the OS or GC for the Pool). Go reuses this sharding pattern as its standard answer to lock contention on hot paths. See the three-tier hierarchy."
        },
        {
          "kind": "interview",
          "question": "Why 64 MB specifically as the arena size?",
          "answer": "It is a practical middle ground. It is large enough that the top-level lookup table stays small and cheap, and small enough that a process does not commit huge address space upfront, and arenas are reserved lazily. See arenas."
        },
        {
          "kind": "interview",
          "question": "Why does Go round allocations up to size classes?",
          "answer": "Slots in a span are identical, so allocation is a pop from a free list and there is no external fragmentation. The price is internal fragmentation from rounding up. See size classes."
        },
        {
          "kind": "interview",
          "question": "Why can the GC skip some memory entirely?",
          "answer": "Pointer-free objects live in noscan spans, and marking never looks inside those spans. See scan and noscan spans."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "memory-model",
      "title": "Go Memory Model",
      "filename": "memory-model.md",
      "path": "notes/go/memory-model.md",
      "date": "2026-08-23",
      "concepts": [
        "Concurrency"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What is a data race, and what does data-race-free buy you?",
          "answer": "A data race is a read or write to a memory location concurrent with another write to it, unless the accesses are atomic. Race-free programs get DRF-SC: they behave as if all goroutines were interleaved on a single processor in a sequentially consistent order, provided the happens-before edges really exist."
        },
        {
          "kind": "recall",
          "question": "Which primitives create a happens-before edge, and what exactly do they guarantee?",
          "answer": "A channel send is synchronized before the matching receive completes, and a close before a receive that returns because of it. The kth receive on a buffered channel precedes the k+Cth send, an Unlock precedes a later Lock, the function passed to Once.Do returning precedes every Do return, and atomics behave as one sequentially consistent order."
        },
        {
          "kind": "recall",
          "question": "Why is a channel a publication mechanism and not just transport?",
          "answer": "The send is synchronized before the receive completes, so everything written before the send is visible to the receiver, which makes sending a pointer a safe ownership transfer. For an unbuffered channel the receive is also synchronized before the send completes, so it works as a rendezvous."
        },
        {
          "kind": "recall",
          "question": "Does starting or finishing a goroutine synchronize anything?",
          "answer": "Starting does: a go f() statement is synchronized before f begins executing. Finishing does not: there is no edge from a goroutine ending back to its creator, so join it with a channel, WaitGroup, or another primitive."
        },
        {
          "kind": "recall",
          "question": "Which common patterns look safe but are racy?",
          "answer": "Busy-waiting on a plain done bool flag, double-checked locking that reads a pointer outside the lock without atomics, and copying structs that contain used locks, Once, Cond, atomics or WaitGroup. Sleeps and \"it worked in tests\" are also not synchronization."
        },
        {
          "kind": "interview",
          "question": "What does data-race-free buy you?",
          "answer": "DRF-SC: race-free programs behave as if all goroutines were interleaved on a single processor in a sequentially consistent order. This does not mean source order, and it holds only when the happens-before edges are real. See the mental model."
        },
        {
          "kind": "interview",
          "question": "Does starting a goroutine guarantee its writes are visible later?",
          "answer": "No. Starting creates an edge into the goroutine, not a join edge back to the creator, so you need a channel, WaitGroup or similar to see its writes. See initialization and goroutine start."
        },
        {
          "kind": "interview",
          "question": "Can a failed TryLock be used as a memory fence?",
          "answer": "No. A failed TryLock or TryRLock has no synchronizing effect, and only successful calls are equivalent to their blocking counterparts. See locks protect invariants."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "mutex",
      "title": "Go sync.Mutex",
      "filename": "mutex.md",
      "path": "notes/go/mutex.md",
      "date": "2026-08-23",
      "concepts": [
        "Concurrency"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What is in a Mutex, and what does the state word encode?",
          "answer": "A Mutex wraps an internal mutex made of state int32 and sema uint32, plus a noCopy marker for go vet. In state, bit 0 is locked, bit 1 is woken, bit 2 is starving, and the upper bits count waiters; sema is the runtime semaphore used to park and wake goroutines."
        },
        {
          "kind": "recall",
          "question": "What does an uncontended Lock cost, and what happens when it is contended?",
          "answer": "An uncontended Lock is one atomic compare-and-swap from 0 to locked, with no queue, scheduler operation or system call. When contended, the goroutine may spin briefly if the owner is expected to release soon, otherwise it increments the waiter count and parks on the mutex semaphore."
        },
        {
          "kind": "recall",
          "question": "What is the difference between normal and starvation mode?",
          "answer": "In normal mode a woken waiter competes with newly arriving goroutines, which may win (barging); this favors throughput. After a waiter fails to acquire for about one millisecond, the mutex switches to starvation mode: ownership is handed directly to the front waiter and new arrivals queue at the back, which protects fairness and tail latency."
        },
        {
          "kind": "recall",
          "question": "How does the runtime park and wake waiters without losing a wakeup?",
          "answer": "The address of sema identifies a queue of sudog entries in the runtime semaphore table, and waiters park on it with gopark. The runtime semaphore is a reliable sleep and wakeup mechanism, so a wakeup is not lost when Unlock races with a goroutine preparing to sleep."
        },
        {
          "kind": "recall",
          "question": "What does a mutex guarantee under the memory model?",
          "answer": "For calls n < m, the n-th Unlock synchronizes before the m-th successful Lock. A successful TryLock counts as a Lock, and a failed TryLock establishes no happens-before edge."
        },
        {
          "kind": "recall",
          "question": "How do you find mutex contention in production?",
          "answer": "Enable the mutex profile with runtime.SetMutexProfileFraction and read /debug/pprof/mutex, which attributes time spent waiting for contended mutexes. The block profile (runtime.SetBlockProfileRate) covers more blocking operations; either profile shows contention sites, so pair it with code inspection and execution traces."
        },
        {
          "kind": "interview",
          "question": "What does an uncontended Lock cost?",
          "answer": "One atomic CAS from 0 to locked, with no queue, scheduler operation or system call. See lock fast path."
        },
        {
          "kind": "interview",
          "question": "Is Mutex a spinlock?",
          "answer": "No. It spins briefly when the runtime predicts the owner will release soon, then parks the goroutine on the mutex semaphore. See contended lock path."
        },
        {
          "kind": "interview",
          "question": "Why can a woken waiter lose to a new goroutine?",
          "answer": "In normal mode a woken waiter does not own the mutex, it races with goroutines that are already running. This barging improves throughput. See normal and starvation modes."
        },
        {
          "kind": "interview",
          "question": "How does starvation mode fix that?",
          "answer": "After a waiter fails to acquire the mutex for about 1 ms, the mutex enters starvation mode. Unlock then hands ownership directly to the front waiter, and new arrivals do not spin or steal but join the back of the queue."
        },
        {
          "kind": "interview",
          "question": "What happens on Unlock of an unlocked mutex?",
          "answer": "It is a fatal runtime error. See unlock path."
        },
        {
          "kind": "interview",
          "question": "Can another goroutine unlock a mutex?",
          "answer": "Yes, a mutex is not tied to a goroutine, so one goroutine may lock it and another unlock it. This is occasionally useful for handoff protocols, but ordinary code should keep ownership obvious. See ownership and copying."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "rwmutex",
      "title": "Go sync.RWMutex",
      "filename": "rwmutex.md",
      "path": "notes/go/rwmutex.md",
      "date": "2026-08-23",
      "concepts": [
        "Concurrency"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "How does RWMutex track readers and a waiting writer with one counter?",
          "answer": "readerCount is a signed counter: RLock adds 1 and RUnlock subtracts 1. A writer subtracts rwmutexMaxReaders (1<<30), making it negative, which signals a waiting writer while the magnitude still encodes how many readers were active."
        },
        {
          "kind": "recall",
          "question": "Why does a waiting writer block new readers?",
          "answer": "The writer flips readerCount negative before the existing readers finish, so every new RLock blocks. Without this, a continuous stream of overlapping readers could keep the count above zero forever and starve the writer."
        },
        {
          "kind": "recall",
          "question": "Why does a recursive RLock deadlock?",
          "answer": "If a writer calls Lock between the outer and inner RLock, the counter is already negative, so the inner RLock blocks on the same goroutine that holds the first read lock. That goroutine never reaches its RUnlock, so the writer waits on the reader and the reader on the writer."
        },
        {
          "kind": "recall",
          "question": "When is RWMutex actually worth it over a plain Mutex?",
          "answer": "Only when reads are both frequent and held long enough that concurrent readers are a real win, because RWMutex has more overhead per operation. More reads than writes alone is not enough; with very short critical sections and little contention a plain Mutex can be faster."
        },
        {
          "kind": "recall",
          "question": "Can you upgrade a read lock to a write lock?",
          "answer": "No. RWMutex cannot be upgraded or downgraded atomically between read and write modes."
        },
        {
          "kind": "interview",
          "question": "How would you fix the recursive RLock example?",
          "answer": "Acquire the read lock once at the outermost call and have inner functions treat the state as already locked, or restructure so inner() needs no independent acquisition. See recursive RLock deadlock."
        },
        {
          "kind": "interview",
          "question": "Would you always reach for RWMutex when you have more reads than writes?",
          "answer": "No. Read duration and actual contention matter more than the raw read to write ratio, and RWMutex costs more per operation than Mutex. See when RWMutex is worth it."
        },
        {
          "kind": "interview",
          "question": "Can I upgrade RLock to Lock?",
          "answer": "No. You must release and reacquire, which creates a gap where the protected invariant can change. See memory-model and API edges."
        },
        {
          "kind": "interview",
          "question": "How does a writer avoid starvation?",
          "answer": "It flips readerCount negative immediately, so new readers block and the writer only waits for readers that were already active. See why the writer flips the sign immediately."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "scheduler-gmp",
      "title": "Go Scheduler (GMP)",
      "filename": "scheduler-gmp.md",
      "path": "notes/go/scheduler-gmp.md",
      "date": "2026-08-23",
      "concepts": [
        "Runtime"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "How does go func(){...}() end up running on a core?",
          "answer": "The new G lands in the creating P's runnext slot, its local queue, or the global queue. An idle or stealing P picks it up, and the M holding that P executes it."
        },
        {
          "kind": "recall",
          "question": "Where can a runnable goroutine live, and how does work stealing work?",
          "answer": "In three places, checked in this order: runnext (1 slot per P), the local run queue (256 slots per P) and the global queue. A P with nothing local checks the global queue, polls the netpoller, then steals half of a random victim's queue, and on the final pass may also take its runnext after a brief spin."
        },
        {
          "kind": "recall",
          "question": "Why is a pod CPU-throttled despite a correct GOMAXPROCS?",
          "answer": "GOMAXPROCS limits parallelism (how many goroutines run at once), while a cgroup CPU limit is a throughput limit of N CPU-seconds per 100ms period. A bursty app can exhaust that quota and be throttled even with a matched GOMAXPROCS."
        },
        {
          "kind": "recall",
          "question": "What really happens on a blocking syscall versus a socket read?",
          "answer": "On a blocking syscall the M optimistically keeps its P, and sysmon hands the P off only if the P has queued work, no idle Ps remain, or the syscall runs roughly 10ms or more. A socket read uses a non-blocking fd: the G parks on the fd's pollDesc, the M is freed at once, and the netpoller makes the G runnable when the fd is ready."
        },
        {
          "kind": "recall",
          "question": "Why doesn't a tight for {} loop hang the program?",
          "answer": "Since Go 1.14, sysmon detects a G running over 10ms and sends SIGURG, whose handler forces the G into asyncPreempt at an async safe point. The scheduler then runs other goroutines."
        },
        {
          "kind": "recall",
          "question": "Why are goroutines cheap, and how do their stacks grow and shrink?",
          "answer": "A goroutine starts with a 2KB heap-allocated stack, _Gdead Gs are reused from per-P free lists, and a context switch stays in user space. Stacks grow by doubling through morestack and copystack when the prologue check fails, and shrink by half during GC stack scanning when less than 1/4 is used."
        },
        {
          "kind": "recall",
          "question": "Why does RSS stay high after a memory spike?",
          "answer": "The heap's virtual address space stays reserved, and physical pages are returned to the OS only by the background scavenger, bgscavenge, which targets about 1% of CPU. Until it runs madvise, RSS stays near the spike."
        },
        {
          "kind": "interview",
          "question": "go func() to running on a core",
          "answer": "The created G lands on runnext, the local queue, or the global queue. An idle or stealing P picks it up and its M executes it; mentioning runnext shows depth. See the GMP model and run queue anatomy."
        },
        {
          "kind": "interview",
          "question": "What happens when a goroutine does a blocking read?",
          "answer": "It depends on file versus socket. A file read or other blocking syscall keeps the P optimistically and sysmon hands it off only if the syscall proves slow, while a socket read parks the G on its pollDesc and frees the M immediately. See blocking syscalls vs network I/O."
        },
        {
          "kind": "interview",
          "question": "Why doesn't a tight for {} loop hang the program in modern Go?",
          "answer": "sysmon notices a G running over 10ms and sends SIGURG, and the handler preempts the G at an async safe point. See preemption."
        },
        {
          "kind": "interview",
          "question": "Our pod is CPU-throttled despite low average CPU.",
          "answer": "GOMAXPROCS limits parallelism, while the cgroup limit is a throughput quota per 100ms period, so bursts can exhaust the quota even when average CPU is low. See GOMAXPROCS."
        },
        {
          "kind": "interview",
          "question": "RSS stays high after a spike.",
          "answer": "The scavenger returns free pages to the OS over time via madvise, so RSS falls gradually after the heap shrinks. See idle memory and scavenging."
        },
        {
          "kind": "interview",
          "question": "Why are goroutines cheap?",
          "answer": "They start with 2KB stacks, dead Gs are reused instead of reallocated, and a context switch happens in user space with no kernel involvement. See goroutine internal structure."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "slices",
      "title": "Go Slices",
      "filename": "slices.md",
      "path": "notes/go/slices.md",
      "date": "2026-08-23",
      "concepts": [
        "Memory"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "What is inside a slice header, and what is copied when a slice is passed to a function?",
          "answer": "A pointer to the backing array, a length and a capacity (24 bytes on 64-bit). Passing a slice copies only this header, so caller and callee share the array."
        },
        {
          "kind": "recall",
          "question": "Why can append silently overwrite data that belongs to another slice?",
          "answer": "append allocates a new array only when the new length exceeds capacity. With spare capacity it writes into the existing backing array, overwriting elements that another slice header still references. Cap the capacity with s[a:b:b] or use slices.Clone for isolation."
        },
        {
          "kind": "recall",
          "question": "How much capacity does append add, and when should I preallocate?",
          "answer": "Small slices double their capacity, and since Go 1.18 growth eases toward about 1.25x past roughly 256 elements, then rounds up to an allocator size class. Preallocate with make([]T, 0, n) when the approximate final size is known to avoid repeated reallocation and copying."
        },
        {
          "kind": "recall",
          "question": "Why does a tiny slice keep a huge array alive, and why does a pooled buffer leak?",
          "answer": "The GC frees whole arrays, so a small slice header pins its entire backing array; fix it with slices.Clone or copy. Truncating with s[:0] leaves live pointers in the tail, so call clear(s) before s = s[:0] when reusing a pooled buffer."
        },
        {
          "kind": "recall",
          "question": "Why does my API return null instead of []?",
          "answer": "A nil slice marshals to null in JSON and a non-nil empty slice marshals to []. Initialize with make([]T, 0) instead of var s []T where that distinction matters at a serialization boundary."
        },
        {
          "kind": "recall",
          "question": "What do copy() and string to []byte conversions cost?",
          "answer": "copy is O(n) in bytes: memmove for pointer-free types, and typedslicecopy with write barriers for types containing pointers. []byte(s) and string(b) generally allocate and copy, except in cases the compiler optimizes, such as map lookups, comparisons, range and switch."
        },
        {
          "kind": "interview",
          "question": "How would you avoid repeated reallocations in a hot path?",
          "answer": "Preallocate with make([]T, 0, n) when the size is known, or call slices.Grow before a burst of appends, so the backing array is allocated once. See growth factor."
        },
        {
          "kind": "interview",
          "question": "How is copy() implemented, and what does it cost?",
          "answer": "It is a builtin that the compiler lowers to runtime.memmove for pointer-free element types. For types containing pointers it becomes runtime.typedslicecopy, which adds GC write barriers and costs more during a mark phase. See what copy() costs."
        },
        {
          "kind": "interview",
          "question": "What's the cost of string to []byte conversions?",
          "answer": "In general both directions allocate and copy in O(n), because strings are immutable. The compiler avoids the allocation for map lookups, comparisons, range loops and switches over string(b). See [converting between string and []byte](#converting-between-string-and-byte)."
        },
        {
          "kind": "interview",
          "question": "Why does my API sometimes return null instead of []?",
          "answer": "The handler returns a nil slice, which marshals to null, while an empty non-nil slice marshals to []. Initialize with make([]T, 0) where the distinction matters. See nil vs empty slice."
        },
        {
          "kind": "interview",
          "question": "We pool buffers with sync.Pool and memory still grows.",
          "answer": "Truncating with s[:0] does not clear slots beyond len, so pointer-containing elements stay reachable and uncollectable. Call clear(s) before reslicing to zero length. See capacity retention."
        },
        {
          "kind": "interview",
          "question": "Show me a slice bug that passes tests.",
          "answer": "The aliasing append: reslicing and appending writes into the shared backing array when spare capacity exists, so behavior depends on the caller's capacity. Fix it with a three-index slice or slices.Clone. See the classic append gotcha."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "timers-tickers",
      "title": "Go Timers and Tickers",
      "filename": "timers-tickers.md",
      "path": "notes/go/timers-tickers.md",
      "date": "2026-08-23",
      "concepts": [
        "Runtime"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "Which tool fits: time.After, NewTimer, AfterFunc, NewTicker, or a context deadline?",
          "answer": "time.After for one simple delay in a select, NewTimer for a cancelable or reusable one-shot, AfterFunc to run a callback later, and NewTicker for a repeated cadence. Use context.WithTimeout or WithDeadline for a request-scoped deadline."
        },
        {
          "kind": "recall",
          "question": "Do I still need to drain a timer channel before Reset?",
          "answer": "No, for modules declaring Go 1.23 or later. Timer channels are unbuffered, so after Stop or Reset returns a receive cannot observe a stale value; the drain recipe applies only to older semantics."
        },
        {
          "kind": "recall",
          "question": "Is time.After still a garbage-collection leak?",
          "answer": "No. Since Go 1.23 the garbage collector can recover unreferenced, unstopped timers and tickers. Still use an owned NewTimer when you need to cancel, reset or make lifetime obvious."
        },
        {
          "kind": "recall",
          "question": "Does Stop close the channel?",
          "answer": "No. Timer.Stop only prevents a pending timer from firing, so waiting solely on Timer.C after stopping can block forever."
        },
        {
          "kind": "recall",
          "question": "What does a ticker do when the receiver is slow?",
          "answer": "It drops ticks rather than queueing every missed interval."
        },
        {
          "kind": "interview",
          "question": "Must I drain a timer channel before Reset?",
          "answer": "Not under Go 1.23+ synchronous timer-channel semantics, where Reset guarantees later receives belong to the new configuration. Before Go 1.23 the channel was buffered and a drain was often needed. See Go 1.23+ timer channel semantics."
        },
        {
          "kind": "interview",
          "question": "Does Stop close the channel?",
          "answer": "No. Stop only prevents the timer from firing, and Timer.C stays open, so a receive can block forever. See Stop cancels."
        },
        {
          "kind": "interview",
          "question": "Does a ticker preserve every tick?",
          "answer": "No. A ticker adjusts for slow receivers by dropping ticks and does not queue each missed interval. See tickers."
        },
        {
          "kind": "interview",
          "question": "Is time.After still a GC leak?",
          "answer": "Not in Go 1.23+, because the GC can now recover unreferenced, unstopped timers. Choose NewTimer when you need ownership and control, such as cancel or reset. See garbage collection."
        }
      ]
    },
    {
      "topicSlug": "go",
      "slug": "waitgroup",
      "title": "Go sync.WaitGroup",
      "filename": "waitgroup.md",
      "path": "notes/go/waitgroup.md",
      "date": "2026-08-23",
      "concepts": [
        "Concurrency"
      ],
      "cards": [
        {
          "kind": "recall",
          "question": "How does one atomic word hold both the counter and the waiters?",
          "answer": "state is an atomic.Uint64 whose high 32 bits are the task counter and low 32 bits are the waiter count. Add, Done and Wait each use a single atomic CAS or add, so no separate lock is needed to keep the two consistent."
        },
        {
          "kind": "recall",
          "question": "Why must Add happen before Wait, and what goes wrong if it does not?",
          "answer": "Add with a positive delta that starts at counter zero must happen before the matching Wait. Otherwise Wait can see zero and return before the late Add runs, so the caller thinks work is done when it is not; across reused rounds the runtime may panic with sync: WaitGroup misuse: Add called concurrently with Wait."
        },
        {
          "kind": "recall",
          "question": "Why is copying a WaitGroup a bug?",
          "answer": "A copy snapshots the state word, so Done on the copy has no effect on the original that the rest of the program waits on. Wait on the original can hang forever; go vet flags this through the noCopy marker. Pass *sync.WaitGroup instead."
        },
        {
          "kind": "recall",
          "question": "Is it safe to reuse a WaitGroup for a second round?",
          "answer": "Yes, but only after the first round has fully completed. Do not Add for round 2 while any round 1 goroutine might still call Done or any Wait might still observe the transitional state."
        },
        {
          "kind": "recall",
          "question": "What does WaitGroup.Go do, and when should you use it?",
          "answer": "wg.Go(f) starts f in a new goroutine and does the Add and Done accounting automatically. Prefer it for task ownership, and keep explicit Add/Done where the goroutine is launched elsewhere; f must not panic."
        },
        {
          "kind": "recall",
          "question": "What does Wait guarantee under the memory model?",
          "answer": "A call to Done is synchronized before the return of a Wait that it unblocks. So writes made by completed workers are visible after Wait returns."
        },
        {
          "kind": "interview",
          "question": "Why panic on a negative counter?",
          "answer": "It signals more completions than registered tasks, a lifecycle bug. Hiding it would turn that bug into silent corruption. See mechanics."
        },
        {
          "kind": "interview",
          "question": "Add/Done or Go?",
          "answer": "Prefer Go for task ownership, since it does the accounting for you. Keep explicit Add/Done for callbacks or lifecycles where the goroutine is launched elsewhere. See WaitGroup.Go."
        },
        {
          "kind": "interview",
          "question": "Why can Wait return early?",
          "answer": "Add ran after Wait had already seen a zero counter and returned. All Add calls for a round must complete before that round's Wait. See Add and Wait ordering."
        },
        {
          "kind": "interview",
          "question": "Why does passing a WaitGroup by value hang?",
          "answer": "The callee decrements its own copy, so the original counter never reaches zero and Wait on it blocks forever. Pass a *sync.WaitGroup. See copying a WaitGroup after first use."
        }
      ]
    }
  ],
  "problems": [
    {
      "id": 1,
      "title": "Two Sum",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Dart",
        "Elixir",
        "Go",
        "Rust",
        "Swift",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Dart",
          "file": "main.dart"
        },
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Swift",
          "file": "main.swift"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0001. Two Sum"
    },
    {
      "id": 2,
      "title": "Add Two Numbers",
      "difficulty": "medium",
      "tags": [
        "Recursion",
        "Linked List",
        "Math"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0002. Add Two Numbers"
    },
    {
      "id": 3,
      "title": "Longest Substring Without Repeating Characters",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "String",
        "Sliding Window"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0003. Longest Substring Without Repeating Characters"
    },
    {
      "id": 5,
      "title": "Longest Palindromic Substring",
      "difficulty": "medium",
      "tags": [
        "Two Pointers",
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0005. Longest Palindromic Substring"
    },
    {
      "id": 7,
      "title": "Reverse Integer",
      "difficulty": "medium",
      "tags": [
        "Math"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0007. Reverse Integer"
    },
    {
      "id": 9,
      "title": "Palindrome Number",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0009. Palindrome Number"
    },
    {
      "id": 11,
      "title": "Container With Most Water",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Two Pointers"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0011. Container With Most Water"
    },
    {
      "id": 12,
      "title": "Integer to Roman",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "Math",
        "String"
      ],
      "languages": [
        "Java"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0012. Integer to Roman"
    },
    {
      "id": 13,
      "title": "Roman to Integer",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "Math",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0013. Roman to Integer"
    },
    {
      "id": 14,
      "title": "Longest Common Prefix",
      "difficulty": "easy",
      "tags": [
        "Trie",
        "Array",
        "String"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0014. Longest Common Prefix"
    },
    {
      "id": 15,
      "title": "3Sum",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Sorting"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0015. 3Sum"
    },
    {
      "id": 17,
      "title": "Letter Combinations of a Phone Number",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "String",
        "Backtracking"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0017. Letter Combinations of a Phone Number"
    },
    {
      "id": 19,
      "title": "Remove Nth Node From End of List",
      "difficulty": "medium",
      "tags": [
        "Linked List",
        "Two Pointers"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0019. Remove Nth Node From End of List"
    },
    {
      "id": 20,
      "title": "Valid Parentheses",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "String"
      ],
      "languages": [
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0020. Valid Parentheses"
    },
    {
      "id": 21,
      "title": "Merge Two Sorted Lists",
      "difficulty": "easy",
      "tags": [
        "Recursion",
        "Linked List"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0021. Merge Two Sorted Lists"
    },
    {
      "id": 22,
      "title": "Generate Parentheses",
      "difficulty": "medium",
      "tags": [
        "String",
        "Dynamic Programming",
        "Backtracking"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0022. Generate Parentheses"
    },
    {
      "id": 24,
      "title": "Swap Nodes in Pairs",
      "difficulty": "medium",
      "tags": [
        "Recursion",
        "Linked List"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0024. Swap Nodes in Pairs"
    },
    {
      "id": 27,
      "title": "Remove Element",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Two Pointers"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0027. Remove Element"
    },
    {
      "id": 28,
      "title": "Find the Index of the First Occurrence in a String",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String",
        "String Matching"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0028. Find the Index of the First Occurrence in a String"
    },
    {
      "id": 30,
      "title": "Substring with Concatenation of All Words",
      "difficulty": "hard",
      "tags": [
        "Hash Table",
        "String",
        "Sliding Window"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/hard/0030. Substring with Concatenation of All Words"
    },
    {
      "id": 33,
      "title": "Search in Rotated Sorted Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0033. Search in Rotated Sorted Array"
    },
    {
      "id": 34,
      "title": "Find First and Last Position of Element in Sorted Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0034. Find First and Last Position of Element in Sorted Array"
    },
    {
      "id": 35,
      "title": "Search Insert Position",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0035. Search Insert Position"
    },
    {
      "id": 36,
      "title": "Valid Sudoku",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Matrix"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0036. Valid Sudoku"
    },
    {
      "id": 38,
      "title": "Count and Say",
      "difficulty": "medium",
      "tags": [
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0038. Count and Say"
    },
    {
      "id": 39,
      "title": "Combination Sum",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Backtracking"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0039. Combination Sum"
    },
    {
      "id": 40,
      "title": "Combination Sum II",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Backtracking"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0040. Combination Sum II"
    },
    {
      "id": 43,
      "title": "Multiply Strings",
      "difficulty": "medium",
      "tags": [
        "Math",
        "String",
        "Simulation"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0043. Multiply Strings"
    },
    {
      "id": 45,
      "title": "Jump Game II",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0045. Jump Game II"
    },
    {
      "id": 46,
      "title": "Permutations",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Backtracking"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0046. Permutations"
    },
    {
      "id": 47,
      "title": "Permutations II",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Backtracking",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0047. Permutations II"
    },
    {
      "id": 48,
      "title": "Rotate Image",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Math",
        "Matrix"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0048. Rotate Image"
    },
    {
      "id": 49,
      "title": "Group Anagrams",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "String",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0049. Group Anagrams"
    },
    {
      "id": 50,
      "title": "Pow(x, n)",
      "difficulty": "medium",
      "tags": [
        "Recursion",
        "Math"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0050. Pow(x, n)"
    },
    {
      "id": 53,
      "title": "Maximum Subarray",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Divide and Conquer",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0053. Maximum Subarray"
    },
    {
      "id": 54,
      "title": "Spiral Matrix",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Matrix",
        "Simulation"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0054. Spiral Matrix"
    },
    {
      "id": 55,
      "title": "Jump Game",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "C++",
        "Go",
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C++",
          "file": "main.cpp"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0055. Jump Game"
    },
    {
      "id": 56,
      "title": "Merge Intervals",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0056. Merge Intervals"
    },
    {
      "id": 58,
      "title": "Length of Last Word",
      "difficulty": "easy",
      "tags": [
        "String"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0058. Length of Last Word"
    },
    {
      "id": 59,
      "title": "Spiral Matrix II",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Matrix",
        "Simulation"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0059. Spiral Matrix II"
    },
    {
      "id": 62,
      "title": "Unique Paths",
      "difficulty": "medium",
      "tags": [
        "Math",
        "Dynamic Programming",
        "Combinatorics"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0062. Unique Paths"
    },
    {
      "id": 63,
      "title": "Unique Paths II",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/0063. Unique Paths II"
    },
    {
      "id": 64,
      "title": "Minimum Path Sum",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0064. Minimum Path Sum"
    },
    {
      "id": 66,
      "title": "Plus One",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Math"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0066. Plus One"
    },
    {
      "id": 67,
      "title": "Add Binary",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Math",
        "String",
        "Simulation"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0067. Add Binary"
    },
    {
      "id": 69,
      "title": "Sqrt(x)",
      "difficulty": "easy",
      "tags": [
        "Math",
        "Binary Search"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0069. Sqrt(x)"
    },
    {
      "id": 70,
      "title": "Climbing Stairs",
      "difficulty": "easy",
      "tags": [
        "Memoization",
        "Math",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0070. Climbing Stairs"
    },
    {
      "id": 71,
      "title": "Simplify Path",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "String"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0071. Simplify Path"
    },
    {
      "id": 72,
      "title": "Edit Distance",
      "difficulty": "medium",
      "tags": [
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0072. Edit Distance"
    },
    {
      "id": 74,
      "title": "Search a 2D Matrix",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0074. Search a 2D Matrix"
    },
    {
      "id": 75,
      "title": "Sort Colors",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0075. Sort Colors"
    },
    {
      "id": 77,
      "title": "Combinations",
      "difficulty": "medium",
      "tags": [
        "Backtracking"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0077. Combinations"
    },
    {
      "id": 78,
      "title": "Subsets",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Backtracking"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0078. Subsets"
    },
    {
      "id": 79,
      "title": "Word Search",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Array",
        "String",
        "Backtracking",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0079. Word Search"
    },
    {
      "id": 81,
      "title": "Search in Rotated Sorted Array II",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0081. Search in Rotated Sorted Array II"
    },
    {
      "id": 82,
      "title": "Remove Duplicates from Sorted List II",
      "difficulty": "medium",
      "tags": [
        "Linked List",
        "Two Pointers"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0082. Remove Duplicates from Sorted List II"
    },
    {
      "id": 83,
      "title": "Remove Duplicates from Sorted List",
      "difficulty": "easy",
      "tags": [
        "Linked List"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0083. Remove Duplicates from Sorted List"
    },
    {
      "id": 86,
      "title": "Partition List",
      "difficulty": "medium",
      "tags": [
        "Linked List",
        "Two Pointers"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0086. Partition List"
    },
    {
      "id": 88,
      "title": "Merge Sorted Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Two Pointers",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0088. Merge Sorted Array"
    },
    {
      "id": 89,
      "title": "Gray Code",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Math",
        "Backtracking"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0089. Gray Code"
    },
    {
      "id": 90,
      "title": "Subsets II",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Backtracking"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0090. Subsets II"
    },
    {
      "id": 91,
      "title": "Decode Ways",
      "difficulty": "medium",
      "tags": [
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0091. Decode Ways"
    },
    {
      "id": 92,
      "title": "Reverse Linked List II",
      "difficulty": "medium",
      "tags": [
        "Linked List"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0092. Reverse Linked List II"
    },
    {
      "id": 93,
      "title": "Restore IP Addresses",
      "difficulty": "medium",
      "tags": [
        "String",
        "Backtracking"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0093. Restore IP Addresses"
    },
    {
      "id": 94,
      "title": "Binary Tree Inorder Traversal",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0094. Binary Tree Inorder Traversal"
    },
    {
      "id": 95,
      "title": "Unique Binary Search Trees II",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Binary Search Tree",
        "Dynamic Programming",
        "Backtracking",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0095. Unique Binary Search Trees II"
    },
    {
      "id": 96,
      "title": "Unique Binary Search Trees",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Binary Search Tree",
        "Math",
        "Dynamic Programming",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0096. Unique Binary Search Trees"
    },
    {
      "id": 97,
      "title": "Interleaving String",
      "difficulty": "medium",
      "tags": [
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0097. Interleaving String"
    },
    {
      "id": 98,
      "title": "Validate Binary Search Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0098. Validate Binary Search Tree"
    },
    {
      "id": 99,
      "title": "Recover Binary Search Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0099. Recover Binary Search Tree"
    },
    {
      "id": 100,
      "title": "Same Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0100. Same Tree"
    },
    {
      "id": 101,
      "title": "Symmetric Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0101. Symmetric Tree"
    },
    {
      "id": 102,
      "title": "Binary Tree Level Order Traversal",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0102. Binary Tree Level Order Traversal"
    },
    {
      "id": 103,
      "title": "Binary Tree Zigzag Level Order Traversal",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0103. Binary Tree Zigzag Level Order Traversal"
    },
    {
      "id": 104,
      "title": "Maximum Depth of Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0104. Maximum Depth of Binary Tree"
    },
    {
      "id": 105,
      "title": "Construct Binary Tree from Preorder and Inorder Traversal",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Array",
        "Hash Table",
        "Divide and Conquer",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0105. Construct Binary Tree from Preorder and Inorder Traversal"
    },
    {
      "id": 107,
      "title": "Binary Tree Level Order Traversal II",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Java"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0107. Binary Tree Level Order Traversal II"
    },
    {
      "id": 108,
      "title": "Convert Sorted Array to Binary Search Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Binary Search Tree",
        "Array",
        "Divide and Conquer",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0108. Convert Sorted Array to Binary Search Tree"
    },
    {
      "id": 109,
      "title": "Convert Sorted List to Binary Search Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Binary Search Tree",
        "Linked List",
        "Divide and Conquer",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0109. Convert Sorted List to Binary Search Tree"
    },
    {
      "id": 110,
      "title": "Balanced Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "C++",
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C++",
          "file": "main.cpp"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0110. Balanced Binary Tree"
    },
    {
      "id": 111,
      "title": "Minimum Depth of Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0111. Minimum Depth of Binary Tree"
    },
    {
      "id": 112,
      "title": "Path Sum",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0112. Path Sum"
    },
    {
      "id": 113,
      "title": "Path Sum II",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Backtracking",
        "Binary Tree"
      ],
      "languages": [
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0113. Path Sum II"
    },
    {
      "id": 114,
      "title": "Flatten Binary Tree to Linked List",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Tree",
        "Depth-First Search",
        "Linked List",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Java"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0114. Flatten Binary Tree to Linked List"
    },
    {
      "id": 116,
      "title": "Populating Next Right Pointers in Each Node",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Linked List",
        "Binary Tree"
      ],
      "languages": [
        "Java"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0116. Populating Next Right Pointers in Each Node"
    },
    {
      "id": 118,
      "title": "Pascal's Triangle",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0118. Pascal's Triangle"
    },
    {
      "id": 119,
      "title": "Pascal's Triangle II",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0119. Pascal's Triangle II"
    },
    {
      "id": 120,
      "title": "Triangle",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0120. Triangle"
    },
    {
      "id": 121,
      "title": "Best Time to Buy and Sell Stock",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0121. Best Time to Buy and Sell Stock"
    },
    {
      "id": 124,
      "title": "Binary Tree Maximum Path Sum",
      "difficulty": "hard",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Dynamic Programming",
        "Binary Tree"
      ],
      "languages": [
        "C",
        "Go"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/0124. Binary Tree Maximum Path Sum"
    },
    {
      "id": 125,
      "title": "Valid Palindrome",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Python"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/0125. Valid Palindrome"
    },
    {
      "id": 129,
      "title": "Sum Root to Leaf Numbers",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0129. Sum Root to Leaf Numbers"
    },
    {
      "id": 133,
      "title": "Clone Graph",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Graph",
        "Hash Table"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0133. Clone Graph"
    },
    {
      "id": 136,
      "title": "Single Number",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Array"
      ],
      "languages": [
        "Java",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0136. Single Number"
    },
    {
      "id": 139,
      "title": "Word Break",
      "difficulty": "medium",
      "tags": [
        "Trie",
        "Memoization",
        "Array",
        "Hash Table",
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0139. Word Break"
    },
    {
      "id": 141,
      "title": "Linked List Cycle",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "Linked List",
        "Two Pointers"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0141. Linked List Cycle"
    },
    {
      "id": 144,
      "title": "Binary Tree Preorder Traversal",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0144. Binary Tree Preorder Traversal"
    },
    {
      "id": 145,
      "title": "Binary Tree Postorder Traversal",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0145. Binary Tree Postorder Traversal"
    },
    {
      "id": 150,
      "title": "Evaluate Reverse Polish Notation",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Array",
        "Math"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0150. Evaluate Reverse Polish Notation"
    },
    {
      "id": 152,
      "title": "Maximum Product Subarray",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0152. Maximum Product Subarray"
    },
    {
      "id": 153,
      "title": "Find Minimum in Rotated Sorted Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0153. Find Minimum in Rotated Sorted Array"
    },
    {
      "id": 160,
      "title": "Intersection of Two Linked Lists",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "Linked List",
        "Two Pointers"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0160. Intersection of Two Linked Lists"
    },
    {
      "id": 162,
      "title": "Find Peak Element",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Java"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0162. Find Peak Element"
    },
    {
      "id": 167,
      "title": "Two Sum II - Input Array Is Sorted",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Binary Search"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0167. Two Sum II - Input Array Is Sorted"
    },
    {
      "id": 168,
      "title": "Excel Sheet Column Title",
      "difficulty": "easy",
      "tags": [
        "Math",
        "String"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/0168. Excel Sheet Column Title"
    },
    {
      "id": 169,
      "title": "Majority Element",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Divide and Conquer",
        "Counting",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0169. Majority Element"
    },
    {
      "id": 173,
      "title": "Binary Search Tree Iterator",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Tree",
        "Design",
        "Binary Search Tree",
        "Binary Tree",
        "Iterator"
      ],
      "languages": [
        "C++",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C++",
          "file": "main.cpp"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0173. Binary Search Tree Iterator"
    },
    {
      "id": 175,
      "title": "Combine Two Tables",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0175. Combine Two Tables"
    },
    {
      "id": 176,
      "title": "Second Highest Salary",
      "difficulty": "medium",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/medium/0176. Second Highest Salary"
    },
    {
      "id": 177,
      "title": "Nth Highest Salary",
      "difficulty": "medium",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/medium/0177. Nth Highest Salary"
    },
    {
      "id": 181,
      "title": "Employees Earning More Than Their Managers",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0181. Employees Earning More Than Their Managers"
    },
    {
      "id": 182,
      "title": "Duplicate Emails",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0182. Duplicate Emails"
    },
    {
      "id": 183,
      "title": "Customers Who Never Order",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/0183. Customers Who Never Order"
    },
    {
      "id": 184,
      "title": "Department Highest Salary",
      "difficulty": "medium",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/0184. Department Highest Salary"
    },
    {
      "id": 185,
      "title": "Department Top Three Salaries",
      "difficulty": "hard",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/hard/0185. Department Top Three Salaries"
    },
    {
      "id": 187,
      "title": "Repeated DNA Sequences",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Hash Table",
        "String",
        "Sliding Window",
        "Hash Function",
        "Rolling Hash"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0187. Repeated DNA Sequences"
    },
    {
      "id": 189,
      "title": "Rotate Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Math",
        "Two Pointers"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0189. Rotate Array"
    },
    {
      "id": 190,
      "title": "Reverse Bits",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Divide and Conquer"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0190. Reverse Bits"
    },
    {
      "id": 191,
      "title": "Number of 1 Bits",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Divide and Conquer"
      ],
      "languages": [
        "Java",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0191. Number of 1 Bits"
    },
    {
      "id": 193,
      "title": "Valid Phone Numbers",
      "difficulty": "easy",
      "tags": [
        "Shell"
      ],
      "languages": [
        "Shell"
      ],
      "solutions": [
        {
          "language": "Shell",
          "file": "main.sh"
        }
      ],
      "path": "leetcode/easy/0193. Valid Phone Numbers"
    },
    {
      "id": 195,
      "title": "Tenth Line",
      "difficulty": "easy",
      "tags": [
        "Shell"
      ],
      "languages": [
        "Shell"
      ],
      "solutions": [
        {
          "language": "Shell",
          "file": "main.sh"
        }
      ],
      "path": "leetcode/easy/0195. Tenth Line"
    },
    {
      "id": 196,
      "title": "Delete Duplicate Emails",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0196. Delete Duplicate Emails"
    },
    {
      "id": 197,
      "title": "Rising Temperature",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0197. Rising Temperature"
    },
    {
      "id": 198,
      "title": "House Robber",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "C++",
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C++",
          "file": "main.cpp"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0198. House Robber"
    },
    {
      "id": 199,
      "title": "Binary Tree Right Side View",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Java"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0199. Binary Tree Right Side View"
    },
    {
      "id": 200,
      "title": "Number of Islands",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0200. Number of Islands"
    },
    {
      "id": 202,
      "title": "Happy Number",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "Math",
        "Two Pointers"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0202. Happy Number"
    },
    {
      "id": 203,
      "title": "Remove Linked List Elements",
      "difficulty": "easy",
      "tags": [
        "Recursion",
        "Linked List"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0203. Remove Linked List Elements"
    },
    {
      "id": 205,
      "title": "Isomorphic Strings",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0205. Isomorphic Strings"
    },
    {
      "id": 206,
      "title": "Reverse Linked List",
      "difficulty": "easy",
      "tags": [
        "Recursion",
        "Linked List"
      ],
      "languages": [
        "Java",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0206. Reverse Linked List"
    },
    {
      "id": 208,
      "title": "Implement Trie (Prefix Tree)",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Trie",
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/0208. Implement Trie (Prefix Tree)"
    },
    {
      "id": 210,
      "title": "Course Schedule II",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Graph",
        "Topological Sort"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0210. Course Schedule II"
    },
    {
      "id": 211,
      "title": "Design Add and Search Words Data Structure",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Design",
        "Trie",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0211. Design Add and Search Words Data Structure"
    },
    {
      "id": 213,
      "title": "House Robber II",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0213. House Robber II"
    },
    {
      "id": 215,
      "title": "Kth Largest Element in an Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Divide and Conquer",
        "Quickselect",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go",
        "Java",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0215. Kth Largest Element in an Array"
    },
    {
      "id": 217,
      "title": "Contains Duplicate",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "Swift",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Swift",
          "file": "main.swift"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0217. Contains Duplicate"
    },
    {
      "id": 219,
      "title": "Contains Duplicate II",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Sliding Window"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0219. Contains Duplicate II"
    },
    {
      "id": 221,
      "title": "Maximal Square",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming",
        "Matrix"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0221. Maximal Square"
    },
    {
      "id": 222,
      "title": "Count Complete Tree Nodes",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Tree",
        "Binary Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0222. Count Complete Tree Nodes"
    },
    {
      "id": 225,
      "title": "Implement Stack using Queues",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Design",
        "Queue"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0225. Implement Stack using Queues"
    },
    {
      "id": 226,
      "title": "Invert Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0226. Invert Binary Tree"
    },
    {
      "id": 228,
      "title": "Summary Ranges",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/0228. Summary Ranges"
    },
    {
      "id": 230,
      "title": "Kth Smallest Element in a BST",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "C++"
      ],
      "solutions": [
        {
          "language": "C++",
          "file": "main.cpp"
        }
      ],
      "path": "leetcode/medium/0230. Kth Smallest Element in a BST"
    },
    {
      "id": 231,
      "title": "Power of Two",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Recursion",
        "Math"
      ],
      "languages": [
        "Java",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0231. Power of Two"
    },
    {
      "id": 232,
      "title": "Implement Queue using Stacks",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Design",
        "Queue"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0232. Implement Queue using Stacks"
    },
    {
      "id": 234,
      "title": "Palindrome Linked List",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Recursion",
        "Linked List",
        "Two Pointers"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0234. Palindrome Linked List"
    },
    {
      "id": 235,
      "title": "Lowest Common Ancestor of a Binary Search Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0235. Lowest Common Ancestor of a Binary Search Tree"
    },
    {
      "id": 236,
      "title": "Lowest Common Ancestor of a Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0236. Lowest Common Ancestor of a Binary Tree"
    },
    {
      "id": 238,
      "title": "Product of Array Except Self",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Prefix Sum"
      ],
      "languages": [
        "Java"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0238. Product of Array Except Self"
    },
    {
      "id": 239,
      "title": "Sliding Window Maximum",
      "difficulty": "hard",
      "tags": [
        "Queue",
        "Array",
        "Sliding Window",
        "Monotonic Queue",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/0239. Sliding Window Maximum"
    },
    {
      "id": 240,
      "title": "Search a 2D Matrix II",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search",
        "Divide and Conquer",
        "Matrix"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0240. Search a 2D Matrix II"
    },
    {
      "id": 242,
      "title": "Valid Anagram",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0242. Valid Anagram"
    },
    {
      "id": 257,
      "title": "Binary Tree Paths",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "String",
        "Backtracking",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0257. Binary Tree Paths"
    },
    {
      "id": 258,
      "title": "Add Digits",
      "difficulty": "easy",
      "tags": [
        "Math",
        "Number Theory",
        "Simulation"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0258. Add Digits"
    },
    {
      "id": 263,
      "title": "Ugly Number",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0263. Ugly Number"
    },
    {
      "id": 264,
      "title": "Ugly Number II",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "Math",
        "Dynamic Programming",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "C",
        "Elixir",
        "Go",
        "JavaScript",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "JavaScript",
          "file": "main.js"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0264. Ugly Number II"
    },
    {
      "id": 268,
      "title": "Missing Number",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Hash Table",
        "Math",
        "Binary Search",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0268. Missing Number"
    },
    {
      "id": 278,
      "title": "First Bad Version",
      "difficulty": "easy",
      "tags": [
        "Binary Search",
        "Interactive"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0278. First Bad Version"
    },
    {
      "id": 279,
      "title": "Perfect Squares",
      "difficulty": "medium",
      "tags": [
        "Breadth-First Search",
        "Math",
        "Dynamic Programming"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0279. Perfect Squares"
    },
    {
      "id": 283,
      "title": "Move Zeroes",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Two Pointers"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0283. Move Zeroes"
    },
    {
      "id": 290,
      "title": "Word Pattern",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0290. Word Pattern"
    },
    {
      "id": 304,
      "title": "Range Sum Query 2D - Immutable",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Array",
        "Matrix",
        "Prefix Sum"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0304. Range Sum Query 2D - Immutable"
    },
    {
      "id": 310,
      "title": "Minimum Height Trees",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Graph",
        "Topological Sort"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0310. Minimum Height Trees"
    },
    {
      "id": 316,
      "title": "Remove Duplicate Letters",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Greedy",
        "String",
        "Monotonic Stack"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0316. Remove Duplicate Letters"
    },
    {
      "id": 326,
      "title": "Power of Three",
      "difficulty": "easy",
      "tags": [
        "Recursion",
        "Math"
      ],
      "languages": [
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0326. Power of Three"
    },
    {
      "id": 328,
      "title": "Odd Even Linked List",
      "difficulty": "medium",
      "tags": [
        "Linked List"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0328. Odd Even Linked List"
    },
    {
      "id": 330,
      "title": "Patching Array",
      "difficulty": "hard",
      "tags": [
        "Greedy",
        "Array"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/hard/0330. Patching Array"
    },
    {
      "id": 332,
      "title": "Reconstruct Itinerary",
      "difficulty": "hard",
      "tags": [
        "Depth-First Search",
        "Graph",
        "Array",
        "String",
        "Sorting",
        "Eulerian Circuit",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/hard/0332. Reconstruct Itinerary"
    },
    {
      "id": 338,
      "title": "Counting Bits",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0338. Counting Bits"
    },
    {
      "id": 341,
      "title": "Flatten Nested List Iterator",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Tree",
        "Depth-First Search",
        "Design",
        "Queue",
        "Iterator"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0341. Flatten Nested List Iterator"
    },
    {
      "id": 342,
      "title": "Power of Four",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Recursion",
        "Math"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0342. Power of Four"
    },
    {
      "id": 344,
      "title": "Reverse String",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String"
      ],
      "languages": [
        "C",
        "Go",
        "Java",
        "Python",
        "Rust",
        "Scala",
        "TypeScript",
        "Zig"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Scala",
          "file": "main.scala"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        },
        {
          "language": "Zig",
          "file": "main.zig"
        }
      ],
      "path": "leetcode/easy/0344. Reverse String"
    },
    {
      "id": 345,
      "title": "Reverse Vowels of a String",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0345. Reverse Vowels of a String"
    },
    {
      "id": 347,
      "title": "Top K Frequent Elements",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Divide and Conquer",
        "Bucket Sort",
        "Counting",
        "Quickselect",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Java"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0347. Top K Frequent Elements"
    },
    {
      "id": 349,
      "title": "Intersection of Two Arrays",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Two Pointers",
        "Binary Search",
        "Sorting"
      ],
      "languages": [
        "C",
        "Elixir",
        "Go",
        "Java",
        "Python",
        "Rust",
        "Swift",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Swift",
          "file": "main.swift"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0349. Intersection of Two Arrays"
    },
    {
      "id": 350,
      "title": "Intersection of Two Arrays II",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Two Pointers",
        "Binary Search",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0350. Intersection of Two Arrays II"
    },
    {
      "id": 367,
      "title": "Valid Perfect Square",
      "difficulty": "easy",
      "tags": [
        "Math",
        "Binary Search"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0367. Valid Perfect Square"
    },
    {
      "id": 374,
      "title": "Guess Number Higher or Lower",
      "difficulty": "easy",
      "tags": [
        "Binary Search",
        "Interactive"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0374. Guess Number Higher or Lower"
    },
    {
      "id": 380,
      "title": "Insert Delete GetRandom O(1)",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Array",
        "Hash Table",
        "Math",
        "Randomized"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0380. Insert Delete GetRandom O(1)"
    },
    {
      "id": 383,
      "title": "Ransom Note",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0383. Ransom Note"
    },
    {
      "id": 386,
      "title": "Lexicographical Numbers",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Trie"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0386. Lexicographical Numbers"
    },
    {
      "id": 387,
      "title": "First Unique Character in a String",
      "difficulty": "easy",
      "tags": [
        "Queue",
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0387. First Unique Character in a String"
    },
    {
      "id": 389,
      "title": "Find the Difference",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Hash Table",
        "String",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0389. Find the Difference"
    },
    {
      "id": 392,
      "title": "Is Subsequence",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0392. Is Subsequence"
    },
    {
      "id": 401,
      "title": "Binary Watch",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Backtracking"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0401. Binary Watch"
    },
    {
      "id": 404,
      "title": "Sum of Left Leaves",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0404. Sum of Left Leaves"
    },
    {
      "id": 409,
      "title": "Longest Palindrome",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Hash Table",
        "String"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0409. Longest Palindrome"
    },
    {
      "id": 413,
      "title": "Arithmetic Slices",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming",
        "Sliding Window"
      ],
      "languages": [
        "Go",
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0413. Arithmetic Slices"
    },
    {
      "id": 414,
      "title": "Third Maximum Number",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0414. Third Maximum Number"
    },
    {
      "id": 415,
      "title": "Add Strings",
      "difficulty": "easy",
      "tags": [
        "Math",
        "String",
        "Simulation"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0415. Add Strings"
    },
    {
      "id": 417,
      "title": "Pacific Atlantic Water Flow",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0417. Pacific Atlantic Water Flow"
    },
    {
      "id": 419,
      "title": "Battleships in a Board",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0419. Battleships in a Board"
    },
    {
      "id": 421,
      "title": "Maximum XOR of Two Numbers in an Array",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Trie",
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0421. Maximum XOR of Two Numbers in an Array"
    },
    {
      "id": 424,
      "title": "Longest Repeating Character Replacement",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "String",
        "Sliding Window"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0424. Longest Repeating Character Replacement"
    },
    {
      "id": 429,
      "title": "N-ary Tree Level Order Traversal",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Breadth-First Search"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0429. N-ary Tree Level Order Traversal"
    },
    {
      "id": 432,
      "title": "All O`one Data Structure",
      "difficulty": "hard",
      "tags": [
        "Design",
        "Hash Table",
        "Linked List",
        "Doubly-Linked List"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/0432. All O`one Data Structure"
    },
    {
      "id": 435,
      "title": "Non-overlapping Intervals",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Dynamic Programming",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0435. Non-overlapping Intervals"
    },
    {
      "id": 438,
      "title": "Find All Anagrams in a String",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "String",
        "Sliding Window"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0438. Find All Anagrams in a String"
    },
    {
      "id": 441,
      "title": "Arranging Coins",
      "difficulty": "easy",
      "tags": [
        "Math",
        "Binary Search"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0441. Arranging Coins"
    },
    {
      "id": 442,
      "title": "Find All Duplicates in an Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0442. Find All Duplicates in an Array"
    },
    {
      "id": 445,
      "title": "Add Two Numbers II",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Linked List",
        "Math"
      ],
      "languages": [
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0445. Add Two Numbers II"
    },
    {
      "id": 448,
      "title": "Find All Numbers Disappeared in an Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0448. Find All Numbers Disappeared in an Array"
    },
    {
      "id": 450,
      "title": "Delete Node in a BST",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Java"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0450. Delete Node in a BST"
    },
    {
      "id": 451,
      "title": "Sort Characters By Frequency",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "String",
        "Bucket Sort",
        "Counting",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0451. Sort Characters By Frequency"
    },
    {
      "id": 452,
      "title": "Minimum Number of Arrows to Burst Balloons",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0452. Minimum Number of Arrows to Burst Balloons"
    },
    {
      "id": 455,
      "title": "Assign Cookies",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Array",
        "Two Pointers",
        "Sorting"
      ],
      "languages": [
        "Dart",
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Dart",
          "file": "main.dart"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0455. Assign Cookies"
    },
    {
      "id": 456,
      "title": "132 Pattern",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Array",
        "Binary Search",
        "Ordered Set",
        "Monotonic Stack"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0456. 132 Pattern"
    },
    {
      "id": 459,
      "title": "Repeated Substring Pattern",
      "difficulty": "easy",
      "tags": [
        "String",
        "String Matching"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0459. Repeated Substring Pattern"
    },
    {
      "id": 463,
      "title": "Island Perimeter",
      "difficulty": "easy",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Java",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0463. Island Perimeter"
    },
    {
      "id": 476,
      "title": "Number Complement",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/0476. Number Complement"
    },
    {
      "id": 485,
      "title": "Max Consecutive Ones",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0485. Max Consecutive Ones"
    },
    {
      "id": 492,
      "title": "Construct the Rectangle",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0492. Construct the Rectangle"
    },
    {
      "id": 494,
      "title": "Target Sum",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming",
        "Backtracking"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0494. Target Sum"
    },
    {
      "id": 496,
      "title": "Next Greater Element I",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Array",
        "Hash Table",
        "Monotonic Stack"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0496. Next Greater Element I"
    },
    {
      "id": 500,
      "title": "Keyboard Row",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0500. Keyboard Row"
    },
    {
      "id": 501,
      "title": "Find Mode in Binary Search Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "Swift",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Swift",
          "file": "main.swift"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0501. Find Mode in Binary Search Tree"
    },
    {
      "id": 503,
      "title": "Next Greater Element II",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Array",
        "Monotonic Stack"
      ],
      "languages": [
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0503. Next Greater Element II"
    },
    {
      "id": 504,
      "title": "Base 7",
      "difficulty": "easy",
      "tags": [
        "Math",
        "String"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/0504. Base 7"
    },
    {
      "id": 507,
      "title": "Perfect Number",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/0507. Perfect Number"
    },
    {
      "id": 509,
      "title": "Fibonacci Number",
      "difficulty": "easy",
      "tags": [
        "Recursion",
        "Memoization",
        "Math",
        "Dynamic Programming"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0509. Fibonacci Number"
    },
    {
      "id": 511,
      "title": "Game Play Analysis I",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0511. Game Play Analysis I"
    },
    {
      "id": 513,
      "title": "Find Bottom Left Tree Value",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0513. Find Bottom Left Tree Value"
    },
    {
      "id": 518,
      "title": "Coin Change II",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0518. Coin Change II"
    },
    {
      "id": 520,
      "title": "Detect Capital",
      "difficulty": "easy",
      "tags": [
        "String"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0520. Detect Capital"
    },
    {
      "id": 523,
      "title": "Continuous Subarray Sum",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Math",
        "Prefix Sum"
      ],
      "languages": [
        "Java"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/medium/0523. Continuous Subarray Sum"
    },
    {
      "id": 530,
      "title": "Minimum Absolute Difference in BST",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0530. Minimum Absolute Difference in BST"
    },
    {
      "id": 535,
      "title": "Encode and Decode TinyURL",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Hash Table",
        "String",
        "Hash Function"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/0535. Encode and Decode TinyURL"
    },
    {
      "id": 539,
      "title": "Minimum Time Difference",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Math",
        "String",
        "Sorting"
      ],
      "languages": [
        "Elixir",
        "Go"
      ],
      "solutions": [
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0539. Minimum Time Difference"
    },
    {
      "id": 541,
      "title": "Reverse String II",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0541. Reverse String II"
    },
    {
      "id": 542,
      "title": "01 Matrix",
      "difficulty": "medium",
      "tags": [
        "Breadth-First Search",
        "Array",
        "Dynamic Programming",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0542. 01 Matrix"
    },
    {
      "id": 543,
      "title": "Diameter of Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0543. Diameter of Binary Tree"
    },
    {
      "id": 547,
      "title": "Number of Provinces",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Graph"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0547. Number of Provinces"
    },
    {
      "id": 551,
      "title": "Student Attendance Record I",
      "difficulty": "easy",
      "tags": [
        "String"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0551. Student Attendance Record I"
    },
    {
      "id": 556,
      "title": "Next Greater Element III",
      "difficulty": "medium",
      "tags": [
        "Math",
        "Two Pointers",
        "String"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0556. Next Greater Element III"
    },
    {
      "id": 557,
      "title": "Reverse Words in a String III",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0557. Reverse Words in a String III"
    },
    {
      "id": 559,
      "title": "Maximum Depth of N-ary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0559. Maximum Depth of N-ary Tree"
    },
    {
      "id": 560,
      "title": "Subarray Sum Equals K",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Prefix Sum"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0560. Subarray Sum Equals K"
    },
    {
      "id": 561,
      "title": "Array Partition",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Array",
        "Counting Sort",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0561. Array Partition"
    },
    {
      "id": 563,
      "title": "Binary Tree Tilt",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "C",
        "Go"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0563. Binary Tree Tilt"
    },
    {
      "id": 566,
      "title": "Reshape the Matrix",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Matrix",
        "Simulation"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0566. Reshape the Matrix"
    },
    {
      "id": 567,
      "title": "Permutation in String",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "Two Pointers",
        "String",
        "Sliding Window"
      ],
      "languages": [
        "Go",
        "Java",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0567. Permutation in String"
    },
    {
      "id": 572,
      "title": "Subtree of Another Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree",
        "String Matching",
        "Hash Function"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0572. Subtree of Another Tree"
    },
    {
      "id": 575,
      "title": "Distribute Candies",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0575. Distribute Candies"
    },
    {
      "id": 576,
      "title": "Out of Boundary Paths",
      "difficulty": "medium",
      "tags": [
        "Dynamic Programming"
      ],
      "languages": [
        "Dart",
        "Go"
      ],
      "solutions": [
        {
          "language": "Dart",
          "file": "main.dart"
        },
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0576. Out of Boundary Paths"
    },
    {
      "id": 577,
      "title": "Employee Bonus",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0577. Employee Bonus"
    },
    {
      "id": 586,
      "title": "Customer Placing the Largest Number of Orders",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0586. Customer Placing the Largest Number of Orders"
    },
    {
      "id": 589,
      "title": "N-ary Tree Preorder Traversal",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Tree",
        "Depth-First Search"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0589. N-ary Tree Preorder Traversal"
    },
    {
      "id": 590,
      "title": "N-ary Tree Postorder Traversal",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Tree",
        "Depth-First Search"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0590. N-ary Tree Postorder Traversal"
    },
    {
      "id": 594,
      "title": "Longest Harmonious Subsequence",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Counting",
        "Sorting",
        "Sliding Window"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0594. Longest Harmonious Subsequence"
    },
    {
      "id": 595,
      "title": "Big Countries",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0595. Big Countries"
    },
    {
      "id": 596,
      "title": "Classes With at Least 5 Students",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0596. Classes With at Least 5 Students"
    },
    {
      "id": 599,
      "title": "Minimum Index Sum of Two Lists",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0599. Minimum Index Sum of Two Lists"
    },
    {
      "id": 605,
      "title": "Can Place Flowers",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Array"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0605. Can Place Flowers"
    },
    {
      "id": 606,
      "title": "Construct String from Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "String",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0606. Construct String from Binary Tree"
    },
    {
      "id": 607,
      "title": "Sales Person",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0607. Sales Person"
    },
    {
      "id": 608,
      "title": "Tree Node",
      "difficulty": "medium",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/medium/0608. Tree Node"
    },
    {
      "id": 610,
      "title": "Triangle Judgement",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0610. Triangle Judgement"
    },
    {
      "id": 617,
      "title": "Merge Two Binary Trees",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0617. Merge Two Binary Trees"
    },
    {
      "id": 619,
      "title": "Biggest Single Number",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0619. Biggest Single Number"
    },
    {
      "id": 620,
      "title": "Not Boring Movies",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0620. Not Boring Movies"
    },
    {
      "id": 621,
      "title": "Task Scheduler",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Hash Table",
        "Counting",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "C",
        "Go",
        "Rust",
        "Swift",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Swift",
          "file": "main.swift"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0621. Task Scheduler"
    },
    {
      "id": 622,
      "title": "Design Circular Queue",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Queue",
        "Array",
        "Linked List"
      ],
      "languages": [
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0622. Design Circular Queue"
    },
    {
      "id": 626,
      "title": "Exchange Seats",
      "difficulty": "medium",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/medium/0626. Exchange Seats"
    },
    {
      "id": 627,
      "title": "Swap Sex of Employees",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/0627. Swap Sex of Employees"
    },
    {
      "id": 628,
      "title": "Maximum Product of Three Numbers",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Math",
        "Sorting"
      ],
      "languages": [
        "C",
        "C++",
        "Go",
        "Python",
        "Rust",
        "Swift",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "C++",
          "file": "main.cpp"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Swift",
          "file": "main.swift"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0628. Maximum Product of Three Numbers"
    },
    {
      "id": 629,
      "title": "K Inverse Pairs Array",
      "difficulty": "hard",
      "tags": [
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/hard/0629. K Inverse Pairs Array"
    },
    {
      "id": 633,
      "title": "Sum of Square Numbers",
      "difficulty": "medium",
      "tags": [
        "Math",
        "Two Pointers",
        "Binary Search"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0633. Sum of Square Numbers"
    },
    {
      "id": 637,
      "title": "Average of Levels in Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0637. Average of Levels in Binary Tree"
    },
    {
      "id": 641,
      "title": "Design Circular Deque",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Queue",
        "Array",
        "Linked List"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0641. Design Circular Deque"
    },
    {
      "id": 643,
      "title": "Maximum Average Subarray I",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Sliding Window"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0643. Maximum Average Subarray I"
    },
    {
      "id": 652,
      "title": "Find Duplicate Subtrees",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Hash Table",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0652. Find Duplicate Subtrees"
    },
    {
      "id": 653,
      "title": "Two Sum IV - Input is a BST",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Search Tree",
        "Hash Table",
        "Two Pointers",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0653. Two Sum IV - Input is a BST"
    },
    {
      "id": 658,
      "title": "Find K Closest Elements",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Binary Search",
        "Sorting",
        "Sliding Window",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0658. Find K Closest Elements"
    },
    {
      "id": 664,
      "title": "Strange Printer",
      "difficulty": "hard",
      "tags": [
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/hard/0664. Strange Printer"
    },
    {
      "id": 669,
      "title": "Trim a Binary Search Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0669. Trim a Binary Search Tree"
    },
    {
      "id": 671,
      "title": "Second Minimum Node In a Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0671. Second Minimum Node In a Binary Tree"
    },
    {
      "id": 673,
      "title": "Number of Longest Increasing Subsequence",
      "difficulty": "medium",
      "tags": [
        "Binary Indexed Tree",
        "Segment Tree",
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0673. Number of Longest Increasing Subsequence"
    },
    {
      "id": 680,
      "title": "Valid Palindrome II",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0680. Valid Palindrome II"
    },
    {
      "id": 684,
      "title": "Redundant Connection",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Graph"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/0684. Redundant Connection"
    },
    {
      "id": 692,
      "title": "Top K Frequent Words",
      "difficulty": "medium",
      "tags": [
        "Trie",
        "Array",
        "Hash Table",
        "String",
        "Bucket Sort",
        "Counting",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0692. Top K Frequent Words"
    },
    {
      "id": 695,
      "title": "Max Area of Island",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0695. Max Area of Island"
    },
    {
      "id": 696,
      "title": "Count Binary Substrings",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0696. Count Binary Substrings"
    },
    {
      "id": 697,
      "title": "Degree of an Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0697. Degree of an Array"
    },
    {
      "id": 700,
      "title": "Search in a Binary Search Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0700. Search in a Binary Search Tree"
    },
    {
      "id": 701,
      "title": "Insert into a Binary Search Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0701. Insert into a Binary Search Tree"
    },
    {
      "id": 703,
      "title": "Kth Largest Element in a Stream",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Design",
        "Binary Search Tree",
        "Binary Tree",
        "Data Stream",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0703. Kth Largest Element in a Stream"
    },
    {
      "id": 704,
      "title": "Binary Search",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Elixir",
        "Go",
        "Java",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0704. Binary Search"
    },
    {
      "id": 705,
      "title": "Design HashSet",
      "difficulty": "easy",
      "tags": [
        "Design",
        "Array",
        "Hash Table",
        "Linked List",
        "Hash Function"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0705. Design HashSet"
    },
    {
      "id": 706,
      "title": "Design HashMap",
      "difficulty": "easy",
      "tags": [
        "Design",
        "Array",
        "Hash Table",
        "Linked List",
        "Hash Function"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0706. Design HashMap"
    },
    {
      "id": 709,
      "title": "To Lower Case",
      "difficulty": "easy",
      "tags": [
        "String"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0709. To Lower Case"
    },
    {
      "id": 712,
      "title": "Minimum ASCII Delete Sum for Two Strings",
      "difficulty": "medium",
      "tags": [
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0712. Minimum ASCII Delete Sum for Two Strings"
    },
    {
      "id": 717,
      "title": "1-bit and 2-bit Characters",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0717. 1-bit and 2-bit Characters"
    },
    {
      "id": 724,
      "title": "Find Pivot Index",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Prefix Sum"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0724. Find Pivot Index"
    },
    {
      "id": 726,
      "title": "Number of Atoms",
      "difficulty": "hard",
      "tags": [
        "Stack",
        "Hash Table",
        "String",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/0726. Number of Atoms"
    },
    {
      "id": 728,
      "title": "Self Dividing Numbers",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0728. Self Dividing Numbers"
    },
    {
      "id": 729,
      "title": "My Calendar I",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Segment Tree",
        "Array",
        "Binary Search",
        "Ordered Set"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0729. My Calendar I"
    },
    {
      "id": 733,
      "title": "Flood Fill",
      "difficulty": "easy",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0733. Flood Fill"
    },
    {
      "id": 739,
      "title": "Daily Temperatures",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Array",
        "Monotonic Stack"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0739. Daily Temperatures"
    },
    {
      "id": 744,
      "title": "Find Smallest Letter Greater Than Target",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0744. Find Smallest Letter Greater Than Target"
    },
    {
      "id": 746,
      "title": "Min Cost Climbing Stairs",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0746. Min Cost Climbing Stairs"
    },
    {
      "id": 747,
      "title": "Largest Number At Least Twice of Others",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0747. Largest Number At Least Twice of Others"
    },
    {
      "id": 763,
      "title": "Partition Labels",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Hash Table",
        "Two Pointers",
        "String"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0763. Partition Labels"
    },
    {
      "id": 767,
      "title": "Reorganize String",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Hash Table",
        "String",
        "Counting",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0767. Reorganize String"
    },
    {
      "id": 771,
      "title": "Jewels and Stones",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "C",
        "Go"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0771. Jewels and Stones"
    },
    {
      "id": 783,
      "title": "Minimum Distance Between BST Nodes",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0783. Minimum Distance Between BST Nodes"
    },
    {
      "id": 784,
      "title": "Letter Case Permutation",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "String",
        "Backtracking"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0784. Letter Case Permutation"
    },
    {
      "id": 785,
      "title": "Is Graph Bipartite",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Graph"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0785. Is Graph Bipartite"
    },
    {
      "id": 786,
      "title": "K-th Smallest Prime Fraction",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Binary Search",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0786. K-th Smallest Prime Fraction"
    },
    {
      "id": 796,
      "title": "Rotate String",
      "difficulty": "easy",
      "tags": [
        "String",
        "String Matching"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0796. Rotate String"
    },
    {
      "id": 797,
      "title": "All Paths From Source to Target",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Graph",
        "Backtracking"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0797. All Paths From Source to Target"
    },
    {
      "id": 804,
      "title": "Unique Morse Code Words",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0804. Unique Morse Code Words"
    },
    {
      "id": 811,
      "title": "Subdomain Visit Count",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0811. Subdomain Visit Count"
    },
    {
      "id": 812,
      "title": "Largest Triangle Area",
      "difficulty": "easy",
      "tags": [
        "Geometry",
        "Array",
        "Math"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0812. Largest Triangle Area"
    },
    {
      "id": 814,
      "title": "Binary Tree Pruning",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0814. Binary Tree Pruning"
    },
    {
      "id": 821,
      "title": "Shortest Distance to a Character",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0821. Shortest Distance to a Character"
    },
    {
      "id": 832,
      "title": "Flipping an Image",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Two Pointers",
        "Matrix",
        "Simulation"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0832. Flipping an Image"
    },
    {
      "id": 834,
      "title": "Sum of Distances in Tree",
      "difficulty": "hard",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Graph",
        "Dynamic Programming"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/0834. Sum of Distances in Tree"
    },
    {
      "id": 835,
      "title": "Image Overlap",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/0835. Image Overlap"
    },
    {
      "id": 838,
      "title": "Push Dominoes",
      "difficulty": "medium",
      "tags": [
        "Two Pointers",
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0838. Push Dominoes"
    },
    {
      "id": 841,
      "title": "Keys and Rooms",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Graph"
      ],
      "languages": [
        "Go",
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0841. Keys and Rooms"
    },
    {
      "id": 844,
      "title": "Backspace String Compare",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Two Pointers",
        "String",
        "Simulation"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0844. Backspace String Compare"
    },
    {
      "id": 852,
      "title": "Peak Index in a Mountain Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0852. Peak Index in a Mountain Array"
    },
    {
      "id": 856,
      "title": "Score of Parentheses",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0856. Score of Parentheses"
    },
    {
      "id": 859,
      "title": "Buddy Strings",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0859. Buddy Strings"
    },
    {
      "id": 861,
      "title": "Score After Flipping Matrix",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Bit Manipulation",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/0861. Score After Flipping Matrix"
    },
    {
      "id": 863,
      "title": "All Nodes Distance K in Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Hash Table",
        "Binary Tree"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0863. All Nodes Distance K in Binary Tree"
    },
    {
      "id": 865,
      "title": "Smallest Subtree with all the Deepest Nodes",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Hash Table",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0865. Smallest Subtree with all the Deepest Nodes"
    },
    {
      "id": 867,
      "title": "Transpose Matrix",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Matrix",
        "Simulation"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0867. Transpose Matrix"
    },
    {
      "id": 869,
      "title": "Reordered Power of 2",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "Math",
        "Counting",
        "Enumeration",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0869. Reordered Power of 2"
    },
    {
      "id": 872,
      "title": "Leaf-Similar Trees",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0872. Leaf-Similar Trees"
    },
    {
      "id": 875,
      "title": "Koko Eating Bananas",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0875. Koko Eating Bananas"
    },
    {
      "id": 876,
      "title": "Middle of the Linked List",
      "difficulty": "easy",
      "tags": [
        "Linked List",
        "Two Pointers"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0876. Middle of the Linked List"
    },
    {
      "id": 880,
      "title": "Decoded String at Index",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "String"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0880. Decoded String at Index"
    },
    {
      "id": 884,
      "title": "Uncommon Words from Two Sentences",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0884. Uncommon Words from Two Sentences"
    },
    {
      "id": 885,
      "title": "Spiral Matrix III",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Matrix",
        "Simulation"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0885. Spiral Matrix III"
    },
    {
      "id": 889,
      "title": "Construct Binary Tree from Preorder and Postorder Traversal",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Array",
        "Hash Table",
        "Divide and Conquer",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0889. Construct Binary Tree from Preorder and Postorder Traversal"
    },
    {
      "id": 890,
      "title": "Find and Replace Pattern",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0890. Find and Replace Pattern"
    },
    {
      "id": 894,
      "title": "All Possible Full Binary Trees",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Recursion",
        "Memoization",
        "Dynamic Programming",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0894. All Possible Full Binary Trees"
    },
    {
      "id": 896,
      "title": "Monotonic Array",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go",
        "Java",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0896. Monotonic Array"
    },
    {
      "id": 897,
      "title": "Increasing Order Search Tree",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0897. Increasing Order Search Tree"
    },
    {
      "id": 905,
      "title": "Sort Array By Parity",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Two Pointers",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0905. Sort Array By Parity"
    },
    {
      "id": 907,
      "title": "Sum of Subarray Minimums",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Array",
        "Dynamic Programming",
        "Monotonic Stack"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0907. Sum of Subarray Minimums"
    },
    {
      "id": 912,
      "title": "Sort an Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Divide and Conquer",
        "Bucket Sort",
        "Counting Sort",
        "Radix Sort",
        "Sorting",
        "Heap (Priority Queue)",
        "Merge Sort"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0912. Sort an Array"
    },
    {
      "id": 917,
      "title": "Reverse Only Letters",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/0917. Reverse Only Letters"
    },
    {
      "id": 920,
      "title": "Number of Music Playlists",
      "difficulty": "hard",
      "tags": [
        "Math",
        "Dynamic Programming",
        "Combinatorics"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/hard/0920. Number of Music Playlists"
    },
    {
      "id": 925,
      "title": "Long Pressed Name",
      "difficulty": "easy",
      "tags": [
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0925. Long Pressed Name"
    },
    {
      "id": 931,
      "title": "Minimum Falling Path Sum",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming",
        "Matrix"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0931. Minimum Falling Path Sum"
    },
    {
      "id": 938,
      "title": "Range Sum of BST",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/0938. Range Sum of BST"
    },
    {
      "id": 942,
      "title": "DI String Match",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Array",
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0942. DI String Match"
    },
    {
      "id": 948,
      "title": "Bag of Tokens",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Two Pointers",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0948. Bag of Tokens"
    },
    {
      "id": 951,
      "title": "Flip Equivalent Binary Trees",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0951. Flip Equivalent Binary Trees"
    },
    {
      "id": 953,
      "title": "Verifying an Alien Dictionary",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/0953. Verifying an Alien Dictionary"
    },
    {
      "id": 956,
      "title": "Tallest Billboard",
      "difficulty": "hard",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/hard/0956. Tallest Billboard"
    },
    {
      "id": 958,
      "title": "Check Completeness of a Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0958. Check Completeness of a Binary Tree"
    },
    {
      "id": 959,
      "title": "Regions Cut By Slashes",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Array",
        "Hash Table",
        "Matrix"
      ],
      "languages": [
        "Python"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/0959. Regions Cut By Slashes"
    },
    {
      "id": 961,
      "title": "N-Repeated Element in Size 2N Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0961. N-Repeated Element in Size 2N Array"
    },
    {
      "id": 962,
      "title": "Maximum Width Ramp",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Array",
        "Two Pointers",
        "Monotonic Stack"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0962. Maximum Width Ramp"
    },
    {
      "id": 965,
      "title": "Univalued Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0965. Univalued Binary Tree"
    },
    {
      "id": 967,
      "title": "Numbers With Same Consecutive Differences",
      "difficulty": "medium",
      "tags": [
        "Breadth-First Search",
        "Backtracking"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0967. Numbers With Same Consecutive Differences"
    },
    {
      "id": 973,
      "title": "K Closest Points to Origin",
      "difficulty": "medium",
      "tags": [
        "Geometry",
        "Array",
        "Math",
        "Divide and Conquer",
        "Quickselect",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0973. K Closest Points to Origin"
    },
    {
      "id": 974,
      "title": "Subarray Sums Divisible by K",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Prefix Sum"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0974. Subarray Sums Divisible by K"
    },
    {
      "id": 977,
      "title": "Squares of a Sorted Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Two Pointers",
        "Sorting"
      ],
      "languages": [
        "Java",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0977. Squares of a Sorted Array"
    },
    {
      "id": 979,
      "title": "Distribute Coins in Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "C",
        "Go"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/0979. Distribute Coins in Binary Tree"
    },
    {
      "id": 981,
      "title": "Time Based Key-Value Store",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Hash Table",
        "String",
        "Binary Search"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0981. Time Based Key-Value Store"
    },
    {
      "id": 983,
      "title": "Minimum Cost For Tickets",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/0983. Minimum Cost For Tickets"
    },
    {
      "id": 986,
      "title": "Interval List Intersections",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Sweep Line"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0986. Interval List Intersections"
    },
    {
      "id": 989,
      "title": "Add to Array-Form of Integer",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Math"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/0989. Add to Array-Form of Integer"
    },
    {
      "id": 990,
      "title": "Satisfiability of Equality Equations",
      "difficulty": "medium",
      "tags": [
        "Union Find",
        "Graph",
        "Array",
        "String"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0990. Satisfiability of Equality Equations"
    },
    {
      "id": 993,
      "title": "Cousins in Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/0993. Cousins in Binary Tree"
    },
    {
      "id": 994,
      "title": "Rotting Oranges",
      "difficulty": "medium",
      "tags": [
        "Breadth-First Search",
        "Array",
        "Matrix"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/0994. Rotting Oranges"
    },
    {
      "id": 1002,
      "title": "Find Common Characters",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1002. Find Common Characters"
    },
    {
      "id": 1009,
      "title": "Complement of Base 10 Integer",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1009. Complement of Base 10 Integer"
    },
    {
      "id": 1018,
      "title": "Binary Prefix Divisible By 5",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Array"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1018. Binary Prefix Divisible By 5"
    },
    {
      "id": 1020,
      "title": "Number of Enclaves",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Array",
        "Matrix"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1020. Number of Enclaves"
    },
    {
      "id": 1022,
      "title": "Sum of Root To Leaf Binary Numbers",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1022. Sum of Root To Leaf Binary Numbers"
    },
    {
      "id": 1026,
      "title": "Maximum Difference Between Node and Ancestor",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1026. Maximum Difference Between Node and Ancestor"
    },
    {
      "id": 1037,
      "title": "Valid Boomerang",
      "difficulty": "easy",
      "tags": [
        "Geometry",
        "Array",
        "Math"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/1037. Valid Boomerang"
    },
    {
      "id": 1038,
      "title": "Binary Search Tree to Greater Sum Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1038. Binary Search Tree to Greater Sum Tree"
    },
    {
      "id": 1039,
      "title": "Minimum Score Triangulation of Polygon",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1039. Minimum Score Triangulation of Polygon"
    },
    {
      "id": 1046,
      "title": "Last Stone Weight",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1046. Last Stone Weight"
    },
    {
      "id": 1048,
      "title": "Longest String Chain",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Two Pointers",
        "String",
        "Dynamic Programming",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1048. Longest String Chain"
    },
    {
      "id": 1050,
      "title": "Actors and Directors Who Cooperated At Least Three Times",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1050. Actors and Directors Who Cooperated At Least Three Times"
    },
    {
      "id": 1051,
      "title": "Height Checker",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Counting Sort",
        "Sorting"
      ],
      "languages": [
        "Elixir",
        "Go",
        "Python",
        "Rust",
        "TypeScript",
        "Zig"
      ],
      "solutions": [
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        },
        {
          "language": "Zig",
          "file": "main.zig"
        }
      ],
      "path": "leetcode/easy/1051. Height Checker"
    },
    {
      "id": 1068,
      "title": "Product Sales Analysis I",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1068. Product Sales Analysis I"
    },
    {
      "id": 1081,
      "title": "Smallest Subsequence of Distinct Characters",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Greedy",
        "String",
        "Monotonic Stack"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1081. Smallest Subsequence of Distinct Characters"
    },
    {
      "id": 1089,
      "title": "Duplicate Zeros",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Two Pointers"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1089. Duplicate Zeros"
    },
    {
      "id": 1091,
      "title": "Shortest Path in Binary Matrix",
      "difficulty": "medium",
      "tags": [
        "Breadth-First Search",
        "Array",
        "Matrix"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1091. Shortest Path in Binary Matrix"
    },
    {
      "id": 1108,
      "title": "Defanging an IP Address",
      "difficulty": "easy",
      "tags": [
        "String"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1108. Defanging an IP Address"
    },
    {
      "id": 1110,
      "title": "Delete Nodes And Return Forest",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Array",
        "Hash Table",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1110. Delete Nodes And Return Forest"
    },
    {
      "id": 1114,
      "title": "Print in Order",
      "difficulty": "easy",
      "tags": [
        "多线程"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1114. Print in Order"
    },
    {
      "id": 1122,
      "title": "Relative Sort Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Counting Sort",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1122. Relative Sort Array"
    },
    {
      "id": 1137,
      "title": "N-th Tribonacci Number",
      "difficulty": "easy",
      "tags": [
        "Memoization",
        "Math",
        "Dynamic Programming"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1137. N-th Tribonacci Number"
    },
    {
      "id": 1141,
      "title": "User Activity for the Past 30 Days I",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1141. User Activity for the Past 30 Days I"
    },
    {
      "id": 1143,
      "title": "Longest Common Subsequence",
      "difficulty": "medium",
      "tags": [
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1143. Longest Common Subsequence"
    },
    {
      "id": 1148,
      "title": "Article Views I",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1148. Article Views I"
    },
    {
      "id": 1154,
      "title": "Day of the Year",
      "difficulty": "easy",
      "tags": [
        "Math",
        "String"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1154. Day of the Year"
    },
    {
      "id": 1161,
      "title": "Maximum Level Sum of a Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1161. Maximum Level Sum of a Binary Tree"
    },
    {
      "id": 1162,
      "title": "As Far from Land as Possible",
      "difficulty": "medium",
      "tags": [
        "Breadth-First Search",
        "Array",
        "Dynamic Programming",
        "Matrix"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1162. As Far from Land as Possible"
    },
    {
      "id": 1185,
      "title": "Day of the Week",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1185. Day of the Week"
    },
    {
      "id": 1190,
      "title": "Reverse Substrings Between Each Pair of Parentheses",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "String"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1190. Reverse Substrings Between Each Pair of Parentheses"
    },
    {
      "id": 1200,
      "title": "Minimum Absolute Difference",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1200. Minimum Absolute Difference"
    },
    {
      "id": 1203,
      "title": "Sort Items by Groups Respecting Dependencies",
      "difficulty": "hard",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Graph",
        "Topological Sort"
      ],
      "languages": [
        "Python"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/hard/1203. Sort Items by Groups Respecting Dependencies"
    },
    {
      "id": 1207,
      "title": "Unique Number of Occurrences",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1207. Unique Number of Occurrences"
    },
    {
      "id": 1221,
      "title": "Split a String in Balanced Strings",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "String",
        "Counting"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1221. Split a String in Balanced Strings"
    },
    {
      "id": 1239,
      "title": "Maximum Length of a Concatenated String with Unique Characters",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Array",
        "String",
        "Backtracking"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1239. Maximum Length of a Concatenated String with Unique Characters"
    },
    {
      "id": 1249,
      "title": "Minimum Remove to Make Valid Parentheses",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "String"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1249. Minimum Remove to Make Valid Parentheses"
    },
    {
      "id": 1251,
      "title": "Average Selling Price",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1251. Average Selling Price"
    },
    {
      "id": 1254,
      "title": "Number of Closed Islands",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1254. Number of Closed Islands"
    },
    {
      "id": 1261,
      "title": "Find Elements in a Contaminated Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Design",
        "Hash Table",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1261. Find Elements in a Contaminated Binary Tree"
    },
    {
      "id": 1266,
      "title": "Minimum Time Visiting All Points",
      "difficulty": "easy",
      "tags": [
        "Geometry",
        "Array",
        "Math"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1266. Minimum Time Visiting All Points"
    },
    {
      "id": 1281,
      "title": "Subtract the Product and Sum of Digits of an Integer",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1281. Subtract the Product and Sum of Digits of an Integer"
    },
    {
      "id": 1287,
      "title": "Element Appearing More Than 25% In Sorted Array",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1287. Element Appearing More Than 25% In Sorted Array"
    },
    {
      "id": 1302,
      "title": "Deepest Leaves Sum",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1302. Deepest Leaves Sum"
    },
    {
      "id": 1305,
      "title": "All Elements in Two Binary Search Trees",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Binary Tree",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1305. All Elements in Two Binary Search Trees"
    },
    {
      "id": 1306,
      "title": "Jump Game III",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Array"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1306. Jump Game III"
    },
    {
      "id": 1315,
      "title": "Sum of Nodes with Even-Valued Grandparent",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1315. Sum of Nodes with Even-Valued Grandparent"
    },
    {
      "id": 1318,
      "title": "Minimum Flips to Make a OR b Equal to c",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1318. Minimum Flips to Make a OR b Equal to c"
    },
    {
      "id": 1323,
      "title": "Maximum 69 Number",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Math"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1323. Maximum 69 Number"
    },
    {
      "id": 1337,
      "title": "The K Weakest Rows in a Matrix",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Binary Search",
        "Matrix",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1337. The K Weakest Rows in a Matrix"
    },
    {
      "id": 1338,
      "title": "Reduce Array Size to The Half",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Hash Table",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1338. Reduce Array Size to The Half"
    },
    {
      "id": 1339,
      "title": "Maximum Product of Splitted Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1339. Maximum Product of Splitted Binary Tree"
    },
    {
      "id": 1346,
      "title": "Check If N and Its Double Exist",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Two Pointers",
        "Binary Search",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1346. Check If N and Its Double Exist"
    },
    {
      "id": 1347,
      "title": "Minimum Number of Steps to Make Two Strings Anagram",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Dart",
        "Elixir",
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Dart",
          "file": "main.dart"
        },
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1347. Minimum Number of Steps to Make Two Strings Anagram"
    },
    {
      "id": 1351,
      "title": "Count Negative Numbers in a Sorted Matrix",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Binary Search",
        "Matrix"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1351. Count Negative Numbers in a Sorted Matrix"
    },
    {
      "id": 1356,
      "title": "Sort Integers by The Number of 1 Bits",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Counting",
        "Sorting"
      ],
      "languages": [
        "C",
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1356. Sort Integers by The Number of 1 Bits"
    },
    {
      "id": 1365,
      "title": "How Many Numbers Are Smaller Than the Current Number",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Counting Sort",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/1365. How Many Numbers Are Smaller Than the Current Number"
    },
    {
      "id": 1367,
      "title": "Linked List in Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Linked List",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1367. Linked List in Binary Tree"
    },
    {
      "id": 1370,
      "title": "Increasing Decreasing String",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1370. Increasing Decreasing String"
    },
    {
      "id": 1372,
      "title": "Longest ZigZag Path in a Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Dynamic Programming",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1372. Longest ZigZag Path in a Binary Tree"
    },
    {
      "id": 1376,
      "title": "Time Needed to Inform All Employees",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search"
      ],
      "languages": [
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1376. Time Needed to Inform All Employees"
    },
    {
      "id": 1379,
      "title": "Find a Corresponding Node of a Binary Tree in a Clone of That Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1379. Find a Corresponding Node of a Binary Tree in a Clone of That Tree"
    },
    {
      "id": 1382,
      "title": "Balance a Binary Search Tree",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Tree",
        "Depth-First Search",
        "Binary Search Tree",
        "Divide and Conquer",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1382. Balance a Binary Search Tree"
    },
    {
      "id": 1383,
      "title": "Maximum Performance of a Team",
      "difficulty": "hard",
      "tags": [
        "Greedy",
        "Array",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Java"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        }
      ],
      "path": "leetcode/hard/1383. Maximum Performance of a Team"
    },
    {
      "id": 1385,
      "title": "Find the Distance Value Between Two Arrays",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Two Pointers",
        "Binary Search",
        "Sorting"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1385. Find the Distance Value Between Two Arrays"
    },
    {
      "id": 1389,
      "title": "Create Target Array in the Given Order",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Simulation"
      ],
      "languages": [
        "Rust",
        "Scala"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Scala",
          "file": "main.scala"
        }
      ],
      "path": "leetcode/easy/1389. Create Target Array in the Given Order"
    },
    {
      "id": 1403,
      "title": "Minimum Subsequence in Non-Increasing Order",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Array",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1403. Minimum Subsequence in Non-Increasing Order"
    },
    {
      "id": 1404,
      "title": "Number of Steps to Reduce a Number in Binary Representation to One",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "String",
        "Simulation"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1404. Number of Steps to Reduce a Number in Binary Representation to One"
    },
    {
      "id": 1415,
      "title": "The k-th Lexicographical String of All Happy Strings of Length n",
      "difficulty": "medium",
      "tags": [
        "String",
        "Backtracking"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1415. The k-th Lexicographical String of All Happy Strings of Length n"
    },
    {
      "id": 1420,
      "title": "Build Array Where You Can Find The Maximum Exactly K Comparisons",
      "difficulty": "hard",
      "tags": [
        "Dynamic Programming",
        "Prefix Sum"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/1420. Build Array Where You Can Find The Maximum Exactly K Comparisons"
    },
    {
      "id": 1431,
      "title": "Kids With the Greatest Number of Candies",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1431. Kids With the Greatest Number of Candies"
    },
    {
      "id": 1436,
      "title": "Destination City",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1436. Destination City"
    },
    {
      "id": 1437,
      "title": "Check If All 1's Are at Least Length K Places Away",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1437. Check If All 1's Are at Least Length K Places Away"
    },
    {
      "id": 1441,
      "title": "Build an Array With Stack Operations",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Array",
        "Simulation"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1441. Build an Array With Stack Operations"
    },
    {
      "id": 1448,
      "title": "Count Good Nodes in Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1448. Count Good Nodes in Binary Tree"
    },
    {
      "id": 1456,
      "title": "Maximum Number of Vowels in a Substring of Given Length",
      "difficulty": "medium",
      "tags": [
        "String",
        "Sliding Window"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1456. Maximum Number of Vowels in a Substring of Given Length"
    },
    {
      "id": 1457,
      "title": "Pseudo-Palindromic Paths in a Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1457. Pseudo-Palindromic Paths in a Binary Tree"
    },
    {
      "id": 1458,
      "title": "Max Dot Product of Two Subsequences",
      "difficulty": "hard",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/hard/1458. Max Dot Product of Two Subsequences"
    },
    {
      "id": 1464,
      "title": "Maximum Product of Two Elements in an Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1464. Maximum Product of Two Elements in an Array"
    },
    {
      "id": 1470,
      "title": "Shuffle the Array",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Rust",
        "Scala"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Scala",
          "file": "main.scala"
        }
      ],
      "path": "leetcode/easy/1470. Shuffle the Array"
    },
    {
      "id": 1472,
      "title": "Design Browser History",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Design",
        "Array",
        "Linked List",
        "Data Stream",
        "Doubly-Linked List"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1472. Design Browser History"
    },
    {
      "id": 1476,
      "title": "Subrectangle Queries",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Java",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1476. Subrectangle Queries"
    },
    {
      "id": 1480,
      "title": "Running Sum of 1d Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Prefix Sum"
      ],
      "languages": [
        "Java",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1480. Running Sum of 1d Array"
    },
    {
      "id": 1484,
      "title": "Group Sold Products By The Date",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1484. Group Sold Products By The Date"
    },
    {
      "id": 1489,
      "title": "Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree",
      "difficulty": "hard",
      "tags": [
        "Union Find",
        "Graph",
        "Minimum Spanning Tree",
        "Sorting",
        "Strongly Connected Component"
      ],
      "languages": [
        "Python"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/hard/1489. Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree"
    },
    {
      "id": 1491,
      "title": "Average Salary Excluding the Minimum and Maximum Salary",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Sorting"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1491. Average Salary Excluding the Minimum and Maximum Salary"
    },
    {
      "id": 1498,
      "title": "Number of Subsequences That Satisfy the Given Sum Condition",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Binary Search",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1498. Number of Subsequences That Satisfy the Given Sum Condition"
    },
    {
      "id": 1503,
      "title": "Last Moment Before All Ants Fall Out of a Plank",
      "difficulty": "medium",
      "tags": [
        "Brainteaser",
        "Array",
        "Simulation"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1503. Last Moment Before All Ants Fall Out of a Plank"
    },
    {
      "id": 1512,
      "title": "Number of Good Pairs",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Math",
        "Counting"
      ],
      "languages": [
        "Go",
        "Rust",
        "Scala"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Scala",
          "file": "main.scala"
        }
      ],
      "path": "leetcode/easy/1512. Number of Good Pairs"
    },
    {
      "id": 1514,
      "title": "Path with Maximum Probability",
      "difficulty": "medium",
      "tags": [
        "Graph",
        "Array",
        "Shortest Path",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1514. Path with Maximum Probability"
    },
    {
      "id": 1517,
      "title": "Find Users With Valid E-Mails",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1517. Find Users With Valid E-Mails"
    },
    {
      "id": 1518,
      "title": "Water Bottles",
      "difficulty": "easy",
      "tags": [
        "Math",
        "Simulation"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1518. Water Bottles"
    },
    {
      "id": 1523,
      "title": "Count Odd Numbers in an Interval Range",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1523. Count Odd Numbers in an Interval Range"
    },
    {
      "id": 1527,
      "title": "Patients With a Condition",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1527. Patients With a Condition"
    },
    {
      "id": 1534,
      "title": "Count Good Triplets",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Enumeration"
      ],
      "languages": [
        "C",
        "C++",
        "Go",
        "Java",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "C++",
          "file": "main.cpp"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1534. Count Good Triplets"
    },
    {
      "id": 1535,
      "title": "Find the Winner of an Array Game",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Simulation"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1535. Find the Winner of an Array Game"
    },
    {
      "id": 1539,
      "title": "Kth Missing Positive Number",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1539. Kth Missing Positive Number"
    },
    {
      "id": 1550,
      "title": "Three Consecutive Odds",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1550. Three Consecutive Odds"
    },
    {
      "id": 1557,
      "title": "Minimum Number of Vertices to Reach All Nodes",
      "difficulty": "medium",
      "tags": [
        "Graph"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1557. Minimum Number of Vertices to Reach All Nodes"
    },
    {
      "id": 1559,
      "title": "Detect Cycles in 2D Grid",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1559. Detect Cycles in 2D Grid"
    },
    {
      "id": 1572,
      "title": "Matrix Diagonal Sum",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1572. Matrix Diagonal Sum"
    },
    {
      "id": 1574,
      "title": "Shortest Subarray to be Removed to Make Array Sorted",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Array",
        "Two Pointers",
        "Binary Search",
        "Monotonic Stack"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1574. Shortest Subarray to be Removed to Make Array Sorted"
    },
    {
      "id": 1581,
      "title": "Customer Who Visited but Did Not Make Any Transactions",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1581. Customer Who Visited but Did Not Make Any Transactions"
    },
    {
      "id": 1584,
      "title": "Min Cost to Connect All Points",
      "difficulty": "medium",
      "tags": [
        "Union Find",
        "Graph",
        "Array",
        "Minimum Spanning Tree"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1584. Min Cost to Connect All Points"
    },
    {
      "id": 1590,
      "title": "Make Sum Divisible by P",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Prefix Sum"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1590. Make Sum Divisible by P"
    },
    {
      "id": 1593,
      "title": "Split a String Into the Max Number of Unique Substrings",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "String",
        "Backtracking"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1593. Split a String Into the Max Number of Unique Substrings"
    },
    {
      "id": 1608,
      "title": "Special Array With X Elements Greater Than or Equal X",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Binary Search",
        "Sorting"
      ],
      "languages": [
        "Elixir",
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1608. Special Array With X Elements Greater Than or Equal X"
    },
    {
      "id": 1624,
      "title": "Largest Substring Between Two Equal Characters",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "Dart",
        "Elixir",
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Dart",
          "file": "main.dart"
        },
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1624. Largest Substring Between Two Equal Characters"
    },
    {
      "id": 1630,
      "title": "Arithmetic Subarrays",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Sorting"
      ],
      "languages": [
        "Java",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1630. Arithmetic Subarrays"
    },
    {
      "id": 1631,
      "title": "Path With Minimum Effort",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Array",
        "Binary Search",
        "Matrix",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1631. Path With Minimum Effort"
    },
    {
      "id": 1647,
      "title": "Minimum Deletions to Make Character Frequencies Unique",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Hash Table",
        "String",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/1647. Minimum Deletions to Make Character Frequencies Unique"
    },
    {
      "id": 1653,
      "title": "Minimum Deletions to Make String Balanced",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "String",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1653. Minimum Deletions to Make String Balanced"
    },
    {
      "id": 1656,
      "title": "Design an Ordered Stream",
      "difficulty": "easy",
      "tags": [
        "Design",
        "Array",
        "Hash Table",
        "Data Stream"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1656. Design an Ordered Stream"
    },
    {
      "id": 1657,
      "title": "Determine if Two Strings Are Close",
      "difficulty": "medium",
      "tags": [
        "Hash Table",
        "String",
        "Counting",
        "Sorting"
      ],
      "languages": [
        "Dart",
        "Elixir",
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Dart",
          "file": "main.dart"
        },
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1657. Determine if Two Strings Are Close"
    },
    {
      "id": 1662,
      "title": "Check If Two String Arrays are Equivalent",
      "difficulty": "easy",
      "tags": [
        "Array",
        "String"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/1662. Check If Two String Arrays are Equivalent"
    },
    {
      "id": 1667,
      "title": "Fix Names in a Table",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1667. Fix Names in a Table"
    },
    {
      "id": 1683,
      "title": "Invalid Tweets",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1683. Invalid Tweets"
    },
    {
      "id": 1684,
      "title": "Count the Number of Consistent Strings",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "C",
        "Go"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1684. Count the Number of Consistent Strings"
    },
    {
      "id": 1689,
      "title": "Partitioning Into Minimum Number Of Deci-Binary Numbers",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "String"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1689. Partitioning Into Minimum Number Of Deci-Binary Numbers"
    },
    {
      "id": 1693,
      "title": "Daily Leads and Partners",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1693. Daily Leads and Partners"
    },
    {
      "id": 1704,
      "title": "Determine if String Halves Are Alike",
      "difficulty": "easy",
      "tags": [
        "String",
        "Counting"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1704. Determine if String Halves Are Alike"
    },
    {
      "id": 1721,
      "title": "Swapping Nodes in a Linked List",
      "difficulty": "medium",
      "tags": [
        "Linked List",
        "Two Pointers"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1721. Swapping Nodes in a Linked List"
    },
    {
      "id": 1729,
      "title": "Find Followers Count",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1729. Find Followers Count"
    },
    {
      "id": 1731,
      "title": "The Number of Employees Which Report to Each Employee",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1731. The Number of Employees Which Report to Each Employee"
    },
    {
      "id": 1732,
      "title": "Find the Highest Altitude",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Prefix Sum"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1732. Find the Highest Altitude"
    },
    {
      "id": 1742,
      "title": "Maximum Number of Balls in a Box",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "Math",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1742. Maximum Number of Balls in a Box"
    },
    {
      "id": 1743,
      "title": "Restore the Array From Adjacent Pairs",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/1743. Restore the Array From Adjacent Pairs"
    },
    {
      "id": 1752,
      "title": "Check if Array Is Sorted and Rotated",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1752. Check if Array Is Sorted and Rotated"
    },
    {
      "id": 1757,
      "title": "Recyclable and Low Fat Products",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/1757. Recyclable and Low Fat Products"
    },
    {
      "id": 1759,
      "title": "Count Number of Homogenous Substrings",
      "difficulty": "medium",
      "tags": [
        "Math",
        "String"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1759. Count Number of Homogenous Substrings"
    },
    {
      "id": 1790,
      "title": "Check if One String Swap Can Make Strings Equal",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1790. Check if One String Swap Can Make Strings Equal"
    },
    {
      "id": 1795,
      "title": "Rearrange Products Table",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1795. Rearrange Products Table"
    },
    {
      "id": 1796,
      "title": "Second Largest Digit in a String",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1796. Second Largest Digit in a String"
    },
    {
      "id": 1799,
      "title": "Maximize Score After N Operations",
      "difficulty": "hard",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Math",
        "Dynamic Programming",
        "Backtracking",
        "Bitmask",
        "Number Theory"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/hard/1799. Maximize Score After N Operations"
    },
    {
      "id": 1800,
      "title": "Maximum Ascending Subarray Sum",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1800. Maximum Ascending Subarray Sum"
    },
    {
      "id": 1802,
      "title": "Maximum Value at a Given Index in a Bounded Array",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Math",
        "Binary Search"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1802. Maximum Value at a Given Index in a Bounded Array"
    },
    {
      "id": 1813,
      "title": "Sentence Similarity III",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1813. Sentence Similarity III"
    },
    {
      "id": 1822,
      "title": "Sign of the Product of an Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Math"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1822. Sign of the Product of an Array"
    },
    {
      "id": 1823,
      "title": "Find the Winner of the Circular Game",
      "difficulty": "medium",
      "tags": [
        "Recursion",
        "Queue",
        "Array",
        "Math",
        "Simulation"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1823. Find the Winner of the Circular Game"
    },
    {
      "id": 1827,
      "title": "Minimum Operations to Make the Array Increasing",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Array"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1827. Minimum Operations to Make the Array Increasing"
    },
    {
      "id": 1832,
      "title": "Check if the Sentence Is Pangram",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1832. Check if the Sentence Is Pangram"
    },
    {
      "id": 1845,
      "title": "Seat Reservation Manager",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1845. Seat Reservation Manager"
    },
    {
      "id": 1846,
      "title": "Maximum Element After Decreasing and Rearranging",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1846. Maximum Element After Decreasing and Rearranging"
    },
    {
      "id": 1855,
      "title": "Maximum Distance Between a Pair of Values",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Binary Search"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1855. Maximum Distance Between a Pair of Values"
    },
    {
      "id": 1870,
      "title": "Minimum Speed to Arrive on Time",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1870. Minimum Speed to Arrive on Time"
    },
    {
      "id": 1873,
      "title": "Calculate Special Bonus",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "Python",
        "SQL"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1873. Calculate Special Bonus"
    },
    {
      "id": 1876,
      "title": "Substrings of Size Three with Distinct Characters",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Counting",
        "Sliding Window"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1876. Substrings of Size Three with Distinct Characters"
    },
    {
      "id": 1886,
      "title": "Determine Whether Matrix Can Be Obtained By Rotation",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Matrix"
      ],
      "languages": [
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1886. Determine Whether Matrix Can Be Obtained By Rotation"
    },
    {
      "id": 1890,
      "title": "The Latest Login in 2020",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1890. The Latest Login in 2020"
    },
    {
      "id": 1905,
      "title": "Count Sub Islands",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Array",
        "Matrix"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1905. Count Sub Islands"
    },
    {
      "id": 1913,
      "title": "Maximum Product Difference Between Two Pairs",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/1913. Maximum Product Difference Between Two Pairs"
    },
    {
      "id": 1915,
      "title": "Number of Wonderful Substrings",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Hash Table",
        "String",
        "Prefix Sum"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1915. Number of Wonderful Substrings"
    },
    {
      "id": 1922,
      "title": "Count Good Numbers",
      "difficulty": "medium",
      "tags": [
        "Recursion",
        "Math"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1922. Count Good Numbers"
    },
    {
      "id": 1927,
      "title": "Sum Game",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Math",
        "String",
        "Game Theory"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1927. Sum Game"
    },
    {
      "id": 1929,
      "title": "Concatenation of Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Simulation"
      ],
      "languages": [
        "Rust",
        "Scala"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Scala",
          "file": "main.scala"
        }
      ],
      "path": "leetcode/easy/1929. Concatenation of Array"
    },
    {
      "id": 1930,
      "title": "Unique Length-3 Palindromic Subsequences",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Hash Table",
        "String",
        "Prefix Sum"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/1930. Unique Length-3 Palindromic Subsequences"
    },
    {
      "id": 1941,
      "title": "Check if All Characters Have Equal Number of Occurrences",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1941. Check if All Characters Have Equal Number of Occurrences"
    },
    {
      "id": 1942,
      "title": "The Number of the Smallest Unoccupied Chair",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1942. The Number of the Smallest Unoccupied Chair"
    },
    {
      "id": 1964,
      "title": "Find the Longest Valid Obstacle Course at Each Position",
      "difficulty": "hard",
      "tags": [
        "Binary Indexed Tree",
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/1964. Find the Longest Valid Obstacle Course at Each Position"
    },
    {
      "id": 1965,
      "title": "Employees With Missing Information",
      "difficulty": "easy",
      "tags": [
        "Database"
      ],
      "languages": [
        "SQL"
      ],
      "solutions": [
        {
          "language": "SQL",
          "file": "main.sql"
        }
      ],
      "path": "leetcode/easy/1965. Employees With Missing Information"
    },
    {
      "id": 1971,
      "title": "Find if Path Exists in Graph",
      "difficulty": "easy",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Graph"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "Swift",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Swift",
          "file": "main.swift"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/1971. Find if Path Exists in Graph"
    },
    {
      "id": 1975,
      "title": "Maximum Matrix Sum",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1975. Maximum Matrix Sum"
    },
    {
      "id": 1979,
      "title": "Find Greatest Common Divisor of Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Math",
        "Number Theory"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/1979. Find Greatest Common Divisor of Array"
    },
    {
      "id": 1980,
      "title": "Find Unique Binary String",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "String",
        "Backtracking"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/1980. Find Unique Binary String"
    },
    {
      "id": 1996,
      "title": "The Number of Weak Characters in the Game",
      "difficulty": "medium",
      "tags": [
        "Stack",
        "Greedy",
        "Array",
        "Sorting",
        "Monotonic Stack"
      ],
      "languages": [
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/1996. The Number of Weak Characters in the Game"
    },
    {
      "id": 2006,
      "title": "Count Number of Pairs With Absolute Difference K",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2006. Count Number of Pairs With Absolute Difference K"
    },
    {
      "id": 2011,
      "title": "Final Value of Variable After Performing Operations",
      "difficulty": "easy",
      "tags": [
        "Array",
        "String",
        "Simulation"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/2011. Final Value of Variable After Performing Operations"
    },
    {
      "id": 2032,
      "title": "Two Out of Three",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2032. Two Out of Three"
    },
    {
      "id": 2038,
      "title": "Remove Colored Pieces if Both Neighbors are the Same Color",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Math",
        "String",
        "Game Theory"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/2038. Remove Colored Pieces if Both Neighbors are the Same Color"
    },
    {
      "id": 2044,
      "title": "Count Number of Maximum Bitwise-OR Subsets",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Backtracking",
        "Enumeration"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2044. Count Number of Maximum Bitwise-OR Subsets"
    },
    {
      "id": 2053,
      "title": "Kth Distinct String in an Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2053. Kth Distinct String in an Array"
    },
    {
      "id": 2054,
      "title": "Two Best Non-Overlapping Events",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search",
        "Dynamic Programming",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2054. Two Best Non-Overlapping Events"
    },
    {
      "id": 2062,
      "title": "Count Vowel Substrings of a String",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2062. Count Vowel Substrings of a String"
    },
    {
      "id": 2064,
      "title": "Minimized Maximum of Products Distributed to Any Store",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2064. Minimized Maximum of Products Distributed to Any Store"
    },
    {
      "id": 2075,
      "title": "Decode the Slanted Ciphertext",
      "difficulty": "medium",
      "tags": [
        "String",
        "Simulation"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2075. Decode the Slanted Ciphertext"
    },
    {
      "id": 2085,
      "title": "Count Common Words With One Occurrence",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2085. Count Common Words With One Occurrence"
    },
    {
      "id": 2089,
      "title": "Find Target Indices After Sorting Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Binary Search",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2089. Find Target Indices After Sorting Array"
    },
    {
      "id": 2090,
      "title": "K Radius Subarray Averages",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Sliding Window"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2090. K Radius Subarray Averages"
    },
    {
      "id": 2096,
      "title": "Step-By-Step Directions From a Binary Tree Node to Another",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "String",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2096. Step-By-Step Directions From a Binary Tree Node to Another"
    },
    {
      "id": 2099,
      "title": "Find Subsequence of Length K With the Largest Sum",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Sorting",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2099. Find Subsequence of Length K With the Largest Sum"
    },
    {
      "id": 2103,
      "title": "Rings and Rods",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2103. Rings and Rods"
    },
    {
      "id": 2114,
      "title": "Maximum Number of Words Found in Sentences",
      "difficulty": "easy",
      "tags": [
        "Array",
        "String"
      ],
      "languages": [
        "Java",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Java",
          "file": "main.java"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/2114. Maximum Number of Words Found in Sentences"
    },
    {
      "id": 2125,
      "title": "Number of Laser Beams in a Bank",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Math",
        "String",
        "Matrix"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2125. Number of Laser Beams in a Bank"
    },
    {
      "id": 2140,
      "title": "Solving Questions With Brainpower",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2140. Solving Questions With Brainpower"
    },
    {
      "id": 2160,
      "title": "Minimum Sum of Four Digit Number After Splitting Digits",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Math",
        "Sorting"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/2160. Minimum Sum of Four Digit Number After Splitting Digits"
    },
    {
      "id": 2176,
      "title": "Count Equal and Divisible Pairs in an Array",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/2176. Count Equal and Divisible Pairs in an Array"
    },
    {
      "id": 2179,
      "title": "Count Good Triplets in an Array",
      "difficulty": "hard",
      "tags": [
        "Binary Indexed Tree",
        "Segment Tree",
        "Array",
        "Binary Search",
        "Divide and Conquer",
        "Ordered Set",
        "Merge Sort"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/2179. Count Good Triplets in an Array"
    },
    {
      "id": 2187,
      "title": "Minimum Time to Complete Trips",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Binary Search"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2187. Minimum Time to Complete Trips"
    },
    {
      "id": 2196,
      "title": "Create Binary Tree From Descriptions",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Array",
        "Hash Table",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/2196. Create Binary Tree From Descriptions"
    },
    {
      "id": 2206,
      "title": "Divide Array Into Equal Pairs",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Array",
        "Hash Table",
        "Counting"
      ],
      "languages": [
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/2206. Divide Array Into Equal Pairs"
    },
    {
      "id": 2215,
      "title": "Find the Difference of Two Arrays",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2215. Find the Difference of Two Arrays"
    },
    {
      "id": 2221,
      "title": "Find Triangular Sum of an Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Math",
        "Combinatorics",
        "Number Theory",
        "Simulation"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2221. Find Triangular Sum of an Array"
    },
    {
      "id": 2225,
      "title": "Find Players With Zero or One Losses",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Counting",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2225. Find Players With Zero or One Losses"
    },
    {
      "id": 2256,
      "title": "Minimum Average Difference",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Prefix Sum"
      ],
      "languages": [
        "C",
        "Go"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2256. Minimum Average Difference"
    },
    {
      "id": 2265,
      "title": "Count Nodes Equal to Average of Subtree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/2265. Count Nodes Equal to Average of Subtree"
    },
    {
      "id": 2270,
      "title": "Number of Ways to Split Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Prefix Sum"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2270. Number of Ways to Split Array"
    },
    {
      "id": 2273,
      "title": "Find Resultant Array After Removing Anagrams",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2273. Find Resultant Array After Removing Anagrams"
    },
    {
      "id": 2283,
      "title": "Check if Number Has Equal Digit Count and Digit Value",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2283. Check if Number Has Equal Digit Count and Digit Value"
    },
    {
      "id": 2300,
      "title": "Successful Pairs of Spells and Potions",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Binary Search",
        "Sorting"
      ],
      "languages": [
        "Elixir",
        "Go"
      ],
      "solutions": [
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2300. Successful Pairs of Spells and Potions"
    },
    {
      "id": 2309,
      "title": "Greatest English Letter in Upper and Lower Case",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Enumeration"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2309. Greatest English Letter in Upper and Lower Case"
    },
    {
      "id": 2316,
      "title": "Count Unreachable Pairs of Nodes in an Undirected Graph",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Graph"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2316. Count Unreachable Pairs of Nodes in an Undirected Graph"
    },
    {
      "id": 2325,
      "title": "Decode the Message",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2325. Decode the Message"
    },
    {
      "id": 2328,
      "title": "Number of Increasing Paths in a Grid",
      "difficulty": "hard",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Graph",
        "Topological Sort",
        "Memoization",
        "Array",
        "Dynamic Programming",
        "Matrix"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/2328. Number of Increasing Paths in a Grid"
    },
    {
      "id": 2331,
      "title": "Evaluate Boolean Binary Tree",
      "difficulty": "easy",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2331. Evaluate Boolean Binary Tree"
    },
    {
      "id": 2341,
      "title": "Maximum Number of Pairs in Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2341. Maximum Number of Pairs in Array"
    },
    {
      "id": 2348,
      "title": "Number of Zero-Filled Subarrays",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Math"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2348. Number of Zero-Filled Subarrays"
    },
    {
      "id": 2351,
      "title": "First Letter to Appear Twice",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2351. First Letter to Appear Twice"
    },
    {
      "id": 2352,
      "title": "Equal Row and Column Pairs",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Matrix",
        "Simulation"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2352. Equal Row and Column Pairs"
    },
    {
      "id": 2363,
      "title": "Merge Similar Items",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Ordered Set",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2363. Merge Similar Items"
    },
    {
      "id": 2366,
      "title": "Minimum Replacements to Sort the Array",
      "difficulty": "hard",
      "tags": [
        "Greedy",
        "Array",
        "Math"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/hard/2366. Minimum Replacements to Sort the Array"
    },
    {
      "id": 2367,
      "title": "Number of Arithmetic Triplets",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Two Pointers",
        "Enumeration"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2367. Number of Arithmetic Triplets"
    },
    {
      "id": 2369,
      "title": "Check if There is a Valid Partition For The Array",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Dynamic Programming"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/2369. Check if There is a Valid Partition For The Array"
    },
    {
      "id": 2389,
      "title": "Longest Subsequence With Limited Sum",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Array",
        "Binary Search",
        "Prefix Sum",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2389. Longest Subsequence With Limited Sum"
    },
    {
      "id": 2391,
      "title": "Minimum Amount of Time to Collect Garbage",
      "difficulty": "medium",
      "tags": [
        "Array",
        "String",
        "Prefix Sum"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2391. Minimum Amount of Time to Collect Garbage"
    },
    {
      "id": 2415,
      "title": "Reverse Odd Levels of Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Depth-First Search",
        "Breadth-First Search",
        "Binary Tree"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2415. Reverse Odd Levels of Binary Tree"
    },
    {
      "id": 2418,
      "title": "Sort the People",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "String",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2418. Sort the People"
    },
    {
      "id": 2429,
      "title": "Minimize XOR",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Bit Manipulation"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2429. Minimize XOR"
    },
    {
      "id": 2462,
      "title": "Total Cost to Hire K Workers",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Two Pointers",
        "Simulation",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Python"
      ],
      "solutions": [
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/medium/2462. Total Cost to Hire K Workers"
    },
    {
      "id": 2466,
      "title": "Count Ways To Build Good Strings",
      "difficulty": "medium",
      "tags": [
        "Dynamic Programming"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2466. Count Ways To Build Good Strings"
    },
    {
      "id": 2469,
      "title": "Convert the Temperature",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2469. Convert the Temperature"
    },
    {
      "id": 2483,
      "title": "Minimum Penalty for a Shop",
      "difficulty": "medium",
      "tags": [
        "String",
        "Prefix Sum"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/2483. Minimum Penalty for a Shop"
    },
    {
      "id": 2486,
      "title": "Append Characters to String to Make Subsequence",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Two Pointers",
        "String"
      ],
      "languages": [
        "Elixir",
        "Go",
        "Python",
        "Rust",
        "Scala",
        "TypeScript",
        "Zig"
      ],
      "solutions": [
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "Scala",
          "file": "main.scala"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        },
        {
          "language": "Zig",
          "file": "main.zig"
        }
      ],
      "path": "leetcode/medium/2486. Append Characters to String to Make Subsequence"
    },
    {
      "id": 2492,
      "title": "Minimum Score of a Path Between Two Cities",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Graph"
      ],
      "languages": [
        "Go",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2492. Minimum Score of a Path Between Two Cities"
    },
    {
      "id": 2530,
      "title": "Maximal Score After Applying K Operations",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2530. Maximal Score After Applying K Operations"
    },
    {
      "id": 2537,
      "title": "Count the Number of Good Subarrays",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Sliding Window"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/2537. Count the Number of Good Subarrays"
    },
    {
      "id": 2540,
      "title": "Minimum Common Value",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table",
        "Two Pointers",
        "Binary Search"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2540. Minimum Common Value"
    },
    {
      "id": 2578,
      "title": "Split With Minimum Sum",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Math",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2578. Split With Minimum Sum"
    },
    {
      "id": 2582,
      "title": "Pass the Pillow",
      "difficulty": "easy",
      "tags": [
        "Math",
        "Simulation"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2582. Pass the Pillow"
    },
    {
      "id": 2583,
      "title": "Kth Largest Sum in a Binary Tree",
      "difficulty": "medium",
      "tags": [
        "Tree",
        "Breadth-First Search",
        "Binary Tree",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2583. Kth Largest Sum in a Binary Tree"
    },
    {
      "id": 2610,
      "title": "Convert an Array Into a 2D Array With Conditions",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Dart",
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Dart",
          "file": "main.dart"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2610. Convert an Array Into a 2D Array With Conditions"
    },
    {
      "id": 2616,
      "title": "Minimize the Maximum Difference of Pairs",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Binary Search",
        "Dynamic Programming",
        "Sorting"
      ],
      "languages": [
        "Rust"
      ],
      "solutions": [
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/2616. Minimize the Maximum Difference of Pairs"
    },
    {
      "id": 2642,
      "title": "Design Graph With Shortest Path Calculator",
      "difficulty": "hard",
      "tags": [
        "Graph",
        "Design",
        "Shortest Path",
        "Heap (Priority Queue)"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/hard/2642. Design Graph With Shortest Path Calculator"
    },
    {
      "id": 2656,
      "title": "Maximum Sum With Exactly K Elements",
      "difficulty": "easy",
      "tags": [
        "Greedy",
        "Array"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/2656. Maximum Sum With Exactly K Elements"
    },
    {
      "id": 2658,
      "title": "Maximum Number of Fish in a Grid",
      "difficulty": "medium",
      "tags": [
        "Depth-First Search",
        "Breadth-First Search",
        "Union Find",
        "Array",
        "Matrix"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2658. Maximum Number of Fish in a Grid"
    },
    {
      "id": 2661,
      "title": "First Completely Painted Row or Column",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Matrix"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/2661. First Completely Painted Row or Column"
    },
    {
      "id": 2678,
      "title": "Number of Senior Citizens",
      "difficulty": "easy",
      "tags": [
        "Array",
        "String"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/2678. Number of Senior Citizens"
    },
    {
      "id": 2683,
      "title": "Neighboring Bitwise XOR",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Array"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2683. Neighboring Bitwise XOR"
    },
    {
      "id": 2696,
      "title": "Minimum String Length After Removing Substrings",
      "difficulty": "easy",
      "tags": [
        "Stack",
        "String",
        "Simulation"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/2696. Minimum String Length After Removing Substrings"
    },
    {
      "id": 2780,
      "title": "Minimum Index of a Valid Split",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Hash Table",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/2780. Minimum Index of a Valid Split"
    },
    {
      "id": 2785,
      "title": "Sort Vowels in a String",
      "difficulty": "medium",
      "tags": [
        "String",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2785. Sort Vowels in a String"
    },
    {
      "id": 2815,
      "title": "Max Pair Sum in an Array",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Hash Table"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2815. Max Pair Sum in an Array"
    },
    {
      "id": 2843,
      "title": "Count Symmetric Integers",
      "difficulty": "easy",
      "tags": [
        "Math",
        "Enumeration"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/easy/2843. Count Symmetric Integers"
    },
    {
      "id": 2849,
      "title": "Determine if a Cell Is Reachable at a Given Time",
      "difficulty": "medium",
      "tags": [
        "Math"
      ],
      "languages": [
        "Elixir",
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Elixir",
          "file": "main.ex"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/2849. Determine if a Cell Is Reachable at a Given Time"
    },
    {
      "id": 2870,
      "title": "Minimum Number of Operations to Make Array Empty",
      "difficulty": "medium",
      "tags": [
        "Greedy",
        "Array",
        "Hash Table",
        "Counting"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2870. Minimum Number of Operations to Make Array Empty"
    },
    {
      "id": 2873,
      "title": "Maximum Value of an Ordered Triplet I",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/2873. Maximum Value of an Ordered Triplet I"
    },
    {
      "id": 2874,
      "title": "Maximum Value of an Ordered Triplet II",
      "difficulty": "medium",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/2874. Maximum Value of an Ordered Triplet II"
    },
    {
      "id": 2914,
      "title": "Minimum Number of Changes to Make Binary String Beautiful",
      "difficulty": "medium",
      "tags": [
        "String"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/2914. Minimum Number of Changes to Make Binary String Beautiful"
    },
    {
      "id": 2976,
      "title": "Minimum Cost to Convert String I",
      "difficulty": "medium",
      "tags": [
        "Graph",
        "Array",
        "String",
        "Shortest Path"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/2976. Minimum Cost to Convert String I"
    },
    {
      "id": 3047,
      "title": "Find the Largest Area of Square Inside Two Rectangles",
      "difficulty": "medium",
      "tags": [
        "Geometry",
        "Array",
        "Math"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/3047. Find the Largest Area of Square Inside Two Rectangles"
    },
    {
      "id": 3105,
      "title": "Longest Strictly Increasing or Strictly Decreasing Subarray",
      "difficulty": "easy",
      "tags": [
        "Array"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/3105. Longest Strictly Increasing or Strictly Decreasing Subarray"
    },
    {
      "id": 3163,
      "title": "String Compression III",
      "difficulty": "medium",
      "tags": [
        "String"
      ],
      "languages": [
        "Go",
        "Rust"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        }
      ],
      "path": "leetcode/medium/3163. String Compression III"
    },
    {
      "id": 3169,
      "title": "Count Days Without Meetings",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Sorting"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/3169. Count Days Without Meetings"
    },
    {
      "id": 3314,
      "title": "Construct the Minimum Bitwise Array I",
      "difficulty": "easy",
      "tags": [
        "Bit Manipulation",
        "Array"
      ],
      "languages": [
        "Go",
        "Kotlin",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Kotlin",
          "file": "main.kt"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/3314. Construct the Minimum Bitwise Array I"
    },
    {
      "id": 3315,
      "title": "Construct the Minimum Bitwise Array II",
      "difficulty": "medium",
      "tags": [
        "Bit Manipulation",
        "Array"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/medium/3315. Construct the Minimum Bitwise Array II"
    },
    {
      "id": 3394,
      "title": "Check if Grid can be Cut into Sections",
      "difficulty": "medium",
      "tags": [
        "Array",
        "Sorting"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/3394. Check if Grid can be Cut into Sections"
    },
    {
      "id": 3483,
      "title": "Unique 3-Digit Even Numbers",
      "difficulty": "easy",
      "tags": [
        "Recursion",
        "Array",
        "Hash Table",
        "Enumeration"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/3483. Unique 3-Digit Even Numbers"
    },
    {
      "id": 3498,
      "title": "Reverse Degree of a String",
      "difficulty": "easy",
      "tags": [
        "String",
        "Simulation"
      ],
      "languages": [
        "Go",
        "Python",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/3498. Reverse Degree of a String"
    },
    {
      "id": 3508,
      "title": "Implement Router",
      "difficulty": "medium",
      "tags": [
        "Design",
        "Queue",
        "Array",
        "Hash Table",
        "Binary Search",
        "Ordered Set"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/3508. Implement Router"
    },
    {
      "id": 3541,
      "title": "Find Most Frequent Vowel and Consonant",
      "difficulty": "easy",
      "tags": [
        "Hash Table",
        "String",
        "Counting"
      ],
      "languages": [
        "Go",
        "Rust",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Rust",
          "file": "main.rs"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/3541. Find Most Frequent Vowel and Consonant"
    },
    {
      "id": 3550,
      "title": "Smallest Index With Digit Sum Equal to Index",
      "difficulty": "easy",
      "tags": [
        "Array",
        "Math"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/easy/3550. Smallest Index With Digit Sum Equal to Index"
    },
    {
      "id": 3622,
      "title": "Check Divisibility by Digit Sum and Product",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "C",
        "Go",
        "Python"
      ],
      "solutions": [
        {
          "language": "C",
          "file": "main.c"
        },
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        }
      ],
      "path": "leetcode/easy/3622. Check Divisibility by Digit Sum and Product"
    },
    {
      "id": 3623,
      "title": "Count Number of Trapezoids I",
      "difficulty": "medium",
      "tags": [
        "Geometry",
        "Array",
        "Hash Table",
        "Math"
      ],
      "languages": [
        "Go"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        }
      ],
      "path": "leetcode/medium/3623. Count Number of Trapezoids I"
    },
    {
      "id": 3783,
      "title": "Mirror Distance of an Integer",
      "difficulty": "easy",
      "tags": [
        "Math"
      ],
      "languages": [
        "Go",
        "Python",
        "TypeScript"
      ],
      "solutions": [
        {
          "language": "Go",
          "file": "main.go"
        },
        {
          "language": "Python",
          "file": "main.py"
        },
        {
          "language": "TypeScript",
          "file": "main.ts"
        }
      ],
      "path": "leetcode/easy/3783. Mirror Distance of an Integer"
    }
  ],
  "counts": {
    "topics": 3,
    "notes": 31,
    "solvedProblems": 632,
    "languages": [
      "C",
      "C++",
      "Dart",
      "Elixir",
      "Go",
      "Java",
      "JavaScript",
      "Kotlin",
      "Python",
      "Rust",
      "Scala",
      "Shell",
      "SQL",
      "Swift",
      "TypeScript",
      "Zig"
    ]
  }
} as const satisfies RepositorySnapshot
