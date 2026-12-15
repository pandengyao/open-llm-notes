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
