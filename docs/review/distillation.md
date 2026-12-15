# Same argmax, opposite tail probabilities · review record

Page: `src/content/topics/zh/distillation.mdx`

## 2026-12-15 · Reader edition

**Question.** Does matching the preferred token suffice?

**Answer.** Equal top probabilities hide reversed tails. The KL gradient moves the two tail logits in opposite directions after temperature softening.

**Where.** [**知识蒸馏：温度软化与分布匹配**](https://pandengyao.github.io/open-llm-notes/distillation/#worked-example), Training flow and **首选相同，尾部排序相反**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

**Source checked on 2026-12-15:** [**Hinton, Vinyals & Dean (2015), Distilling the Knowledge in a Neural Network, §2**](https://arxiv.org/pdf/1503.02531).

## 2026-12-15 · Illustrated atlas

**Question.** Can a common best token conceal a learning signal?

**Answer.** Compare softened distributions with reversed lower-ranked probabilities and the resulting nonzero logit gradient.

**Where.** [**知识蒸馏：温度软化与分布匹配**](../../src/content/topics/zh/distillation.mdx) · **首选相同，尾部排序相反** and `#python-example`. Trace: `distillation`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
