# Tied projection with a ranking reversal · review record

Page: `src/content/topics/zh/lm-head.mdx`

## 2026-12-15 · Reader edition

**Question.** How does tying affect the output at fixed hidden state?

**Answer.** An edit to one embedding row changes the matching logit and reverses the winner only when that row is also used for output.

**Where.** [**语言模型输出层：词表投影与权重共享**](https://pandengyao.github.io/open-llm-notes/lm-head/#worked-example), **共享权重与候选排序**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
