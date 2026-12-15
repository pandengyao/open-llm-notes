# Small updates crossing a quantization threshold · review record

Page: `src/content/topics/zh/qat.mdx`

## 2026-12-15 · Reader edition

**Question.** Why retain a floating-point master copy?

**Answer.** Two individually small updates cross a rounding threshold together. The forward value and estimated gradient then both change.

**Where.** [**量化感知训练：伪量化与直通估计**](https://pandengyao.github.io/open-llm-notes/qat/#worked-example), **浮点更新如何跨过舍入边界**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
