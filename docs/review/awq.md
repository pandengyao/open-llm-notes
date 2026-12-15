# A useful rescale and an excessive rescale · review record

Page: `src/content/topics/zh/awq.mdx`

## 2026-12-15 · Reader edition

**Question.** Is a larger scale always better?

**Answer.** A moderate scale eliminates error for this input, while an excessive scale increases the shared step and distorts the other channel.

**Where.** [**AWQ：激活感知的权重通道缩放**](https://pandengyao.github.io/open-llm-notes/awq/#worked-example), **通道放大的有效区间**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Do two INT4 checkpoints use the same packed layout?

**Answer.** The selected GPTQ and AWQ query matrices pack opposite axes. The scale example also shows why excessive rescaling can worsen a different channel.

**Where.** [**AWQ：激活感知的权重通道缩放**](../../src/content/topics/zh/awq.mdx) · **通道放大的有效区间** and `#python-example`. Trace: `awq`; upstream replay: `scripts/observations/packing.py`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
