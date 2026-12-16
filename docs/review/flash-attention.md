# Rescale an earlier block after a maximum changes · review record

Page: `src/content/topics/zh/flash-attention.mdx`

## 2026-12-15 · Reader edition

**Question.** What happens when the second tile raises the maximum?

**Answer.** Both stored sums must be halved. The four values give the same result as a dense reduction, not a mean of the tile averages.

**Where.** [**FlashAttention：在线 Softmax 与显存读写**](https://pandengyao.github.io/open-llm-notes/flash-attention/#worked-example), **跨块更新最大值与加权和**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** What needs rescaling when the maximum rises in the second tile?

**Answer.** Both the exponential sum and the unnormalized value accumulator change basis. Compare the final division with the full-row weighted result.

**Where.** [**FlashAttention：在线 Softmax 与显存读写**](../../src/content/topics/zh/flash-attention.mdx) · **跨块更新最大值与加权和** and `#python-example`. Trace: `flash-attention`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Evidence and change over time

**Question.** How can a reader trace the block update to a kernel rather than the project homepage?

**Answer.** The source row and the kernel reading path point to the same pinned forward-loop excerpt. The link establishes the implementation, not a fresh GPU timing.

**Where.** `src/data/topic-evidence.ts` and `src/data/learning.ts`.

**Status: Open for discussion.** See the [**local verification record**](knowledge.md). Release approval and essence verification are separate.
