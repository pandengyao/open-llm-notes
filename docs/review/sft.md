# Shifted labels, response mask and gradient path · review record

Page: `src/content/topics/zh/sft.mdx`

## 2026-12-15 · Reader edition

**Question.** Which position predicts the first assistant token?

**Answer.** The last prompt logit predicts it. The example shifts the target mask and includes EOS in exactly three supervised terms.

**Where.** [**监督微调：因果移位与回答损失掩码**](https://pandengyao.github.io/open-llm-notes/sft/#worked-example), Training flow and **首个回答由哪个位置预测**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

**Source checked on 2026-12-15:** [**Hugging Face TRL, SFTTrainer: completion-only and assistant-only loss**](https://huggingface.co/docs/trl/sft_trainer).
