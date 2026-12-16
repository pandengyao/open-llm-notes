# Sparse and compressed attention (DSA, CSA, HCA) review record

Page: `src/content/topics/zh/sparse-compressed.mdx` (merged article; mapping in `src/data/articles.ts`)
Replaces: `dsa.mdx`, `csa.mdx`, `hca.mdx` (deleted; their text is in git history). Old URLs `/dsa/`, `/csa/`, `/hca/` redirect to `#dsa`, `#csa`, `#hca`.
Status: Approved for release by the user on 2026-12-12 (“可以提交发布”). The family essence sentence stays pending review; approving the page did not mark it verified.

This is the pilot of the attention-variant merge (plan: `.planning/attention-merge.md`, not in git). It sets the pattern for the linear-attention and KV-sharing articles, so questions about the pattern itself belong here too.

## Questions and resolutions

| # | Question | Answer | Where it landed | Status |
|---|---|---|---|---|
| 1 | Merge DSA, CSA and HCA into one article? | Yes. The three are one DeepSeek lineage (V3.2 → V4), and two of the three page questions only made sense across pages (“DSA 已经只挑 2048 个，为什么还要先压缩”, “为什么要和 CSA 交替排”). HCA does not select, so as a separate page under “稀疏注意力” it was mislabelled; in one article it is “压缩但全看” | Whole article; sidebar entry “DSA · CSA · HCA” | Resolved |
| 2 | How do model pages, cards, search and the home diagram keep pointing at each mechanism? | Components stay the unit of data (`parts.ts`, layer patterns, KV accounting, essences, gists, tones, thumbnails). `articles.ts` maps each covered component to the article; every link goes through `pathOf()` and points at `<article>/#<component id>`. A rehype step (`src/lib/rehype-part-anchors.mjs`) gives the section heading that starts with the component name the component id as its anchor | `articles.ts`, `pathOf()` used by PartLink, RelatedTopics, PartCard, QuestionList, Connection, SectionPage, home, ModelDiagram, model and path pages, search | Resolved |
| 3 | What happens to the old URLs? | `/dsa/`, `/csa/`, `/hca/` are redirect pages: meta refresh plus `location.replace` to the section, canonical pointing at the article, `noindex`, and a plain link with the article title. GitHub Pages cannot send a 301. An old link that carried its own heading anchor (`/csa/#为什么是这个形式`) lands on `#csa`, not on that heading, because the old headings no longer exist | `MovedPage.astro`, `[...slug].astro` | Resolved |
| 4 | Where do the essence sentences go? | The article has its own family sentence at the top (`essence['sparse-compressed']`, new, pending review). Each section opens with its component's sentence from `essence.ts`, unchanged (`<PartEssence id>`), so a reader who lands on `#csa` from a model page reads it first | Top of the page and the start of each section | Resolved (family sentence pending review) |
| 5 | Length | MDX after the frontmatter, markup included: DSA 3,812 + CSA 5,109 + HCA 4,629 = 13,550 characters; the merged body is 12,293 (−9%). Counting only non-whitespace prose (imports dropped) gives 11,138 → 10,326. The plan aimed at 9,000–10,000. What was cut: one opening question per page, the CSA prediction (its point is made by the CsaCost text and table 2), the DSA cost-by-length table (folded into one sentence), the DSA alternatives list (one paragraph), two closing sentences that repeated the page question, and three “用在哪些模型里” sections merged into one. What was added: the two-reductions section with table 1 and the four-way cost table. It is now the second-longest article after FlashAttention (10,714); a further cut needs a decision on which reviewed material to drop | Whole article | Open for discussion |
| 6 | Numbers in the merged comparison table | Recomputed with `scripts/sparse-compressed/compare.py`, which reuses the functions of `scripts/csa/csa_cost.py` and `scripts/hca/hca_cost.py` (same basis: one layer, one generation step, context-dependent multiply-adds; BF16 cache per layer). Every number also printed on the old pages matches (DSA 13.8 / 89.6 亿, CSA 4.2 / 23.2 亿, HCA 1.5 / 10.9 亿, caches 176 MiB, 1.38 GiB, 40 MiB, 320 MiB). New in this table: the V3 MLA baseline at the same basis (1,460.5 亿, 1.12 GiB per layer at 1M) and the HCA per-layer cache (8.1 MiB) | Table 2 and the notes below it | Resolved |
| 7 | Table 1 (the 2×2 of select / compress) scrolled sideways at 375 px | Cells shortened to the method names; the compression ratios and k moved into the paragraph below. It now fits at 375 px without scrolling | Table 1 | Resolved |

