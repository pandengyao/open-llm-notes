# Uneven request lengths and an early refill · review record

Page: `src/content/topics/zh/continuous-batching.mdx`

## 2026-12-15 · Reader edition

**Question.** How does admitting one request early change utilization?

**Answer.** The shorter request frees a slot after step one. Immediate admission finishes the workload in four equal steps rather than six.

**Where.** [**连续批处理：迭代级调度与槽位复用**](https://pandengyao.github.io/open-llm-notes/continuous-batching/#worked-example), **两个槽位的迭代时间线**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Does merging scheduling break the original calculation link?

**Answer.** The component still anchors `#continuous-batching` in the scheduling article. Its old worked-example bookmark maps to `#worked-example` and the query string survives with JavaScript enabled.

**Where.** [Scheduling review](request-scheduling.md), `MovedPage.astro` and `scripts/check-reading.py`.

**Status: Resolved.** The former article is preserved in Git history and the old route is retained.
