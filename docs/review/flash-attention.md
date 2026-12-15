# Rescale an earlier block after a maximum changes · review record

Page: `src/content/topics/zh/flash-attention.mdx`

## 2026-12-15 · Reader edition

**Question.** What happens when the second tile raises the maximum?

**Answer.** Both stored sums must be halved. The four values give the same result as a dense reduction, not a mean of the tile averages.

**Where.** [**FlashAttention：在线 Softmax 与显存读写**](https://pandengyao.github.io/open-llm-notes/flash-attention/#worked-example), **跨块更新最大值与加权和**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
