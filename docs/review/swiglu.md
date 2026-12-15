# Signed gates and projection budget · review record

Page: `src/content/topics/zh/swiglu.mdx`

## 2026-12-15 · Reader edition

**Question.** Does a negative gate switch a channel off?

**Answer.** Opposite gate logits yield two nonzero signed SiLU outputs. A negative up-projection reverses one sign before mixing.

**Where.** [**SwiGLU：双分支门控与 FFN 参数预算**](https://pandengyao.github.io/open-llm-notes/swiglu/#worked-example), **正负门值的逐通道作用**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** How do both branches affect the output sign?

**Answer.** Compute the sigmoid gate on positive and negative log values and multiply by different signed value coordinates before projection.

**Where.** [**SwiGLU：双分支门控与 FFN 参数预算**](../../src/content/topics/zh/swiglu.mdx) · **正负门值的逐通道作用** and `#python-example`. Trace: `swiglu`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
