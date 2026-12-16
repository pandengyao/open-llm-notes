# Mixed rewards, clipping and the zero-variance case · review record

Page: `src/content/topics/zh/grpo.mdx`

## 2026-12-15 · Reader edition

**Question.** Which changes does clipping stop rewarding?

**Answer.** Four rewards test both signs of the advantage and both directions of ratio change. A constant-reward group separately tests the zero-signal limit.

**Where.** [**GRPO：组内优势估计与策略裁剪**](https://pandengyao.github.io/open-llm-notes/grpo/#worked-example), Training flow and **一组四份回答的优势与裁剪**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

**Source checked on 2026-12-15:** [**Shao et al. (2024), DeepSeekMath, §4.1 and §4.1.2**](https://arxiv.org/pdf/2402.03300).

## 2026-12-15 · Illustrated atlas

**Question.** What remains when all group rewards tie?

**Answer.** With the stated zero-variance convention the group supplies no reward gradient. Four distinct rewards separately exercise both clipping directions and both adverse updates.

**Where.** [**GRPO：组内优势估计与策略裁剪**](../../src/content/topics/zh/grpo.mdx) · **一组四份回答的优势与裁剪** and `#python-example`. Trace: `grpo`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Evidence and change over time

**Question.** Should a missing verification result be treated as a zero?

**Answer.** The two pinned TRL aggregation branches disagree. With the same first three rewards the advantage of the second response changes. The new control, CPU replay and regression test separate a zero, a missing score and the constant group. Clearing reset feedback immediately prevents a stale acknowledgement after a change.

**Where.** `#trl-scale`, `#experiment-grpo-missing`, `GroupScale.svelte` and `scripts/observations/group_scale.py`.

**Status: Open for discussion.** See the [**local verification record**](knowledge.md). Release approval and essence verification are separate.
