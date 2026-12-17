# Home page architecture diagram review record

Page: `src/pages/index.astro` (component `src/components/home/ModelDiagram.svelte`, text in `src/i18n/model-diagram.ts`)
Status: Approved for release by the user on 2026-12-12 (“提交发布吧”). Open items below stay open; Safari and Firefox were not checked before release.

## Questions and resolutions

| # | Question | Answer | Where it landed | Status |
|---|---|---|---|---|
| 1 | At 375/390/430 px, tapping “Transformer 层” showed only attention, and “输出” then jumped past the FFN | The horizontal SVG was 1056 px wide in a 292 px window, and the stage buttons scrolled to fixed offsets. Phones (≤ 40rem) now get the same diagram as a vertical flow: tokenizer → Embedding → the layer box (Norm → attention, ⊕, Norm → FFN, ⊕, with the residual stream as a purple rail on the left) → Norm → output layer → next token. It reads the same derived labels as the SVG, links to the same pages, flashes the same changed labels on a model switch and keeps the stage captions; every block is a card with a chevron and at least 44 px tall | `ModelDiagram.svelte` (`.vflow`) | Resolved |
| 2 | Card padding too wide on phones; model picker below the diagram | Card padding 1.25rem 1rem at ≤ 40rem; the picker sits above the diagram | `ModelDiagram.svelte` | Resolved |
| 3 | Desktop text too small: at 1100 px the SVG scaled to 0.79 and the smallest labels were 8.7 px | Labels enlarged in viewBox units (13–15.5) and boxes resized to fit; `diagramWidth` corrected from 1264 to the viewBox width 1226. Smallest rendered text: 10.4 px at 1100 px (the split-attention sub-label), about 10.8 px for the rest, 12.1 px at 1280 px. No overlaps or overflow for the generic view and all 22 models at 1280 and 1100 px (measured) | `ModelDiagram.svelte` | Resolved |
| 4 | Tablet widths (≤ 67rem): which part does each stage button show? | “Transformer 层” centers the layer box (attention and FFN both visible at 768 px), “输出” scrolls to the end | `ModelDiagram.svelte` (`stageOffsets`) | Resolved |
| 5 | Codex: on desktop the picker should also sit on the diagram, next to it, rendered once and in focus order | The picker is rendered once, directly above the diagram, on every width. The state caption follows it in the DOM (screen readers hear what changed right after picking) and is shown under the diagram on wide screens through CSS `order`; it is not focusable, so tab order stays picker → diagram. Exactly one radiogroup and one `aria-live` region in the figure (measured) | `ModelDiagram.svelte` | Resolved |
| 6 | Figure text must follow the page language | All diagram text moved to `src/i18n/model-diagram.ts` (zh, en); the component takes `locale`. Rendered in English on a temporary page (deleted afterwards): four English labels were too long for the drawing and were shortened to measured widths (“Split by Qwen3”, “(all models)”, “LM head”, “d → logits”, “illustrative probabilities”); afterwards no overlaps or overflow for all 22 models at 1280 and 1100 px, and the vertical flow fits at 375 px | `src/i18n/model-diagram.ts`, `ModelDiagram.svelte` | Resolved |

## Interaction checks

- [x] Default state (generic structure) at 1280, 1100, 768, 430, 390 and 375 px
- [x] Picking a model from the chips and from “全部模型”: URL updates, the state caption names what changed, changed labels flash, focus stays on the chip
- [x] Stage buttons at 768 px
- [x] Edge cases: the longest layer-count label (Nemotron 3 Ultra) wraps onto two lines instead of running into “除以 √d”
- [x] Light and dark, desktop and 375 px
- [ ] Safari and Firefox not checked (left to Codex)

## Open items

- [x] `ModelPicker.svelte` had hard-coded Chinese (“选择模型”, “通用结构”, “全部模型”, search placeholder). Moved to `src/i18n/widgets/ModelPicker.ts` on 2026-12-16; checked the Chinese home and the English control in a temporary local fixture. The English home does not use the diagram yet.
- [ ] Model data in `src/data/models.ts` (for example `blocksNote`, `highlight`, part names such as 按块稀疏) is Chinese only; an English diagram would show these notes in Chinese (seen: “× 60 blocks (48 个只含 MoE 的块 not counted)”). Needs English fields before an English home page uses the diagram.
- [ ] On phones a long model name wraps inside its chip (“DeepSeek-V4.1- / Flash”) in the two-column chip grid; readable, but not as clean as one line.

