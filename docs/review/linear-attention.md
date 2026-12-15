# Linear attention (Mamba-2, Gated DeltaNet, KDA) review record

Page: `src/content/topics/zh/linear-attention.mdx` (merged article; mapping in `src/data/articles.ts`)
Replaces: `mamba.mdx`, `gated-deltanet.mdx`, `kda.mdx` (deleted; their text is in git history). Old URLs `/mamba/`, `/gated-deltanet/`, `/kda/` redirect to `#mamba`, `#gated-deltanet`, `#kda`.
Status: Approved for release by the user on 2026-12-12 (“可以提交发布”). The family essence sentence stays pending review; approving the page did not mark it verified.

Second article of the attention-variant merge (plan: `.planning/attention-merge.md`, not in git), written with the pattern set by `sparse-compressed` (see `review/sparse-compressed.md`).

## Questions and resolutions

| # | Question | Answer | Where it landed | Status |
|---|---|---|---|---|
| 1 | In what order should the three be explained? | From attention, as the plan's default: drop softmax, get a fixed-size state $S = \sum v k^\top$, name its two defects (it never forgets, and non-orthogonal keys interfere with no way to overwrite), then add one ingredient at a time. Mamba-2 adds the gate, Gated DeltaNet adds the delta rule, KDA makes the gate per key dimension. Table 1 places all four rules in KDA's update formula. The article says plainly that Mamba-2 comes from the state-space line and that reading it as linear attention is the SSD paper's view (Dao, Gu 2024) | “从注意力到固定大小的状态”, table 1 | Resolved |
| 2 | Catalog order | The structure catalog listed Gated DeltaNet, KDA, Mamba-2. It now lists Mamba-2, Gated DeltaNet, KDA, matching the article's order (merged parts must be adjacent and in order in their family) | `catalog.ts` attention items and the `linear` subsection start | Resolved |
| 3 | Title | The plan's draft was “线性注意力与状态空间：Mamba-2、Gated DeltaNet 与 KDA”. At 375 px the h1 (keep-all, 28.8 px) fits 10 Chinese characters per line, and “线性注意力与状态空间：” is 11, so the browser started the second line with “：”. Changed to “线性注意力：Mamba-2、Gated DeltaNet 与 KDA”, which matches the sidebar subsection name. The state-space origin is in the opening paragraph and the Mamba-2 heading. Also fixed: titles no longer break after the hyphen of “Mamba-2” (`richTitle` keeps hyphenated Latin names whole; affects only page h1s, and among current titles also “N-gram” and “QK-Norm”) | Frontmatter title; `src/lib/rich.ts`; `Topic.astro` | Resolved |
| 4 | Sidebar label | “Mamba-2 · Gated DeltaNet · KDA” wrapped as “Mamba-2 · Gated / DeltaNet · KDA”. No-break spaces in `articles.ts` now keep each name whole: “Mamba-2 · / Gated DeltaNet · KDA” | `articles.ts` | Resolved |
| 5 | Length | MDX after the frontmatter, markup included: Mamba-2 6,151 + Gated DeltaNet 5,958 + KDA 5,151 = 17,260 characters. The merged body is 15,346 (−11%); the plan aimed at 11,000–12,000. What was merged or cut: three openings into one; the shared “压进一个矩阵” section, chunked training and the case for mixing in attention layers, each now told once; the Mamba selection table, now one sentence; the Mamba head-sharing ablation, now one sentence; the Gated DeltaNet ablation list, now one paragraph; the KDA one-gate formula, which now reuses the SSD expansion; the KDA in-section prediction; four of six closing predictions (the dropped ones repeat statements in the body); three model sections, now one table. What was added: table 1, and the models table with Qwen4-35B-A3B and Qwen3.8-Flash-Next state sizes. It is now the longest article on the site. Cutting more means dropping reviewed derivations or evidence; that is the user's call | Whole article | Open for discussion |
| 6 | Numbers | Every number taken from a paper is carried over unchanged from the three reviewed pages, with the same paper table and section references; in table 3 those references moved from the headers into the caption and the sentence above it. State sizes in table 4 come from `kv.ts` entries (config fields named there), in float32. Recomputed here: Qwen3.8-Flash-Next 36 × 48 × 128 × 128 × 4 B = 108 MiB; Qwen4-35B-A3B 30 × 32 × 128 × 128 × 4 B = 60 MiB; the other four match the old pages (144, 414, 136 and 384 MiB). The share of layers that keep per-token K, V (20%–26%) is computed from the layer counts in table 4 | Tables 1–4, models section | Resolved |
| 7 | Tables on phones | Table 1 scrolled at 375 px (356 vs 292 px). Its gate cells became “无 / 每头 1 个 / 每维 1 个” and its write cells “累加 / delta 规则”, with the abbreviations explained below the table; it now fits (292/292). Table 3's pinned first column was 239 px wide (“Kimi Linear（MLA 不加位置编码）”), which left about 50 px for the numbers. Row labels are now MLA / GDN-H / Kimi Linear（RoPE）/ Kimi Linear, the four structures are defined in the sentence above, and the paper table numbers moved out of the headers. In table 4, layer counts got their own column. Every scrolling table now shows at least one whole column beside the pinned one | Tables 1, 3, 4 | Resolved |

