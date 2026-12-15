# ppo-gae · review record

Page: `src/content/topics/zh/ppo-gae.mdx`

## 2026-12-15 · Illustrated atlas

**Question.** Does clipping replace every ratio by its nearest boundary?

**Answer.** No. Compute three TD residuals, bootstrap the value targets and compare the sign-dependent surrogate at ratios outside both boundaries.

**Where.** [**PPO 与 GAE：价值自举、优势递推与策略裁剪**](../../src/content/topics/zh/ppo-gae.mdx) · **三步回报、两种裁剪方向** and `#python-example`. Trace: `ppo-gae`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
