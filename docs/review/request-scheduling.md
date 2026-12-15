# request-scheduling · review record

Page: `src/content/topics/zh/request-scheduling.mdx`

## 2026-12-15 · Illustrated atlas

**Question.** Which constraint decides admission, and which decides prompt progress?

**Answer.** Exercise both early slot reuse and the remaining per-step token budget. Locate the two frameworks’ CLI flags in pinned source without starting a server.

**Where.** [**请求调度：连续批处理与分块预填充的预算分配**](../../src/content/topics/zh/request-scheduling.mdx) · **两个槽位的迭代时间线** and `#python-example`. Trace: `continuous-batching` · `chunked-prefill`; upstream replay: `scripts/observations/runtime.py`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
