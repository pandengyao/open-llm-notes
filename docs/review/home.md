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

- [ ] `ModelPicker.svelte` still has hard-coded Chinese (“选择模型”, “通用结构”, “全部模型”, search placeholder); the English home does not use the diagram yet, so this only shows on an English rendering. Move it to locale resources when the picker is next changed.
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
