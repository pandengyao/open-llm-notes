# Shifted training targets and the missing tail · review record

Page: `src/content/topics/zh/mtp.mdx`

## 2026-12-15 · Reader edition

**Question.** Which labels are still valid at the right boundary?

**Answer.** On a five-token sequence the next-token loss has four terms and the auxiliary loss three. Neither can cross a sample boundary.

**Where.** [**多 token 预测：训练目标与推理草稿**](https://pandengyao.github.io/open-llm-notes/mtp/#worked-example), **训练标签与序列尾部**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