## Interaction checks

- [x] Desktop 1280 px: `/kda/`, `/mamba/` and `/linear-attention/#gated-deltanet` scroll to their sections and settle 80 px below the top in under a second; the sidebar highlights the article and the right outline highlights the section; no horizontal overflow
- [x] 375 px: no horizontal overflow; table 1 fits; tables 2–4 scroll with the column hint and a pinned first column; the strip shows the current section (“三种更新规则的…”, “用在哪些模型里”); the title wraps in three lines without a line starting with punctuation
- [x] Dark theme at 375 px: title, lead and essence block read correctly
- [x] Old URLs `/mamba/`, `/gated-deltanet/`, `/kda/` redirect to their sections (meta refresh, canonical, noindex)
- [x] Entry points: structure catalog cards in the new order linking to the anchors; model pages for Qwen3.8-27B, Kimi K3.1 Pro, GLM-5.3-Flash, Qwen4-35B-A3B and Nemotron 3 Ultra; the MLA and RadixAttention articles; the search index (one entry per component, each with its anchor); previous / next (DSA · CSA · HCA ← article → SwiGLU); related links (attention, KV cache)
- [x] Widgets MambaScan, DeltaWrite, DeltaCapacity and KdaDecay unchanged (no text changes, so no locale migration)
- [x] Type check 0 errors, tests 10/10, content checks (2 merged articles), 91 pages built, 0 broken references

## Open items

- [ ] The family essence sentence for `linear-attention` is new and pending review (only a human may mark it verified)
- [ ] Article length (item 5): decide whether to cut further
- [ ] Safari and Firefox not checked
- [ ] Widgets were not re-exercised at 375 px beyond page-level overflow; they are unchanged from the reviewed pages

## Change log

- 2026-12-12 First draft of the merged article; catalog reordered; old Mamba-2, Gated DeltaNet and KDA pages removed; page titles keep hyphenated names whole.
- 2026-12-12 User approved release; checks rerun before the commit (type check 0 errors, tests 10/10, content checks, 91 pages built, 0 broken references). Item 5 (length) and the open items below carry over to the next revision.

## 2026-12-15 · Reader edition

**Question.** Can updating a new key change what an old key reads?

**Answer.** After decay, a partial error correction moves the new-key read toward its target and leaks into a non-orthogonal old key.

**Where.** [**线性注意力与状态空间：衰减、写入和纠错**](https://pandengyao.github.io/open-llm-notes/linear-attention/#worked-example), **一次带衰减的纠错写入**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Can a write alter another lookup even with a fixed state size?

**Answer.** The two-dimensional update changes an overlapping direction. The code checks the retained state and readout separately.

**Where.** [**线性注意力与状态空间：衰减、写入和纠错**](../../src/content/topics/zh/linear-attention.mdx) · **一次带衰减的纠错写入** and `#python-example`. Trace: `linear-attention`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
