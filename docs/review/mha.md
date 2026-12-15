# Independent normalization and concatenation · review record

Page: `src/content/topics/zh/mha.mdx`

## 2026-12-15 · Reader edition

**Question.** What is lost by one joint normalization?

**Answer.** Each head has its own denominator and two-dimensional value mixture. Concatenation precedes a projection that combines both heads.

**Where.** [**多头注意力：独立权重与输出投影**](https://pandengyao.github.io/open-llm-notes/mha/#worked-example), **两个头独立归一化**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Can head width be inferred by dividing the hidden width by the number of heads?

**Answer.** Not for the selected Qwen3 checkpoint. Compare the explicit width with the BF16 Q, K, V and output projections; the parallel branches in the diagram represent heads, not equal pixel-to-channel scales.

**Where.** [**多头注意力：独立权重与输出投影**](../../src/content/topics/zh/mha.mdx) · **两个头独立归一化** and `#python-example`. Trace: `mha`; upstream replay: `scripts/observations/heads.py`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
