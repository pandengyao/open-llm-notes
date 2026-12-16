# KV sharing and compression (MQA, GQA, MLA) review record

Page: `src/content/topics/zh/kv-sharing.mdx` (merged article; mapping in `src/data/articles.ts`)
Replaces: `mqa.mdx`, `gqa.mdx`, `mla.mdx` (deleted; their text is in git history). Old URLs `/mqa/`, `/gqa/`, `/mla/` redirect to `#mqa`, `#gqa`, `#mla`.
Status: Approved for release by the user on 2026-12-13 (“可以提交发布”). The family essence sentence stays pending review; approving the page did not mark it verified.

Third article of the attention-variant merge (plan: `.planning/attention-merge.md`, not in git), written with the pattern set by `sparse-compressed` and `linear-attention` (see their review records).

## Questions and resolutions

| # | Question | Answer | Where it landed | Status |
|---|---|---|---|---|
| 1 | In what order should the three be explained? | Problem first, then two routes. The opening gives DeepSeek-V3's 576 vs 32,768 numbers per token and layer (488 GiB vs 8.58 GiB at 128K) and names the two routes: share K, V between heads (MQA, GQA) or store a compressed vector (MLA). “生成时在等什么” shows with MqaBatch why the cache, not the weights, is what grows with batch size. Then MQA (the extreme), GQA (the general case, including why most models stop at several groups), MLA (compression and absorption), and one comparison section for all three. The catalog already listed MQA, GQA, MLA in this order | Section order; opening | Resolved |
| 2 | Plan said to fold GqaHeads into MqaBatch | Not done. The two widgets teach different things: MqaBatch varies the batch size at a fixed shape and shows where the weights stop being the bottleneck; GqaHeads varies the number of groups for Qwen3-0.6B. GqaHeads is also the `gqa-heads` experiment referenced from the learning paths (`learning.ts`), and folding would mean rewriting a reviewed widget and migrating its text to locale resources in the same change. Both stay, each in its own section | “生成时在等什么”, GQA section | Resolved |
| 3 | Title | “KV 共享与压缩：MQA、GQA 与 MLA”. At 375 px the h1 wraps as “KV 共享与压缩：” / “MQA、GQA 与 MLA”, with no line starting with punctuation (the run before the colon is 7 characters; see the lesson on titles). Sidebar label “MQA · GQA · MLA” | Frontmatter title; `articles.ts` | Resolved |
| 4 | Length | MDX after the frontmatter, markup included: MQA 4,114 + GQA 7,012 + MLA 5,861 = 16,987 characters. The merged body is 14,494 (−15%). What was merged or cut: three openings into one; the GQA page's own “生成时在等什么” section, folded into the shared one; the MQA page's “为什么后来多数模型选了 GQA” and the GQA page's “为什么是分组”, now one paragraph listing four reasons in the GQA section; the MLA page's “为什么是这个形式” and its list of alternatives, now the comparison section; three “用在哪些模型里” sections, now one; two predictions whose answers the body now states directly (MQA at 16 sequences, now the first bullet under MqaBatch; Shazeer's training step time, now in the paragraph after the bullets); the GQA page's closing question whether MLA is MQA, now answered in the body (“从计算上说这就是 MQA”). Predictions: 9 on the old pages, 7 here | Whole article | Open for discussion |
| 5 | Numbers | Every number from a paper is carried over unchanged from the three old pages with the same table and section references. Table 1 (Shazeer 2019 table 1) and table 3 (effects: Shazeer, Ainslie, Llama 2, DeepSeek-V2) come from the GQA page; table 2 (DeepSeek-V2 table 1 formulas, substituted with V3 dimensions) comes from the MLA page. Model counts in the models section were recounted from `src/data/models.ts`: 22 models, 12 with GQA layers (2–8 groups, Gemma 4 31B window layers 16), MQA in the DeepSeek-V4 family and ERNIE 5.5 Flash Preview, MLA in 8 | Tables 1–3, “用在哪些模型里” | Resolved |
| 6 | Tables on phones | Table 1 overflowed at 375 px (columns 94/144/198 px): its header became “头数 × 维度” and the MHA and MQA rows both read “8 × 128”; why MQA keeps 8 × 128 for q is now in the paragraph above the table. It now fits (107/93/92). Table 2's last header became “代入 V3，每层”; it still scrolls (102/131/189, visible width beside the pinned column 190), every column fits on its own. Table 3 (6 columns) scrolls with columns 144/144/75/56/63/88 and 148 px visible: each column fits | Tables 1–3 | Resolved |
| 7 | MqaBatch on phones | Found during the 375 px check; the defect was already on the live `/mqa/` page. The widget had fixed columns (9.5rem label, 5.5rem value; slider label and 4.2rem output) and no narrow layout, so below about 34rem the bars got zero width, the slider track about 50 px, and the ten tick labels and the axis labels collapsed onto each other. Added a container query following the pattern MlaCost on the same page already uses: below 34rem the slider track gets its own row, and each row label sits above its bar. The slider part later moved into the shared slider rule in `global.css` (see `review/widget-phone-audit.md`, “Fixes”); the chart rows keep MqaBatch's own rule. CSS only; text, data and desktop layout are unchanged. Checked at 375, 560, 768 and 1280 px, default state (8 sequences) and the edge state (512 sequences, MHA does not fit), light and dark | `src/components/widgets/MqaBatch.svelte` style block | Resolved |
| 8 | Locale migration for MqaBatch | AGENTS.md asks that a figure's text move to locale resources when the figure is modified. This change only adds a narrow-screen style block; the text was not touched, following the precedent of the FlashOnlineSoftmax layout fix in 45c2e31. The widget's Chinese strings stay inline until its next content change | Not in the article | Open for discussion |
| 9 | Relation text | The gqa → mqa relation said “GQA 页讲了为什么多数模型没选它”; there is no GQA page any more. Now “为什么多数模型没选它，见 GQA 一节” | `src/data/parts.ts` | Resolved |

## Interaction checks

- [x] Desktop 1280 px: `/mla/` redirects to `/kv-sharing/#mla` and the section settles 84 px below the top; the sidebar shows “MQA · GQA · MLA” as current; previous / next: MHA ← article → SWA; no horizontal overflow
- [x] 375 px: no page overflow; title in two lines; tables as in item 6; GqaHeads, GqaMerge and MlaCost render (GqaHeads' head diagram scrolls inside its own viewport, as designed); MqaBatch after the fix in item 7
- [x] MqaBatch default state (8 sequences) and edge state (512 sequences) at 375 px; 560 and 768 px; desktop layout unchanged (columns 152/393/88 px at 1280)
- [x] Dark theme at 375 px: MqaBatch bars, legend and readout
- [x] Old URLs `/mqa/`, `/gqa/`, `/mla/` redirect to their sections (meta refresh, canonical, noindex)
- [x] Entry points in the built site: 37 links to the article, 31 to `#gqa`, 28 to `#mla`, 11 to `#mqa`, 12 to `#gqa-connection`, 2 to `#experiment-mla-cost`, 1 to `#experiment-gqa-heads`; no remaining links to `/mqa/`, `/gqa/` or `/mla/`
- [x] Type check 0 errors and 0 warnings (1 unrelated hint in `contribute.astro`), tests 10/10, content checks (3 merged articles, 41 articles), 92 pages built, 0 broken references

## Open items

- [ ] The family essence sentence for `kv-sharing` is new and pending review (only a human may mark it verified)
- [ ] Article length (item 4): decide whether to cut further
- [ ] MqaBatch text still inline in Chinese (item 8)
- [ ] Safari and Firefox not checked
- [ ] The other widgets on this page were checked at 375 px by screenshot and overflow measurement, not by exercising every control

## Change log

- 2026-12-12 First draft of the merged article; old MQA, GQA and MLA pages removed; MqaBatch gets a narrow-screen layout; relation text in `parts.ts` updated.

## 2026-12-15 · Reader edition

**Question.** Does sharing KV force the outputs to coincide? Can MLA avoid reconstruction?

**Answer.** Four queries read two KV groups with distinct probabilities. A separate non-square projection yields the same two scores before and after absorption; positional keys remain separate.

**Where.** [**MQA、GQA 与 MLA：共享 KV 头还是压缩表示**](https://pandengyao.github.io/open-llm-notes/kv-sharing/#worked-example), **同组查询头的不同输出**; **MLA 的投影吸收** · [MLA](https://pandengyao.github.io/open-llm-notes/kv-sharing/#mla-example). See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** How do we distinguish sharing from low-rank compression in code and in a real checkpoint?

**Answer.** Four query heads use two different value groups; an independent non-square projection checks absorption. Compare the MLA branch dimensions and scale grid with the DeepSeek-V3 source and header.

**Where.** [**MQA、GQA 与 MLA：键值共享与潜表示压缩**](../../src/content/topics/zh/kv-sharing.mdx) · **同组查询头的不同输出** and `#python-example`. Trace: `kv-sharing` · `mla-example`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Visual review

**Question.** Can a short MQA batch slider keep its range and a readable memory axis?

**Answer.** All ten batch sizes are selectable. On the shortest tracks the intermediate stops are ticks rather than touching three-digit strings. The output reports the exact selection and the memory axis no longer stacks its endpoint or GB vertically.

**Where.** `MqaBatch.svelte` and the gallery regression in `scripts/check-reading.py`.

**Status: Open for discussion.** Local review only; see the [**shared visual release**](home.md).
