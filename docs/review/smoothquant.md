# Equal floating-point dot products, different quantized outputs · review record

Page: `src/content/topics/zh/smoothquant.mdx`

## 2026-12-15 · Reader edition

**Question.** Why can an equivalent floating-point transformation help?

**Answer.** Activation and weight ranges change together. Quantization changes the dot product from six to four before migration and restores six for this example only.

**Where.** [**SmoothQuant：激活离群值与通道尺度迁移**](https://pandengyao.github.io/open-llm-notes/smoothquant/#worked-example), **激活与权重的反向缩放**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
