# Per-layer bytes and incremental decode reads · review record

Page: `src/content/topics/zh/kv-cache.mdx`

## 2026-12-15 · Reader edition

**Question.** Are bytes appended equal to bytes accessed?

**Answer.** An additional position adds 64 bytes to a two-layer cache but the query depends on 256 logical bytes, not necessarily the same amount of HBM traffic.

**Where.** [**KV cache：因果复用与显存开销**](https://pandengyao.github.io/open-llm-notes/kv-cache/#worked-example), **追加一个位置的字节账**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Can an incorrect shape still give the correct memory total?

**Answer.** Yes. Incorrectly doubling the number of KV heads and halving their width cancels out. Check shape and byte counts independently, distinguishing the post-trained checkpoint from Base.

**Where.** [**KV cache：因果复用与逐层存储开销**](../../src/content/topics/zh/kv-cache.mdx) · **追加一个位置的字节账** and `#python-example`. Trace: `kv-cache`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Visual review

**Question.** Can the calculator show the final context tick, the GPU marker and the selected model without clipping?

**Answer.** The model picker now gives the extra selection and the all-models button their own aligned slots. Tick density follows the usable track width. Values and their memory units stay together; the keyboard ring encloses the labels. The chart still distinguishes cached keys from values, independently of the systems accent.

**Where.** `KvCalc.svelte`, `ModelPicker.svelte`, `TraceFigure.astro` and the shared slider styles.

**Status: Open for discussion.** Local review only; see the [**shared visual release**](home.md).

## 2026-12-16 · Evidence and change over time

**Question.** Does the selection budget cap retained KV?

**Answer.** No. At a complete-block boundary the selected count can fall while the K/V and index payload grows. The calculator now labels its long-run average, keeps its fixed-state legend readable and links to the correct Transformers revision for Qwen4 and Ergo.

**Where.** `#qsa-cache`, `src/data/kv.ts`, `KvCalc.svelte` and `scripts/tests/knowledge.test.mjs`.

**Status: Open for discussion.** See the [**local verification record**](knowledge.md). Release approval and essence verification are separate.

## 2026-12-16 · Profile-to-mechanism review

**Question.** Does a selection budget cap retained KV or count the keys stored for the index?

**Answer.** No. Qwen4 selection drops from 2,051 to 2,048 as a group closes, while the counted payload grows by 23,040 bytes. GLM-5.3-Flash and Qwen3.8-Flash-Next had per-token index charges; their separately inspected implementations store one completed summary per four effective positions. GLM pools with learned weights. MiniMax keeps one index key per position; CSA2 has four global writers and separate local rings. Calculations are logical, not reserved memory or traffic.

**Where.** `#qsa-cache`, `kv.ts`, `model-readings.test.mjs` and the profile sources. Earlier cache, QSA and deployment questions stay open. See the [**per-card source ledger**](model-mechanisms.md).

**Status: Open for discussion.** Local evidence only. No release, article approval or essence verification. Earlier review items retain their status.

## 2026-12-16 · White paper and technical colors

**Question.** Can the systems accent turn the QSA tail into an ordinary selected block?

**Answer.** No. A single plate resolves the semantic group state in both placements. The separate KV trace now gives a column an explicit key, value or total role instead of styling the first two SVG text nodes. Only column roles changed; all numbers and cache formulas are unchanged.

**Where.** `TraceFigure.astro`, `traces.ts` and `plates.ts`. This does not close the earlier cache, QSA or deployment reviews.

**Status: Open for discussion.** Local visual evidence only, pending human review. Prior content, approval and release statuses are unchanged.
