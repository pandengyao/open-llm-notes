# Both probabilities fall while preference improves · review record

Page: `src/content/topics/zh/dpo.mdx`

## 2026-12-15 · Reader edition

**Question.** Can both likelihoods fall while preference improves?

**Answer.** Yes. The preferred-to-rejected odds increase from two to three even as probability mass moves to other answers.

**Where.** [**DPO：偏好对与参考策略的对数概率比**](https://pandengyao.github.io/open-llm-notes/dpo/#worked-example), Training flow and **两个概率同时下降的偏好对**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

**Source checked on 2026-12-15:** [**Rafailov et al. (2023), Direct Preference Optimization, §§3–4**](https://arxiv.org/pdf/2305.18290).

**Live review, 2026-12-15.** Could the full stop after the policy symbol start a line in **从奖励到对数概率比**? Yes, at 1440 px. The [**shared equation fix**](reader-edition.md#live-review-and-corrective-pass) keeps the symbol and closing punctuation on the same line without editing the objective. **Status: Resolved.**

## 2026-12-15 · Illustrated atlas

**Question.** Can both response probabilities fall while the preference improves?

**Answer.** Hold a third outcome in the normalization and compare relative odds with the fixed reference; an absolute probability increase is not necessary.

**Where.** [**DPO：偏好对与参考策略的对数概率比**](../../src/content/topics/zh/dpo.mdx) · **两个概率同时下降的偏好对** and `#python-example`. Trace: `dpo`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
