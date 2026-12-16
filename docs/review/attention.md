# Causal mask and a weighted value row · review record

Page: `src/content/topics/zh/attention.mdx`

## 2026-12-15 · Reader edition

**Question.** Is masking after Softmax equivalent?

**Answer.** Zeroing the future without renormalizing keeps the wrong denominator. The row example also distinguishes symmetry of the raw score from that of its probabilities.

**Where.** [**因果自注意力：Q、K 打分与 V 聚合**](https://pandengyao.github.io/open-llm-notes/attention/#worked-example), **因果掩码与一行输出**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** How can the masked branch be tested instead of relying on a triangular picture?

**Answer.** Give a future position the highest score and check that only the visible exponentials enter the denominator and the two output coordinates.

**Where.** [**因果自注意力：Q、K 打分与 V 聚合**](../../src/content/topics/zh/attention.mdx) · **因果掩码与一行输出** and `#python-example`. Trace: `attention`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Visual review

**Question.** Can readers tell a change of key from a change of value across the preview and the live controls?

**Answer.** The key uses orange, the value uses green, and attention weights have a separate scale. In the local experiment, rotating the key raised the displayed weight from 3.3% to 48.7%. Changing only the value left that weight at 48.7% and moved the displayed output from 3.9 to 7.8. The reset restored both controls.

**Where.** `AttnRoles.svelte`, `AttnQkv.svelte`, `src/figures/parts.ts` and the shared color tokens.

**Status: Open for discussion.** Local review only; see the [**shared visual release**](home.md).

## 2026-12-16 · Evidence and change over time

**Question.** Can the archived projection comparison still be traced to its export script?

**Answer.** Replaced an unavailable short revision with the full revision of a byte-identical script. This does not assert that the weight-dependent experiment was rerun.

**Where.** `src/data/topic-evidence.ts`.

**Status: Open for discussion.** See the [**local verification record**](knowledge.md). Release approval and essence verification are separate.