## Interaction checks

- [x] Desktop 1280 px: section anchors land below the header (`#dsa` at 87 px, `#csa` at 80 px after the redirect); TOC and sidebar highlight the current section and the article
- [x] 375 px: no horizontal overflow; table 1 fits; table 2 (6 columns) pins its first column and shows “左右滑动查看全部 6 列”; table 3 scrolls with a hint; the strip shows the current section (“三种做法的代价…”, “HCA：压得更狠…”)
- [x] Dark theme at 375 px: section essences and body text read correctly
- [x] Old URLs `/dsa/`, `/csa/`, `/hca/` redirect to their sections; the fallback page names the article
- [x] Entry points: structure overview cards (all three marked written), home diagram, DeepSeek-V3.2 and V4-Pro model pages, questions page, MLA and SWA articles, search (“压缩” lists the article first and CSA → `#csa`), previous / next (SWA ← article → Gated DeltaNet)
- [x] Widgets DsaPick, CsaCost, CsaBlocks, HcaRatio render unchanged (no text changes, so no locale migration)
- [x] Content check catches a missing section heading, a missing `<PartEssence>` and a leftover `dsa.mdx`
- [x] Build before and after the infrastructure, with no article in `articles.ts`, matched page for page (only the order of two scoped style blocks on the home page differed)

## Open items

- [ ] The family essence sentence for `sparse-compressed` is new and pending review (only a human may mark it verified)
- [ ] Article length (item 5): decide whether to cut further
- [ ] Safari and Firefox not checked
- [ ] The dev server running on port 4321 (started outside this session) still renders the old heading ids until it is restarted; the build and `astro preview` are correct
- [ ] Redirect pages load the site's CSS bundle because they share the `[...slug].astro` route; harmless, could move to their own route if it matters

## Change log

- 2026-12-12 First draft of the merged article; infrastructure for merged articles (`articles.ts`, `pathOf()`, anchors, redirects, sidebar by article, content and link checks); old DSA, CSA and HCA pages removed.
- 2026-12-12 User approved release; checks rerun before the commit (type check 0 errors, tests 10/10, content checks, 90 pages built, 0 broken references). Item 5 (length) and the open items below carry over to the next revision.

## 2026-12-15 · Reader edition

**Question.** Do selection and compression commute?

**Answer.** The highest single score lies in the first block, whereas the highest mean lies in the second. This is an ordering counterexample, not a reproduction of a learned index.

**Where.** [**DSA、CSA 与 HCA：稀疏选择与分块压缩**](https://pandengyao.github.io/open-llm-notes/sparse-compressed/#worked-example), **先选位置与先压缩的差异**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Can a top individual score and a top compressed block disagree?

**Answer.** The example uses three unequal pairs and tracks the different selected sets in Python; it is a selection model, not a full sparse kernel.

**Where.** [**DSA、CSA 与 HCA：稀疏选择与分块压缩**](../../src/content/topics/zh/sparse-compressed.mdx) · **先选位置与先压缩的差异** and `#python-example`. Trace: `sparse-compressed`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Visual review

**Question.** Can the sparse and compressed attention controls keep their numeric labels intact on phones?

**Answer.** DSA and HCA put model and boundary notes on a second line when space is tight. CSA reserves room above the first row and beside the long token label. With HCA compression off, the full count 1,048,576 now fits next to its description instead of breaking between digits.

**Where.** `DsaPick.svelte`, `HcaRatio.svelte`, `CsaBlocks.svelte` and the corresponding locale resources.

**Status: Open for discussion.** Local review only; see the [**shared visual release**](home.md).

## 2026-12-16 · Profile-to-mechanism review

**Question.** What does a query actually select in CSA2 and MiniMax?

**Answer.** For a 16-position input, the final encoder source can see eight full entries, the decoder source 16. A uniform prefill result width is not a count for each row. Only Full and Reindex select independently; the latter reuses KV and is constrained by the candidate mask. MiniMax instead scores visible physical keys separately per index head, takes block maxima, and reserves a slot for a valid local block. At length 2,049 that leaves 1,921 valid positions per head, not an extra seventeenth block.

**Where.** The `#csa2`, `#minimax-blocks`, `#glm-kpool` and `#qsa-next` sections and localized mechanism plates. V4-Pro and V3.2 anchors remain intact. See the [**per-card source ledger**](model-mechanisms.md).

**Status: Open for discussion.** Local evidence only. No release, article approval or essence verification. Earlier review items retain their status.
