# Repeated lookup and scatter-add · review record

Page: `src/content/topics/zh/embedding.mdx`

## 2026-12-15 · Reader edition

**Question.** How does a repeated token affect the embedding gradient?

**Answer.** The contributions at positions zero and two accumulate in row two; no contribution is counted twice at the other rows.

**Where.** [**Embedding：按 token ID 查表与梯度累加**](https://pandengyao.github.io/open-llm-notes/embedding/#worked-example), **重复查表的反向传播**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
