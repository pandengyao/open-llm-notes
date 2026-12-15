# Correlated columns and a changed rounding decision · review record

Page: `src/content/topics/zh/gptq.mdx`

## 2026-12-15 · Reader edition

**Question.** Can second-order compensation change a discrete choice?

**Answer.** Two correlated input channels move the remaining continuous weight across the rounding boundary. The matrix objective now explicitly sums squared residuals.

**Where.** [**GPTQ：逐列量化与二阶误差补偿**](https://pandengyao.github.io/open-llm-notes/gptq/#worked-example), **相关输入怎样改变下一次舍入**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Can compensation change the rounding of the next weight?

**Answer.** Test the correlated-input example and compare an embedded configuration with an external sidecar. Separate logical bit width from the integer storage word.

**Where.** [**GPTQ：逐列量化与二阶误差补偿**](../../src/content/topics/zh/gptq.mdx) · **相关输入怎样改变下一次舍入** and `#python-example`. Trace: `gptq`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
