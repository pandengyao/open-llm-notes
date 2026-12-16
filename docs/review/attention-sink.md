# Virtual sink versus output gate · review record

Page: `src/content/topics/zh/attention-sink.mdx`

## 2026-12-15 · Reader edition

**Question.** Can a single sink reproduce an arbitrary output gate?

**Answer.** A virtual zero value rescales both coordinates equally. Unequal gate coordinates agree in the first coordinate but not the second.

**Where.** [**Attention Sink：归一化约束与输出门控**](https://pandengyao.github.io/open-llm-notes/attention-sink/#worked-example), **虚拟分数与逐维门控**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Can a zero-value sink reproduce independent gates on two coordinates?

**Answer.** The sink scales both coordinates by the same factor. Unequal channel gates separate the two cases.

**Where.** [**Attention Sink：归一化约束与输出门控**](../../src/content/topics/zh/attention-sink.mdx) · **虚拟分数与逐维门控** and `#python-example`. Trace: `attention-sink`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Profile-to-mechanism review

**Question.** Should the sink picture identify an attention output gate?

**Answer.** No. Qwen3.8, Qwen4 and Kimi now show post-aggregation gating and link to the virtual-score versus output-gate example. DeepSeek uses a per-head parameter; Inkling projects a query-dependent sink and separately gates output.

**Where.** The `output-gate` variant and existing `#worked-example`. No new article. See the [**per-card source ledger**](model-mechanisms.md).

**Status: Open for discussion.** Local evidence only. No release, article approval or essence verification. Earlier review items retain their status.