## Change log

- 2026-12-12 First record: vertical flow on phones, larger desktop text, picker above the diagram and rendered once, text in locale resources, English labels fitted.
- 2026-12-12 User confirmed release (“提交发布吧”); committed and pushed to `main` for the Pages deploy. Open items unchanged.

## 2026-12-15 · Reader edition

**Question.** How can the home page offer the full library without another dense wall of illustrated cards?

**Answer.** Keep the model diagram as the main visual, provide four questions as entry points and list complete article titles under three numbered sections. Links are derived from navigation data and MDX. The mobile model picker and the title index were exercised at 375 and 1440 px.

**Where.** `src/pages/index.astro`, `ModelDiagram.svelte` and `src/i18n/model-diagram.ts`.

**Status: Resolved.** See the [edition ledger](reader-edition.md).

## 2026-12-15 · Illustrated atlas

**Question.** Can the index restore diagrams without reverting to a dense grid of tiny cards?

**Answer.** Three linked overview figures precede the existing interactive model diagram. Each reading route then has one captioned preview and, where necessary, direct component links. The layout uses one column on phones rather than hiding or miniaturizing the drawings. The English entry shares the overview geometry and uses its own labels, not links to unwritten translations.

**Where.** `src/pages/index.astro`, `src/pages/en/index.astro`, `ArticleAtlas.astro`, `SectionPlate.astro` and `src/i18n/plates.ts`.

**Status: Resolved.** See the [atlas review](atlas-edition.md) for the browser checks.

## 2026-12-15 · Site mark

**Question.** Can the icon identify the notebook at both header and browser-tab sizes?

**Answer.** An open book, a turning page and one square token replace the three bars. `src/layouts/Base.astro` references the geometry in `public/favicon.svg#book` so the header can use the reader’s theme while the standalone favicon follows the system. Checked both locales, manual theme changes, the article home link and 16–180 px rasterizations in Chrome. The built page checks covered 320, 375, 390, 768, 1024 and 1440 px.

**Status: Resolved.** Local checks passed on 2026-12-15. The user approved the book-and-token design for release on 2026-12-16.

## 2026-12-16 · Illustrated index and subject colors

**Question.** How can readers skim the previews as a coherent index, distinguish the three domains and still read the same diagram on a phone?

**Answer.** The old plates floated between rules and repeated chapter labels; full titles wrapped at arbitrary points. Each of the 52 articles now has an 8:5 drawing area, a number in a separate gutter and a two-level caption from the MDX title. The images keep their own view boxes. Topic guides use the same diagrams with localized HTML legends. The catalog pairs four-item groups on tablets rather than leaving a fourth item on a row by itself. The three subject colors identify navigation; they do not redefine query, key, value, attention, residual or signed data. The book mark is unchanged.

**Where.** `src/styles/tokens.css`, `Base.astro`, `Topic.astro`, `SectionPlate.astro`, `ArticleAtlas.astro`, `Thumb.astro`, `PlateTitle.astro`, `Catalog.astro`, `PartCard.astro`, `ModelDiagram.svelte`, `ModelPicker.svelte`, `src/figures/` and `src/i18n/`. SFT, DPO, GRPO and distillation previews now read the same numbers as the corresponding article traces. No article routes, model facts or review flags changed.

**Review.** Compared the local baseline `bc4b685` and the new pages at 1440, 1024, 768, 390 and 375 px in both themes; also tested the new build at 320 px. The home grid measured four, three, two and one columns at the first four widths. Corrected uneven English and Chinese legend heights, crowded matrix labels, the end of the tablet diagram hidden by a fade, and a return button over the drawings. Removing the layer strip's height transition stopped a second scroll adjustment after selecting the generic model and immediately following a chapter link. `scripts/check-reading.py` now exercises that sequence and checks actual SVG bounds, both home languages and the widget gallery. See the [**widget review**](widget-phone-audit.md) for smaller controls.

**Status: Open for discussion.** Local Chrome review only. The earlier icon approval does not cover the new visual system. Both index locales and the shared reading UI await release approval; model-specific descriptions remain Chinese and long model names can wrap in a narrow picker.

