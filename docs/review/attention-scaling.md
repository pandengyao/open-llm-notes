# Scale versus shift at large logits · review record

Page: `src/content/topics/zh/attention-scaling.mdx`

## 2026-12-15 · Reader edition

**Question.** Can subtracting the maximum replace attention scaling?

**Answer.** The shift makes exponentiation safe while preserving every ratio. Dividing the shifted scores by two changes the peak probability.

**Where.** [**缩放点积注意力：分数方差与 Softmax 饱和**](https://pandengyao.github.io/open-llm-notes/attention-scaling/#worked-example), **减去最大值与缩放的差别**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

**Source checked on 2026-12-15:** [**Yang et al. (2022), Tensor Programs V, Definition 4.1**](https://arxiv.org/pdf/2203.03466).

## 2026-12-15 · Illustrated atlas

**Question.** Do a numerical shift and a scale change solve the same problem?

**Answer.** No. Compute four-dimensional dot products, divide by the square root of the head width and normalize relative to the maximum. The large raw logits test stability.

**Where.** [**缩放点积注意力：分数方差与 Softmax 饱和**](../../src/content/topics/zh/attention-scaling.mdx) · **减去最大值与缩放的差别** and `#python-example`. Trace: `attention-scaling`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
