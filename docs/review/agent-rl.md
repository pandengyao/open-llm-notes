# agent-rl · review record

Page: `src/content/topics/zh/agent-rl.mdx`

## 2026-12-15 · Illustrated atlas

**Question.** Should tool observations enter the policy loss or the discount clock?

**Answer.** Keep them in context, exclude them from sampled action costs and discount over three decisions. A terminal failure and a truncated rollout need different treatment.

**Where.** [**Agentic RL：多轮轨迹、动作掩码与延迟回报**](../../src/content/topics/zh/agent-rl.mdx) · **三次决策与两段工具返回** and `#python-example`. Trace: `agent-rl`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
