# Knowledge system · review record

**2026-12-16 · Open for discussion (TODO: human release approval).** This is the review record for the shared evidence UI, knowledge index and learning-path entries. It does not approve an article, an interpretation or a deployment. The independently archived visual pass precedes this change. **[Decision record and priorities](../knowledge-system.md)**.

## Are the three lenses new subjects?

**Answer.** No. One investigation follows a question through existing anchors. It can cross articles, disciplines and implementations without changing canonical routes. A prerequisite is a recommended reading constraint, not an assertion of historical descent. Model reading links can point to a comparable mechanism, not only a literal class name.

**Where.** `src/data/investigations.ts`, `src/data/parts.ts`, `src/pages/paths/`, `src/layouts/`, `RelatedTopics.astro` and the Qwen4 model profile. **Status: Open for discussion.** Retain the eight learning paths and five article merges. No additional component page or translation was generated.

## How can a reader challenge an individual statement?

**Answer.** Each evidence row exposes a stable-within-source URL. Opening it expands the panel. The correction link includes the exact claim, page title and fragment without submitting anything. The static `knowledge.json` resolves the same rows, SHA-pinned files, article metadata, experiment anchors and relation reasons. Teaching assumptions are marked separately. The index is not a transcript of all citations or a proof of validity.

**Where.** `src/data/topic-evidence.ts`, `src/lib/evidence.ts`, `src/pages/knowledge.json.ts`, `TopicEvidence.astro`, `contribute.astro` and `scripts/check-pages.py`. **Status: Open for discussion.** A follow-up version alias policy is still needed if citations must survive changes of source URL.

## What did the review actually verify?

**Local production build.** 57 Node tests, full execution of 55 MDX Python examples with the optional CPU example enabled, 194 files checked without Astro diagnostics, 108 HTML pages and no broken internal references in the built pages or knowledge index. No test was dropped. Ordinary `npm test` compiles the PyTorch example rather than running it. No CI or Pages deployment was triggered.

**Source checks on 2026-12-16.** The 67 distinct arXiv abstract pages linked by the scoped notes were retrieved and titles and first authors checked as metadata, not as a replication of each result. Technical reading included the Qwen2.5-VL and Qwen3-VL reports, DeepSeekMath, official pinned model configs and implementation files. The upstream checker matched all 27 local JSON snapshots on 10 checkpoints. A second check verified three dimensions on 22 pinned model profiles. The no-weight replay matched 23 source records and 11 saved Python outputs; five shards were read only for their length prefixes and header metadata. The eight screenshot digests and 115 tensor descriptors were checked. Two new crops were taken from the original Hugging Face browser pages and their displayed lines compared to the raw files. Historical measurements needing weights were not rerun.

**Browser checks.** Chrome local preview, 320, 375, 390, 768, 1024 and 1440 CSS pixels in light and dark mode. Both final sweeps checked 93 non-redirect pages across 1,116 default states each. The reader test covered both indexes, all 52 title lookups, 20 extra queries, figure bounds, the tokenizer worker, original files and excerpts, the selected KV model, both image sizes, the three scoring states, keyboard input, reset, deep links, correction URL parameters and seven legacy bookmarks. A separate walk visited all 107 individual evidence anchors across the 52 pages, compared their visible claim and target with the index and the prefilled correction fields, and followed all 12 investigation links. No browser error or HTTP failure in these local checks. This does not claim Safari, Firefox, physical-device or production-site validation.

**Repairs.** Two Transformers paths returned HTTP 404 at the older common pin (Qwen4 MoE and Ergo); three other models worked at that revision, so only the affected paths use the newer revision. A short revision of the attention export script also returned 404; the replacement matched the local script byte for byte. The new visual checks exposed a wrapped fixed-size legend, transient color mixing when a reward changed sign, and stale reset feedback after a second selection. Corrected and rechecked. No model ranking, training weights or publication statuses changed.

**Pending verification.** No GPU benchmark, end-to-end policy training, comparison of model answer quality or public deployment. A future release requires explicit approval and another build and review under `AGENTS.md`.
