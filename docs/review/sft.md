# Shifted labels, response mask and gradient path · review record

Page: `src/content/topics/zh/sft.mdx`

## 2026-12-15 · Reader edition

**Question.** Which position predicts the first assistant token?

**Answer.** The last prompt logit predicts it. The example shifts the target mask and includes EOS in exactly three supervised terms.

**Where.** [**监督微调：因果移位与回答损失掩码**](https://pandengyao.github.io/open-llm-notes/sft/#worked-example), Training flow and **首个回答由哪个位置预测**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

**Source checked on 2026-12-15:** [**Hugging Face TRL, SFTTrainer: completion-only and assistant-only loss**](https://huggingface.co/docs/trl/sft_trainer).

## 2026-12-15 · Illustrated atlas

**Question.** Does an answer mask control which parameters are trainable?

**Answer.** No. Verify the shifted cross-entropy separately from the low-rank update and distinguish QLoRA’s frozen quantized base from the trainable factors.

**Where.** [**监督微调：回答掩码与低秩参数更新**](../../src/content/topics/zh/sft.mdx) · **首个回答由哪个位置预测** and `#python-example`. Trace: `sft`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Evidence and change over time

**Question.** Is completion-only loss the same as assistant-only loss?

**Answer.** No. The former depends on a prompt/completion boundary; the latter on a conversational role mask. Cite the configuration declarations at their exact TRL revision, not just moving documentation.

**Where.** `src/content/topics/zh/sft.mdx` and `src/data/topic-evidence.ts`.

**Status: Open for discussion.** See the [**local verification record**](knowledge.md). Release approval and essence verification are separate.