## 2026-12-16 · Shared model shortcuts

**Question.** Can the home diagram and KV cache picker use the directory's exact selection without hiding entries on phones or reserving a fixed number of positions?

**Answer.** Both read `featuredModels(pool)` from `models.ts`; the current selection remains visible even outside the editorial set. Small containers expose an explicit count and disclosure when choices would otherwise be hidden. The separate full archive still supports search, keyboard selection and focus return. No new home section or change to the drawing. The [**navigation review**](models.md) records the empty, short and burst tests and the [**evidence review**](model-selection.md) explains the proposed order.

**Where.** `ModelPicker.svelte`, its locale dictionary and the reading and navigation browser checks. **Status: Open for discussion.** The local change awaits human review. This does not change the previous visual review or the calculator’s content status.

## 2026-12-16 · Profile-to-mechanism review

**Question.** Does the existing model picker still lead to the same mechanism as the profile?

**Answer.** Model-specific labels, hover explanations and layer links resolve through the same mapping without adding a section, changing selection or changing the home layout. The actual home label, not the center of a two-part SVG hit box, is the tested click target.

**Where.** `ModelDiagram.svelte`, `model-diagram.ts` and `model-readings.ts`. See the [**per-card source ledger**](model-mechanisms.md).

**Status: Open for discussion.** Local evidence only. No release, article approval or essence verification. Earlier review items retain their status.

## 2026-12-16 · White paper and technical colors

**Question.** How should the selected paper palette carry across both home-page diagrams and other pages?

**Answer.** Scheme 03 is white, not warm white or the higher-saturation option. The three subject illustrations have their own paper and edge. The desktop SVG and mobile flow now read the same technical paints for tokens, attention, normalization, the FFN, the output and the residual stream. Replaced heavy dimming of neighboring labels with a small change in opacity and a localized underline. Technical paints do not use a vendor identity. The English landing uses the same subject plates without adding or translating articles.

**Where.** `tokens.css`, `SectionPlate.astro`, `ModelDiagram.svelte`, `StructureMap.astro`, `Thumb.astro` and the shared reading and control styles.

**Status: Open for discussion.** Local visual evidence only, pending human review. Prior content, approval and release statuses are unchanged.

**Local validation.** The supplied reference has three scenes at 1440 and 375 px in both themes (12 originals). Captured both previous and updated builds at those widths and at 1024, 768 and 320 px. The latter widths have no supplied reference image; do not treat a resized desktop image as one. All 30 pairs kept their viewports, anchors, document heights, measured element bounds and model state. Chrome measured 18,552 visible text ranges on the final build using rendered backgrounds with text paint temporarily hidden, plus 1,142 state and figure color checks. These are scoped samples, not a claim about every pixel or browser. The input color pairs for technical attention and FFN ink were slightly darkened to retain the pre-existing 4.5:1 requirement against the neutral cell fill.

**Pending verification.** Across 93 non-redirect pages, five widths and both themes, an initial rapid resize comparison found three height discrepancies, on AWQ and sparse/compressed attention. The original build already alternates its AWQ table at 320 px and the CSA2 table at 375 px. Separate 75-frame samples of both builds showed the same height states in matched conditions. The narrow-table behavior remains open and was not edited. No physical-device or production-site verification. No change to the existing QSA, KV cache, VLM or Ergo review decisions.

**Normal-motion follow-up.** The default and theme-round-trip dimensions matched the prior build at the five widths. At 1440 px, hovering attention changed the diagram height from 502 to 505 px in both builds and both themes. The same small shift below the diagram reverted on pointer exit. **Open for discussion:** the existing hover hint geometry was intentionally left out of the color patch. At 1024 and 768 px, the existing three-stage controls reached the output end of the internally scrollable diagram on both builds.

## 2026-12-17 · Diagram first, then a grouped article index

**Question.** Can readers locate a model, an article or a subsection without choosing a curriculum or scanning duplicate navigation?

**Answer.** The interactive diagram comes first, with a single searchable picker. Generic, featured and remaining choices share one keyboard order. Questions, comparison and paths remain secondary. The index follows `sections → groups → items` from `nav.ts`. A group link opens the corresponding subject fragment. Merged articles have one plate, with their original section links below it. The English edition keeps its own illustrated entry.

