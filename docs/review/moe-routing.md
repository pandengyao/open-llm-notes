# Selection bias without reweighting · review record

Page: `src/content/topics/zh/moe-routing.mdx`

## 2026-12-15 · Reader edition

**Question.** Does the selection bias also enter the mixture?

**Answer.** Adding bias changes membership, not the original scores used to mix the selected outputs in the illustrated router.

**Where.** [**MoE 路由：专家选择偏置与负载均衡**](https://pandengyao.github.io/open-llm-notes/moe-routing/#worked-example), **偏置改变集合，不直接改变混合比例**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Should load-balancing bias enter the final mixture weights?

**Answer.** The compared rule selects with adjusted affinities and normalizes the original selected scores. The toy bias changes the selected set.

**Where.** [**MoE 路由：专家选择偏置与负载均衡**](../../src/content/topics/zh/moe-routing.mdx) · **偏置改变集合，不直接改变混合比例** and `#python-example`. Trace: `moe-routing`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
