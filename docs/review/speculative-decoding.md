# Probability overlap and a two-way residual draw · review record

Page: `src/content/topics/zh/speculative-decoding.mdx`

## 2026-12-15 · Reader edition

**Question.** How does rejection reconstruct the target distribution?

**Answer.** The overlap accepts 0.65 of the mass. Rejections split between two remaining tokens, restoring each target probability.

**Where.** [**投机解码：接受概率与拒绝后的分布校正**](https://pandengyao.github.io/open-llm-notes/speculative-decoding/#worked-example), **拒绝一次后如何分配剩余概率**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Why is it insufficient to sample directly from the target after rejection?

**Answer.** Add the accepted probability mass and the normalized positive residual weighted by rejection probability to recover each target probability.

**Where.** [**投机解码：接受概率与拒绝后的分布校正**](../../src/content/topics/zh/speculative-decoding.mdx) · **拒绝一次后如何分配剩余概率** and `#python-example`. Trace: `speculative-decoding`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
