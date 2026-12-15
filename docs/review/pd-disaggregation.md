# Transfer break-even with a fixed startup cost · review record

Page: `src/content/topics/zh/pd-disaggregation.mdx`

## 2026-12-15 · Reader edition

**Question.** When does a handoff undo the gain from isolation?

**Answer.** With the chosen transfer size and launch cost, the two links fall on opposite sides of the break-even bandwidth. Only exposed transfer time counts.

**Where.** [**Prefill 与 Decode 分离：调度隔离与 KV 传输**](https://pandengyao.github.io/open-llm-notes/pd-disaggregation/#worked-example), **阶段隔离的时延收支**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** When does KV transfer offset the benefit of isolation?

**Answer.** Hold the phase times fixed and try two transfer rates on opposite sides of the break-even point.

**Where.** [**Prefill 与 Decode 分离：调度隔离与 KV 传输**](../../src/content/topics/zh/pd-disaggregation.mdx) · **阶段隔离的时延收支** and `#python-example`. Trace: `pd-disaggregation`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
