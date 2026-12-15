# Top-two routing, load and weighted output · review record

Page: `src/content/topics/zh/moe.mdx`

## 2026-12-15 · Reader edition

**Question.** Does an equal number of calls per token balance the experts?

**Answer.** Three tokens each select two experts, yet one expert receives three assignments while every other expert gets one.

**Where.** [**混合专家模型：稀疏激活与参数容量**](https://pandengyao.github.io/open-llm-notes/moe/#worked-example), **从逐 token 路由到专家负载**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Does sparse execution imply that only selected experts exist in storage?

**Answer.** No. Count routed expert IDs at the dense-to-sparse boundary in the DeepSeek-V3 index, separately from the per-token top-k and the toy load distribution.

**Where.** [**MoE：稀疏激活与专家容量**](../../src/content/topics/zh/moe.mdx) · **从逐 token 路由到专家负载** and `#python-example`. Trace: `moe`; upstream replay: `scripts/observations/experts.py`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
