# Shifted training targets and the missing tail · review record

Page: `src/content/topics/zh/mtp.mdx`

## 2026-12-15 · Reader edition

**Question.** Which labels are still valid at the right boundary?

**Answer.** On a five-token sequence the next-token loss has four terms and the auxiliary loss three. Neither can cross a sample boundary.

**Where.** [**多 token 预测：训练目标与推理草稿**](https://pandengyao.github.io/open-llm-notes/mtp/#worked-example), **训练标签与序列尾部**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Which targets remain valid when predicting further ahead?

**Answer.** Shift two target streams on a finite sequence; each shift creates a different masked suffix rather than extra training labels.

**Where.** [**多 token 预测：训练目标与推理草稿**](../../src/content/topics/zh/mtp.mdx) · **训练标签与序列尾部** and `#python-example`. Trace: `mtp`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Profile-to-mechanism review

**Question.** Should a DSpark profile enter the sequential MTP reverse list?

**Answer.** No. Qwen and Inkling prediction layer counts also do not establish draft acceptance rates. A separate comparison explains why a next-token field alone cannot identify the actual draft path.

**Where.** `#draft-contrast`, the V4.1 related card and reverse lookup. See the [**per-card source ledger**](model-mechanisms.md).

**Status: Open for discussion.** Local evidence only. No release, article approval or essence verification. Earlier review items retain their status.
