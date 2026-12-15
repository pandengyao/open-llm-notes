# Cancellation on one axis, gain on the other · review record

Page: `src/content/topics/zh/residual.mdx`

## 2026-12-15 · Reader edition

**Question.** Does the identity path prevent all vanishing gradients?

**Answer.** One branch contribution cancels the identity gradient exactly on one axis and amplifies it on the other.

**Where.** [**残差连接：恒等路径与梯度传播**](https://pandengyao.github.io/open-llm-notes/residual/#worked-example), **恒等路径与梯度相消**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Is the identity contribution a guaranteed lower bound on gradient magnitude?

**Answer.** No. Explicitly add the direct and residual derivatives using one cancelling coordinate and one reinforcing coordinate.

**Where.** [**残差连接：恒等路径与梯度传播**](../../src/content/topics/zh/residual.mdx) · **恒等路径与梯度相消** and `#python-example`. Trace: `residual`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
