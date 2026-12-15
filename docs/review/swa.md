# Two-hop reach under a causal band mask · review record

Page: `src/content/topics/zh/swa.mdx`

## 2026-12-15 · Reader edition

**Question.** How far does a window reach in two layers?

**Answer.** A width-three window includes its own position. Two backward hops reach five distinct positions, not six, and do not guarantee strong influence.

**Where.** [**滑动窗口注意力：局部掩码与跨层感受野**](https://pandengyao.github.io/open-llm-notes/swa/#worked-example), **跨两层的最远可达位置**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Does a local window bound the full multi-layer receptive field?

**Answer.** No. Track reachable positions through two layers instead of counting the last attention row alone.

**Where.** [**滑动窗口注意力：局部掩码与跨层感受野**](../../src/content/topics/zh/swa.mdx) · **跨两层的最远可达位置** and `#python-example`. Trace: `swa`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
