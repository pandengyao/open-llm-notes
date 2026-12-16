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

## 2026-12-16 · Visual review

**Question.** How does the model marker fit between neighboring expert counts?

**Answer.** The V3 marker sits below the numeric stop on narrow tracks, so that 128, 256 and 512 do not overlap. The slider still uses the same seven stops.

**Where.** `MoeSparse.svelte`, its locale resource and the shared tick-note style.

**Status: Open for discussion.** Local review only; see the [**shared visual release**](home.md).
