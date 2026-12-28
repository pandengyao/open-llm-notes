# Review ledger

This ledger explains editorial decisions; it does not grant publication. The machine-readable review record is [reviews.json](../src/data/reviews.json). No article has been signed off at initialization.

## Framework · 2026-12-28

- **Resolved — one topic, one route.** Consolidated headings live in [the catalog](../src/data/catalog.ts). Alternate routes redirect without adding search hits or another body. Short sidebar titles and full card titles point to the same entry.
- **Resolved — unpublished content.** The Astro command gates local preview; static builds omit draft and review bodies and their imports before MDX compilation. An isolated build test checks both states even with the preview switch set. Model data, recommendations and the knowledge export start empty.
- **Open for discussion — editorial work.** Each new manuscript needs its own review. For every substantive revision append a dated entry below with the locale/topic ID, question, evidence, decision, affected files or anchors and unresolved points. Use Resolved, Answered, Pending verification or Open for discussion. Never treat a successful build as editorial approval.
- **Resolved — small-screen reading.** The shared title renderer preserves the full heading while allowing parallel phrases to break at a conjunction. The tablet masthead reserves a separate tabs row at the wrapping boundary. Sticky offsets apply to reading destinations, not header controls. The drawer skips links in closed groups during reverse tabbing.
