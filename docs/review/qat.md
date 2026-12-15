# Small updates crossing a quantization threshold · review record

Page: `src/content/topics/zh/qat.mdx`

## 2026-12-15 · Reader edition

**Question.** Why retain a floating-point master copy?

**Answer.** Two individually small updates cross a rounding threshold together. The forward value and estimated gradient then both change.

**Where.** [**量化感知训练：伪量化与直通估计**](https://pandengyao.github.io/open-llm-notes/qat/#worked-example), **浮点更新如何跨过舍入边界**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Can a series of small updates eventually change a quantized value?

**Answer.** Follow the floating-point master parameter over several updates across a rounding boundary rather than applying the gradient to integer codes.

**Where.** [**量化感知训练：伪量化、直通估计与浮点更新**](../../src/content/topics/zh/qat.mdx) · **浮点更新如何跨过舍入边界** and `#python-example`. Trace: `qat`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
