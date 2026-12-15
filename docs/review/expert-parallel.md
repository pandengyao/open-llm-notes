# Local and remote dispatch with a return path · review record

Page: `src/content/topics/zh/expert-parallel.mdx`

## 2026-12-15 · Reader edition

**Question.** Do four expert calls require four remote messages?

**Answer.** One call is local and two target the same remote device. Coalescing changes payload size; an asymmetric weighted return tests the combine stage.

**Where.** [**专家并行：跨设备分发与加权汇合**](https://pandengyao.github.io/open-llm-notes/expert-parallel/#worked-example), **本地专家与远端专家的分发**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Does the number of remote expert selections equal the number of distinct dispatches?

**Answer.** Compare per-route counting with grouping by token and remote rank; two experts on one rank can share an input transfer.

**Where.** [**专家并行：跨设备分发与加权汇合**](../../src/content/topics/zh/expert-parallel.mdx) · **本地专家与远端专家的分发** and `#python-example`. Trace: `expert-parallel`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
