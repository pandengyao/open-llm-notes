# Review ledger

This ledger explains editorial decisions; it does not grant publication. The machine-readable review record is [reviews.json](../src/data/reviews.json). No article has been signed off at initialization.

## Framework · 2026-12-28

- **Resolved — one topic, one route.** Consolidated headings live in [the catalog](../src/data/catalog.ts). Alternate routes redirect without adding search hits or another body. Short sidebar titles and full card titles point to the same entry.
- **Resolved — unpublished content.** The Astro command gates local preview; static builds omit draft and review bodies and their imports before MDX compilation. An isolated build test checks both states even with the preview switch set. Model data, recommendations and the knowledge export start empty.
- **Open for discussion — editorial work.** Each new manuscript needs its own review. For every substantive revision append a dated entry below with the locale/topic ID, question, evidence, decision, affected files or anchors and unresolved points. Use Resolved, Answered, Pending verification or Open for discussion. Never treat a successful build as editorial approval.
- **Resolved — small-screen reading.** The shared title renderer preserves the full heading while allowing parallel phrases to break at a conjunction. The tablet masthead reserves a separate tabs row at the wrapping boundary. Sticky offsets apply to reading destinations, not header controls. The drawer skips links in closed groups during reverse tabbing.

## Directory simplification · 2026-12-28

- **Resolved — redundant navigation.** Removed the duplicate row of group shortcuts from the four technical overviews, not the headings, card targets, sidebar or home links. The shared jump style remains available to contribution and English pages.
- **Resolved — model titles, not profiles.** Restored eight requested names and paths in the catalog as unwritten topics. The model overview, search, sidebar and article neighbors use one order. The previous file guide URL redirects to the overview; there is no associated article or search result. Paper-fold covers distinguish entries without implying architecture. The comparison entry stays separate from editorial selection.
- **Pending verification — individual model content.** No checkpoint facts or approvals were imported. Feature order and comparison require sourced records and locale-specific publication. Any later content or selection decision needs a separate review.

## Multimodal topics · 2026-12-29

- **Resolved — one visual-language topic.** Treat visual encoding and image–text fusion as one topic at `vlm/`, followed by the separate `omni/` topic. `vit/` redirects to `vlm/`; the old `structure/#vit` bookmark targets the existing card caption. Both titles are unwritten, not reviewed articles.

## Navigation and search · 2026-12-29

- **Resolved — repeated controls.** The four home headings are the section links. Five tabs use color without underlines. Section titles no longer repeat the breadcrumb or overview suffix. The rail has a single overview link; the mobile directory opens from the masthead. English and comparison shortcuts depend on published content, not reserved titles. Direct routes remain valid.
- **Resolved — search intent.** Empty input has no destination. Rank catalog fields separately before section context, retaining in-title phrases across separators without joining the end of a name to its version. The tab remembers one clearable query. A single selected result follows keyboard focus and Enter.
- **Resolved — reading position.** A home card click can return to the same card. Other entries retain the section fallback. Rail positions are per tab, section and layout. An open drawer uses one transient history entry; a selected link replaces it. No content or review state changed.

## Language switch · 2026-12-29

- **Resolved — consistent placement.** The masthead now keeps a single language link immediately before the theme button, superseding the publication-dependent placement above. On narrow screens the wordmark adapts to the available space rather than moving the link to the footer. Paired articles still switch directly; otherwise `EN` opens `/en/`. The comparison and editorial gates are unchanged.

## Chinese catalog · 2026-12-29

- **Resolved — scope and grouping.** Add `transformer/` as an architecture overview, group N-gram embeddings with inputs and put scheduling before cache management. Group process supervision with preferences and rewards, policy optimization with multi-turn decisions, and the harness and sandbox with tool execution. Keep the existing paths, aliases and fragment IDs, including the two distinct attention targets and the `#vit` bookmark.
- **Resolved — full titles and short labels.** Cards, headings and search use the catalog title. The three Agent product questions retain the space after the product name, without a colon. The sidebar uses the short name; earlier names remain searchable, including subagent terminology. Optional line breaks do not change copied titles. These are planned topics only, not manuscript reviews.

## Video planning · 2026-12-30

- **Resolved — one explanation across media.** For `zh/tokenizer`, plan each shot and its narration together from the outset. Pair one 2–5 minute video with a self-contained illustrated article. Vocabulary extension is a separate production question, not a new catalog entry. See the [video guide](video.md).
- **Answered — can the ID sequence change?** The [pinned Qwen check](video.md#tokenizer-evidence-check) confirms that decoding two selected IDs and encoding the resulting text gives one ID. The storyboard must distinguish a decoded view from raw file contents and hand-picked IDs from normal encoder output.
- **Pending verification — narration and final cut.** Earlier takes did not meet the listening standard for natural delivery and mixed-language pronunciation. Next, review a short, consented voice sample in context before timing a full cut. No voice, video or manuscript has been approved. The article remains `ToDo`; routes and publication records are unchanged.
