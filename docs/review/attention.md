# Causal mask and a weighted value row · review record

Page: `src/content/topics/zh/attention.mdx`

## 2026-12-15 · Reader edition

**Question.** Is masking after Softmax equivalent?

**Answer.** Zeroing the future without renormalizing keeps the wrong denominator. The row example also distinguishes symmetry of the raw score from that of its probabilities.

**Where.** [**因果自注意力：Q、K 打分与 V 聚合**](https://pandengyao.github.io/open-llm-notes/attention/#worked-example), **因果掩码与一行输出**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** How can the masked branch be tested instead of relying on a triangular picture?

**Answer.** Give a future position the highest score and check that only the visible exponentials enter the denominator and the two output coordinates.

**Where.** [**因果自注意力：Q、K 打分与 V 聚合**](../../src/content/topics/zh/attention.mdx) · **因果掩码与一行输出** and `#python-example`. Trace: `attention`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
