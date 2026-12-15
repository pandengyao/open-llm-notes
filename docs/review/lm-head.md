# Tied projection with a ranking reversal · review record

Page: `src/content/topics/zh/lm-head.mdx`

## 2026-12-15 · Reader edition

**Question.** How does tying affect the output at fixed hidden state?

**Answer.** An edit to one embedding row changes the matching logit and reverses the winner only when that row is also used for output.

**Where.** [**语言模型输出层：词表投影与权重共享**](https://pandengyao.github.io/open-llm-notes/lm-head/#worked-example), **共享权重与候选排序**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** What can an update to a tied input row do at output time?

**Answer.** Hold a hidden vector fixed and recompute logits before and after changing one row, separating sharing from the loss calculation.

**Where.** [**语言模型输出层：词表投影与嵌入权重共享**](../../src/content/topics/zh/lm-head.mdx) · **共享权重与候选排序** and `#python-example`. Trace: `lm-head`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
