# An outlier with global and group scales · review record

Page: `src/content/topics/zh/quantization.mdx`

## 2026-12-15 · Reader edition

**Question.** What does an extra scale buy in an outlier group?

**Answer.** Splitting the group isolates the large weight and reduces total absolute error, but the second group is still lossy.

**Where.** [**低比特量化：分组尺度与舍入误差**](https://pandengyao.github.io/open-llm-notes/quantization/#worked-example), **离群值怎样改变邻近权重**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Does four-bit storage determine the compute type or the file container?

**Answer.** No. Compare grouped error with an outlier and inspect a BitsAndBytes config and the GGUF quantizer recipe. Only GGUF filenames and source were used.

**Where.** [**低比特量化：分组尺度与舍入误差**](../../src/content/topics/zh/quantization.mdx) · **离群值怎样改变邻近权重** and `#python-example`. Trace: `quantization`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
