# Row versus doubly stochastic mixing · review record

Page: `src/content/topics/zh/hyper-connections.mdx`

## 2026-12-15 · Reader edition

**Question.** Is row normalization enough to control the Euclidean norm?

**Answer.** The row-stochastic map increases squared norm to 14.6; the doubly stochastic map lowers it to 8.5. The proof covers only the mixing path.

**Where.** [**多路残差连接：双随机混合与信号增益**](https://pandengyao.github.io/open-llm-notes/hyper-connections/#worked-example), **行归一化与列约束**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** What does row normalization alone fail to control?

**Answer.** Compare the same two residual streams under different mixing matrices; their column sums and output norms differ.

**Where.** [**多路残差连接：双随机混合与信号增益**](../../src/content/topics/zh/hyper-connections.mdx) · **行归一化与列约束** and `#python-example`. Trace: `hyper-connections`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Profile-to-mechanism review

**Question.** Do four streams imply the same mixing rule?

**Answer.** No. Qwen gated residuals use data-dependent read and write gates; the mHC tutorial’s doubly stochastic matrix is not the mechanism to draw here. The two Qwen forward paths were checked separately.

**Where.** `#gated-residual`, variant metadata and the gate plate. See the [**per-card source ledger**](model-mechanisms.md).

**Status: Open for discussion.** Local evidence only. No release, article approval or essence verification. Earlier review items retain their status.

## 2026-12-16 · White paper and technical colors

**Question.** Does a matrix need the same ink cutoff as the MHA heatmap?

**Answer.** It mixes against a different base. Use the same contrast selection but calibrate the surface fallback independently. Negative and flagged cells retain their specific treatment. Values, chart data and constraints did not change. Checked the first, middle and last slider states in all three modes at 1440 and 320 CSS pixels in light and dark.

**Where.** `HcGain.svelte` and shared heat-cell tokens.

**Status: Open for discussion.** Local visual evidence only, pending human review. Prior content, approval and release statuses are unchanged.