**Where.** `index.astro`, `ArticleAtlas.astro`, `ModelDiagram.svelte`, `ModelPicker.svelte` and the [**subject review**](atlas-edition.md). A focused option used to bubble Enter to the combobox and could select Generic; only the input now commits its active descendant. An explicit click or key activation on an option selects that option. The KV calculator retains its quick choices.

**Status: Resolved** for the local reading path. The desktop grid measured 256 × 160 CSS pixels with 73.1 / 55.5 px gaps at 1440 / 1280. At 1024, 768, 375 and 320 it had three, two, one and one tracks respectively. The first diagram component starts at about 330 px at 375 × 844. The article count and model order are not layout parameters. Pending verification on physical phones, including the software keyboard.

## 2026-12-17 · Sky lettering and the interactive canvas

**Question.** Can a reader recognize the notebook without obscuring the diagram, the picker or the grouped index?

**Answer and location.** The accessible heading in `index.astro` carries the original inline lettering, pencil token and a single underline. `Base`, `SubjectMark`, `Search`, the picker and shared style tokens separate sky lettering, action ink, subject paper and technical paints. The subject grid and the generic model remain the defaults. The compact drawing links to the existing workbench, not a new route. System fonts only; technical plates keep their measured type metrics.

**Resolved in local checks.** A viewport-only rule had clipped the probability column at 1280 px. `ModelDiagram` now switches the scroll control and canvas together on available paper width. At 1200 and 1280 px the full diagram fits with a smallest label above 12 CSS px. Adjusted the split attention and expert labels after switching through all models. Reserved the return button before search; checked the logo, tabs and tools on either side of the mobile breakpoints, before and after scrolling. Removed whitespace inside decorative navigation SVGs that changed the tab text. Restoring the technical font stack fixed collisions in two plates and clipping in the batching timeline. The B1 index still has 19 groups, 52 entries and 15 section shortcuts in this snapshot.

**Pending verification.** Mobile viewports were emulated in a desktop browser, not measured on physical phones. A previously observed scroll offset on dismissal of mobile search remains distinct from target overlap. This pass does not close the existing CSA2 and AWQ table stability reports, Ergo labeling, DeltaWrite contrast, or outstanding article audits.

## 2026-12-17 · One white frame per home directory entry

**Question.** Can the image, title and short description share one quiet frame without shrinking the drawing or blocking the deep links on merged articles?

**Resolved in the home directory.** `ArticleAtlas.astro` keeps the existing article and section anchors as siblings. A stretched pseudo-element on the article supplies the outer rim and covers unused space; only the individual section anchors intercept that area. The plate's former border becomes equivalent transparent space. Shared thumbnail and title components, the top diagram, subject catalogs and model pages are unchanged. Local line breaking favors punctuation over splitting a term, and the inset contracts slightly when a new column first fits.

**Verification.** The existing `check-reading.py` caption assertion now checks the inset against the full-width plate, both caption lines, aligned row edges, section bounds and the rendered hit stack. Compared both themes at 1440, 1280, 1024, 768, 375 and 320 px. The 52 article routes, 15 section fragments and 19 group links retained their order and destinations. The first draft split two technical terms; a browser range check confirmed the second lines start with “频率扩展” and “生成间隔” on desktop. Other open review items remain independent.

## 2026-12-17 · A calmer wordmark and a narrower desktop frame

**Question.** Can the lettering sit on a common baseline and the desktop grid feel closer without enlarging or cropping an illustration?

**Resolved locally.** `wordmark.svg`, used only by the Chinese home, keeps every stroke and its viewBox. The seven groups have smaller independent rotations; the last two no longer rise as a pair. In `index.astro` the heading is level and the underline begins at 96% of its height. A home-only measure leaves 71.5rem inside the gutters, so the existing grid fits four 16rem cards with up to 2.5rem between them. Cap the space before the tabs on very wide screens to preserve the search field. Neither the shared frame nor the card and diagram components need an override.

**Verification.** At 1200 px the full diagram fits with about 31 px between cards. At 1280, 1344 and 1440 px the margins measure 68, 100 and 148 px respectively. `check-reading.py` checks the desktop content edges, track size, spacing and rendered label floor. Narrow widths retain their previous responsive header insets, stage controls, card sizes and link destinations. No article, selection or sign-off changes.
