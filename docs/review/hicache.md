# Short versus long hits across the same link · review record

Page: `src/content/topics/zh/hicache.mdx`

## 2026-12-15 · Reader edition

**Question.** Is a cache hit always faster than recomputing?

**Answer.** The assumed fixed startup cost dominates a short hit but is amortized by longer ones. These are hypothetical latencies, not measurements.

**Where.** [**HiCache：分层 KV 存储与回迁成本**](https://pandengyao.github.io/open-llm-notes/hicache/#worked-example), **固定开销与回迁临界长度**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** When can fetching cached state beat recomputation?

**Answer.** Compare fixed transfer overhead and per-token costs at lengths on both sides of the break-even point. These are estimates, not device measurements.

**Where.** [**HiCache：分层 KV 存储与回迁成本**](../../src/content/topics/zh/hicache.mdx) · **固定开销与回迁临界长度** and `#python-example`. Trace: `hicache`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
