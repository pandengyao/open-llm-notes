# Position encoding (RoPE, YaRN, M-RoPE, NoPE) review record

Page: `src/content/topics/zh/position-encoding.mdx` (merged article; mapping in `src/data/articles.ts`)
Replaces: `rope.mdx`, `yarn.mdx`, `mrope.mdx`, `nope.mdx` (deleted; their text is in git history). Old URLs `/rope/`, `/yarn/`, `/mrope/`, `/nope/` redirect to `#rope`, `#yarn`, `#mrope`, `#nope`.
Status: Approved for release by the user on 2026-12-15 (“可以提交发布”). The family essence sentence is new and still pending review; items 4 and 8 stay open for discussion.

Fourth merged article, written with the pattern of `kv-sharing`, `sparse-compressed` and `linear-attention`.

## Questions and resolutions

| # | Question | Answer | Where it landed | Status |
|---|---|---|---|---|
| 1 | The user (2026-12-13): “其实我感觉那几种rope也可以压缩到一个页面进行讲解，层层递进，没必要分好几个页面” | Agreed. The four pages form one progression: order is invisible to attention → adding a position vector leaves cross terms, so RoPE rotates → beyond the training length (PI, NTK-aware, YaRN) → several axes (M-RoPE) → fewer rotated dimensions (partial rotation) → no rotation in some layers (NoPE). The plan (page id, structure, redirects, widget reuse) was shown first; the user replied “按方案开始” | Whole article | Resolved |
| 2 | Page id and title | `position-encoding`, not `rope`: NoPE is not a kind of RoPE, and the article id must differ from component ids. Title “位置编码：RoPE、YaRN、M-RoPE 与 NoPE”; at 375 px it wraps as 位置编码： / RoPE、YaRN、 / M-RoPE 与 NoPE | Frontmatter, `articles.ts` | Resolved |
| 3 | The `#mrope` anchor | The anchor rule matched a heading's start against the component id only; “M-RoPE：…” lowercases to `m-rope`, which never matches `mrope`, so `/mrope/` would have landed at the top of the page. The rule now also accepts the component's name from `parts.ts`, in both the rehype step and the content check | `src/lib/rehype-part-anchors.mjs`, `scripts/check-content.mjs` | Resolved |
| 4 | Length | MDX after the frontmatter, imports excluded: RoPE 4,910 + YaRN 4,899 + M-RoPE 4,671 + NoPE 3,921 = 18,401 characters. The merged body is 17,347 (−6%); the plan aimed at 15,000–16,000. Cut: the three openings that re-explained RoPE, the YaRN opening quiz (the RoPE section's first misconception already gives its answer), the M-RoPE side benefit the paper does not attribute to M-RoPE, a repeated M-RoPE bullet, summary sentences, two thinking questions (the M-RoPE text-only question repeats its essence; the NoPE KV cache question is folded into the RoPE one). Added: eight table titles, the table that maps each method to its problem, transitions between sections, and the applications section's YaRN models and Amazon Ergo | Whole article | Open for discussion |
| 5 | Numbers | Every number, paper section and table reference is carried over unchanged from the four pages. New facts come from `src/data/models.ts`: which models use YaRN (position lists), ERNIE 5.5 Flash Preview's `original_max_position_embeddings` 65536 and factor 16 against its model card's 128K, Amazon Ergo's global layers without RoPE (`ErgoConfig` sets `rope_parameters.full_attention` to None) | Applications section | Resolved |
| 6 | Tables on phones | A table under a title keeps its first column on one line, and on phones that column is pinned. Table 1 put whole sentences there (310 px pinned in a 292 px box, covering the other columns); tables 2, 7 and 8 had qualifiers in the name cell (252, 234, 192 px). First columns now hold names only (上下文扩展, LLaMA, Qwen2-VL-7B, the Pile，1.3B …); the qualifiers moved to other columns or the text. Pinned columns are 74–111 px; tables 1 and 3 use the stacked layout | Tables 1, 2, 3, 7, 8 | Resolved |
| 7 | Sidebar label | “RoPE · YaRN · M-RoPE · NoPE” wrapped with a “·” starting the second line. No-break spaces before each “·” and a no-break hyphen in M‑RoPE: it now wraps as “RoPE · YaRN ·” / “M‑RoPE · NoPE” | `articles.ts` | Resolved |
| 8 | Figure numbers | The plan said the figures would be renumbered 图 1–4. Interactive widgets on this site carry no figure number (their captions are inside the components), and the other merged articles refer to them as “下面的交互图”, so this article does the same; tables are numbered 表 1–8 with titles above | Whole article | Open for discussion |

## Interaction checks

- [x] Desktop 1280 px (built site): all 8 tables fit the 720 px column; table titles centered; the outline lists the seven sections and highlights the current one; the sidebar highlights the article
- [x] Old URLs `/rope/`, `/yarn/`, `/mrope/`, `/nope/` redirect (meta refresh, canonical, noindex) and settle with the section heading 80 px below the top
- [x] Widgets RopeRotation, YarnBands, MropeIds, NopeCount: hydrate, respond to a button and (where present) the slider; no console errors
- [x] 375 px: no horizontal page overflow; the four widgets are 292 px wide with no overflow; tables 2 and 4–8 scroll with a pinned name column, tables 1 and 3 stack; four display formulas scroll inside their boxes
- [x] Dark theme at 375 px: article, widget and sidebar drawer read correctly
- [x] Entry points: model pages link to `position-encoding/#rope` and `#yarn`; other articles' links to rope, yarn, mrope and nope resolve to the anchors (0 broken references)
- [x] Type check 0 errors, tests 12/12, content checks (4 merged articles), 93 pages built, 0 broken references
- [ ] Safari and Firefox not checked
- [x] The local dev server on port 4321 was started before this change and served the old anchors; restarted at the user's request (“重启它”), after which `/mrope/` lands on `#mrope` and the outline links to `#rope` … `#nope`

## Open items

- [ ] The family essence sentence for `position-encoding` is new and pending review (only a human may mark it verified)
- [ ] Item 4 (length) and item 8 (figure numbers): decide whether to cut further and whether interactive figures should be numbered site-wide
- [ ] Noticed, not changed: `models.ts` lists Mistral Large 4's position as `['rope', 'yarn']`, although its `ropeOnly` note says 18 of 72 layers have no RoPE (`no_rope_layers`), so its model page does not link to the NoPE section; Amazon Ergo is listed with `nope`. Qwen3.8 and Hy4 use M-RoPE but no model lists `mrope`
- [ ] In the lead, “M-RoPE” can break at its hyphen at 375 px (“M-” / “RoPE”); left as is, since a hyphen is a normal break point in running text

## Change log

- 2026-12-13 First draft of the merged article; old RoPE, YaRN, M-RoPE and NoPE pages removed; anchor rule extended to component names; README page counts corrected (they still said 32 architecture pages after the earlier merges; now 23 pages covering 32 components).
- 2026-12-13 Sidebar flattened at the user's request (“不要加多级目录，都展开来放在“注意力”下面”): every group lists its items directly, with no collapsible subgroups (`Sidebar.astro`, `catalog.ts`); the catalog pages keep their subsection labels.
- 2026-12-15 Approved for release (“可以提交发布”). Rechecked before publishing: type check 0 errors, tests 12/12, 93 pages built, 0 broken references; at 375 px the page is 375 px wide, the four widgets 292 px, and `/rope/`, `/yarn/`, `/mrope/`, `/nope/` redirect to their anchors.

## 2026-12-15 · Reader edition

**Question.** Can common translation and relative motion be distinguished?

**Answer.** Two quarter-turn examples preserve the dot product under common translation. A query-only shift changes its sign-sensitive value, exposing a reversed offset convention.

**Where.** [**位置编码：RoPE 的相对相位与长上下文扩展**](https://pandengyao.github.io/open-llm-notes/position-encoding/#worked-example), **旋转方向与共同平移**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Which geometric invariant should an implementation check?

**Answer.** Rotate both vectors, then just one, and compare dot products. The pinned theta value determines frequencies, not the guaranteed usable length.

**Where.** [**位置编码：RoPE 相对相位、频率扩展与多轴坐标**](../../src/content/topics/zh/position-encoding.mdx) · **旋转方向与共同平移** and `#python-example`. Trace: `position-encoding`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Profile-to-mechanism review

**Question.** Is a model without RoPE necessarily NoPE?

**Answer.** No. Inkling adds a query-dependent bias for relative distances inside its extent. At distance 1,024 that bias vanishes, but a global key is not masked by this rule. The Qwen profiles now show their actual interleaved frequency pairs rather than a plain RoPE diagram.

**Where.** `#inkling-bias`, M-RoPE source link, the model reading map and the interleaved-frequency plate. See the [**per-card source ledger**](model-mechanisms.md).

**Status: Open for discussion.** Local evidence only. No release, article approval or essence verification. Earlier review items retain their status.
