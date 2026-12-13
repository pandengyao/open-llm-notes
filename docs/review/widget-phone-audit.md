# Widget audit at 375 px

Date: 2026-12-12
Scope: every interactive widget in `src/components/widgets/` (61, all used by at least one article) and `src/components/home/ModelDiagram.svelte`, on the 41 Chinese article pages that use them and the home page. There are no English article pages yet, so only the Chinese locale was checked.
Status: Groups A and B fixed locally by one shared slider rule; four of the seven group C widgets (FlashIo, HiCacheBreakEven, LmHeadCost, MhaHeads) fixed (see “Fixes”); approved for release by the user on 2026-12-13 (“可以提交发布”). SamplingKnobs, RadixTree and AttnQkv (group C) were still being fixed in another session at release time and were left out of it; they and group D are open. The slider fix changes the phone layout of 29 widgets on 25 pages, 24 of them already published (the KV-sharing article is not yet); the chart fixes touch four published pages, three of them not affected by the slider fix (flash-attention, hicache, lm-head; mha is), so 28 pages in all, 27 of them already live.

Why: while re-reviewing the KV-sharing article, MqaBatch turned out to have been broken on phones since publication (zero-width bars, slider ticks piled on one spot) while the page itself had no horizontal overflow, so earlier page-level checks passed (see `review/kv-sharing.md`, item 7). This audit looks for the same class of defect everywhere.

## Method

- Dev server on the working tree (which includes the uncommitted MqaBatch fix), Chromium in the app's browser pane.
- Each page loaded in a 375 × 812 iframe, every widget scrolled into view until it hydrated (all 62 hydrated), then measured with a script:
  - **Slider track width**: `input[type=range]` narrower than 150 px.
  - **Overlapping text**: client rects of different text nodes inside a widget that overlap by more than 2 px in both directions (catches piled-up tick and axis labels).
  - **Clipped text**: text extending past its nearest clipping ancestor when that ancestor does not scroll.
  - **Squeezed layout grids**: grids with 2–4 columns where a column is narrower than 24 px.
  - **SVG text size**: rendered font size of every visible SVG `text` (computed font size × screen scale); below 9 px counted as illegible. HTML text in figures is at least 0.7 rem (11.2 px), so 9 px is already well below the site's own floor.
  - **Internal scrolling**: containers inside a widget that scroll sideways.
- Every flag that could be a false positive, and at least one widget of each defect type, was confirmed with a screenshot at 375 px. Default state only, unless noted.
- Page-level horizontal overflow: 0 on all 42 pages.

## Summary

| Defect | Widgets |
|---|---|
| A. Slider squeezed, tick labels pile up | 12 |
| B. Slider track narrow (< 150 px), ticks still readable | 9 |
| C. Chart column collapsed, or labels overlap or clip | 7 |
| D. SVG text below 9 px | 28 (median 4–5 px in most) |
| Scrolls sideways by design (hint and fade present) | 5 |
| Flagged by the script, fine on screen | 6 |
| No findings in A–D | 20 (one of them MqaBatch, fixed during the KV-sharing review) |

Many widgets fall into more than one group: 42 of the 62 have at least one finding in A–D.

## A. Slider squeezed, tick labels pile up

All of these lay out the slider as one grid row `label | track | value` (`grid-template-columns: auto 1fr <fixed>` or similar) with a no-wrap label and no narrow-screen rule for the slider, so on a 263 px figure body the track gets what is left and the absolutely positioned tick labels collide. This is the MqaBatch defect.

| Widget | Page | Track width | Overlapping label pairs | Columns in source | Confirmed by screenshot |
|---|---|--:|--:|---|---|
| SinkExit | attention-sink | 29 px | 1 (the two end labels) | `auto 1fr 3.2rem` | yes |
| MoeRoutingBias | moe-routing | 62 px | 8 | `auto 1fr 3.5rem` | no |
| HcaRatio | sparse-compressed | 66 px | 8 | `auto 1fr 5.5rem` | yes |
| QkNormGrowth | qk-norm | 68 px | 11 | `auto 1fr 3.5rem` | no |
| CsaCost | sparse-compressed | 77 px | 6 | `auto 1fr 6rem` | no |
| MoeSparse | moe | 80 px | 7 | `auto 1fr 4rem` | no |
| SamplingKnobs | sampling | 87 px | 26 (with group C) | `5.5rem 1fr 3.5rem` | yes |
| NormCompare | rmsnorm | 103 px | 5 | `4.5rem 1fr 3.5rem` | no |
| DsaPick | sparse-compressed | 111 px | 3 | `auto 1fr 4rem` | no |
| SmoothShift | smoothquant | 112 px | 1 | `auto 1fr 3rem` | no |
| EpFanout | expert-parallel | 114 px | 4 | `auto 1fr 4.5rem` | yes |
| ChunkBudget | chunked-prefill | 121 px | 6 | `auto 1fr 3.5rem` | yes |

“No” in the last column means the overlap was measured but not looked at individually; all five that were looked at show the same pile-up.

## B. Slider track narrow, labels readable

| Widget | Page | Track width | Columns in source |
|---|---|--:|---|
| SpecGamma | speculative-decoding | 53 px (12 steps, about 4 px per step) | `auto 1fr 2.5rem` |
| PdSplit | pd-disaggregation | 58 px | `auto 1fr 4.5rem` |
| RopeRotation | rope | 89 px | `auto 1fr 2rem` |
| HcGain | hyper-connections | 96 px | `auto 1fr 3rem` |
| YarnBands | yarn | 108 px | `auto 1fr 3.4rem` |
| SwigluFit | swiglu | 117 px | `auto 1fr 3.5rem` |
| QatSte | qat | 133 px | `auto 1fr 2.5rem` |
| MhaCost | mha | 141 px | `auto 1fr 3rem` |
| ResidualDepth | residual | 146 px | `auto 1fr 3.5rem` |

Below about 100 px a touch drag can hardly pick one step; SpecGamma and PdSplit are the worst.

## C. Chart column collapsed, labels overlap or clip

| Widget | Page | What breaks at 375 px | Cause |
|---|---|---|---|
| FlashIo | flash-attention | Bars 2–3 px wide; the axis labels (0, 2, 4, 6, 8 GiB) pile on one spot | `.chart` is `6rem 1fr 6.5rem` with no narrow rule (the widget has one, but only for `.kernel-flow`) |
| HiCacheBreakEven | hicache | Bar column 10 px; axis labels 1 µs / 10 µs / 100 µs overlap | `.chart` is `9.5rem 1fr 4.5rem`, no narrow rule |
| LmHeadCost | lm-head | Bar column 10 px; legend text forced into the narrow column; one label overlaps another | `.row` is `10rem 1fr 4rem`, no narrow rule |
| MhaHeads | mha | Column headers (the 8 words) and cell values overlap (42 pairs) | `.hrow` is `3rem 3.6rem repeat(8, 1fr) 4.6rem`; 16 heads × 8 words don't fit, no narrow rule |
| SamplingKnobs | sampling | Besides group A: the mode buttons break as “温 / 度”, “top- / k”; bar percentages overlap; long bar labels clip | Fixed widths for buttons and bar columns |
| RadixTree | radix-attention | The request segments (“系统提示 1,200”, “问题 1”) are cut at both ends | Segment row sized to its content; the existing `@container` rule only stacks `.req` |
| AttnQkv | attention | Two small percentage labels touch (“<0.1%” and “0.1%”); minor | Nine labels in 263 px |

## D. SVG text below 9 px

These SVGs scale the whole drawing to the figure width, so labels sized for desktop shrink with it. Rendered sizes at 375 px:

| Widget | Page | SVG labels | Smallest | Median |
|---|---|--:|--:|--:|
| MoeRoutingBias | moe-routing | 2 | 3.1 | 3.1 |
| DsaPick | sparse-compressed | 2 | 3.2 | 3.2 |
| SmoothShift | smoothquant | 13 | 3.4 | 3.4 |
| RadixTree | radix-attention | 2 | 3.6 | 4.2 |
| MambaScan | linear-attention | 57 | 3.9 | 4.6 |
| HcaRatio | sparse-compressed | 13 | 3.9 | 3.9 |
| ResidualAblate | residual | 21 | 4.0 | 4.0 |
| NormCompare | rmsnorm | 6 | 4.2 | 5.1 |
| CsaBlocks | sparse-compressed | 5 | 4.3 | 4.5 |
| ResidualDepth | residual | 5 | 4.3 | 4.4 |
| DeltaWrite | linear-attention | 35 | 4.4 | 4.6 |
| YarnBands | yarn | 13 | 4.4 | 4.4 |
| ChunkBudget | chunked-prefill | 14 | 4.5 | 4.7 |
| MhaCost | mha | 2 | 4.5 | 4.5 |
| DeltaCapacity | linear-attention | 11 | 4.6 | 4.6 |
| KdaDecay | linear-attention | 20 | 4.6 | 4.6 |
| BatchSlots | continuous-batching | 30 | 4.7 | 4.7 |
| EpFanout | expert-parallel | 8 | 4.7 | 4.7 |
| GptqSteps | gptq | 15 | 4.7 | 5.2 |
| QuantGrid | quantization | 16 | 4.7 | 4.7 |
| NopeCount | nope | 27 | 4.8 | 5.3 |
| SwaReach | swa | 19 | 5.0 | 5.0 |
| AwqScale | awq | 33 | 5.2 | 5.2 |
| RopeRotation | rope | 8 | 5.2 | 5.6 |
| EngramHash | ngram-embedding | 38 | 6.1 | 6.1 |
| EmbedTable | embedding | 25 | 7.3 | 8.0 |
| HcGain | hyper-connections | 40 | 7.9 | 8.9 |
| FlashOnlineSoftmax | flash-attention | 4 | 8.9 | 9.4 (2 below 9) |

Screenshots of ChunkBudget, EpFanout, SwaReach, RadixTree, HcaRatio and MambaScan confirm the labels cannot be read. Where the SVG only decorates numbers that HTML readouts also show, the loss is smaller, but most of these carry axis labels, row names or cell values that appear nowhere else.

SVGs that stay legible: AttnRoles (11.6 px), KvSteps (10.1–12.3, inside a scrolling viewport), GqaHeads (10.2–10.6, scrolling viewport), PdSplit (9.2), QatSte (9.0–9.5), VitPatch (11.1).

## Scrolls sideways by design

FlashOnlineSoftmax (table, 263/368 px), KvSteps (diagram, 263/512), GqaHeads (head diagram, 263/512), PdSplit (diagram, 263/512), TokenizerWorkbench (preset row, 290/532). Each uses the shared `scroll-fade` and hint. Not defects, but note the lesson that a chart whose two ends both matter should be redrawn rather than scrolled.

## Flagged by the script, fine on screen

- SoftmaxScaling: `.control-group` has an empty second column (0 px) at this width; the layout is correct.
- KvCalc: 10 px column is a color swatch; the widget already has a phone layout.
- MtpBranch (15 px), PagedTable (19 px), SamplingLoop (21 px): narrow columns hold markers or index numbers.
- SwaReach: the slider value column is 12 px (`auto 16rem 2rem`); “1” fits. Not checked at the maximum of 14 layers, where the value has two digits.

## No findings

No finding in groups A–D (20): ModelDiagram (home), SoftmaxScaling, SinkEvict, AttnRoles, KvSteps, KvCalc, MqaBatch (after its fix), GqaHeads, GqaMerge, MlaCost, LmHeadTie, MropeIds, MtpBranch, PagedAlloc, PagedTable, RadixSchedule, SamplingLoop, SpecAccept, TokenizerWorkbench, VitPatch. KvSteps, GqaHeads and TokenizerWorkbench scroll sideways by design.

## Fix patterns (for the page reviews, not applied here)

1. **Sliders (A, B).** One container-query rule, as MlaCost and MqaBatch now do: below about 34 rem the label and value share the first row and the track takes the full width of the second. Since almost every widget names its slider `.slider` with the same three-column grid, this could become one shared rule for `figure .slider` in `global.css` instead of 21 copies; that is a design decision for the user.
2. **Bar charts with label and value columns (FlashIo, HiCacheBreakEven, LmHeadCost).** Put the row label above its bar below the breakpoint, as MqaBatch does.
3. **SVG text (D).** Redraw at the phone width from the same data (the tokenizer figure 7 pattern; see the lesson on redrawing charts), or give the SVG a minimum width inside a scrolling viewport (the GqaHeads and KvSteps pattern) when both ends do not need to be seen at once. Scaling the whole drawing is what makes the text illegible.
4. **Dense matrices (MhaHeads).** Fewer columns on phones (e.g. a head picker and one row at a time), or a scrolling viewport with a pinned first column.

## Fixes

### Shared slider rule (2026-12-12), groups A and B

The user chose one shared rule over per-page fixes. Every widget with a slider (29 widgets, 30 sliders) uses the same markup: `.slider` holding a `label`, the track (the range input itself, or a wrapper with the input and its `.ticks`) and an `output`, in one grid row. `src/styles/global.css` now has a `@container (max-width: 34rem)` block that:

- lays the slider out in two rows: label and value on the first, the track across the full width of the second (the layout MlaCost, KvCalc, VitPatch and CsaBlocks already used on their own);
- sets the slider to full width, so a slider in a flex row with other controls (SwaReach) does not shrink to its content;
- aligns the first tick to the track's left edge and the last to its right edge, since nothing beside the track absorbs a centered end label any more (every widget insets `.ticks` by the 9 px thumb radius; SinkExit and SmoothShift already did this on their own).

Selectors start with `figure.figure` so they outrank the widgets' scoped rules. Widget changes that came with it, CSS only unless noted:

- AttnRoles: removed its own narrow slider rule, which put the label on a row by itself and would have pushed the value into a third row under the shared rule.
- MqaBatch: removed the slider lines from its narrow rule (now shared); its chart rows keep their own narrow layout.
- DsaPick: its two ticks 2048 and 4096 both carry a note and sit about 60 px apart on a phone, so on narrow figures each note moves onto a second line under its number. The notes are now wrapped in a `span` (markup change, same text).
- MlaCost, KvCalc, VitPatch, CsaBlocks and SwaReach keep their own narrow slider rules; they agree with the shared rule and are now redundant, to be removed when those widgets are next changed.

Verified on the dev server, all 30 sliders, measured at 375 and 560 px (60 measurements): two-row layout, track 240–263 px wide at 375 px (previously as narrow as 29 px), label and value on the first row, no overlapping and no clipped text in any slider. At 768 px every slider keeps the original one-row layout. Screenshots at 375 px: SinkExit, DsaPick (with a tick selected), HcaRatio, SamplingKnobs, AttnRoles; SwaReach at 560 px with the slider at its maximum (14 layers); DsaPick at 1280 px unchanged. Type check 0 errors, tests 10/10, 92 pages built, 0 broken references.

Still to look at: HcaRatio's first two ticks (“1（不压）” and “4”) are close at 375 px, readable but with almost no gap.

### Collapsed chart columns (2026-12-13), group C: FlashIo, HiCacheBreakEven, LmHeadCost, MhaHeads

Each widget gets its own `@container` rule, since the four charts share no markup. The pattern for the three bar charts is the one MqaBatch uses: below 34rem the row label leaves its fixed column and moves above its bar, and the bar and the axis take the width left after the value column.

- FlashIo: `.chart` becomes `minmax(0, 1fr) 4.6rem`; the names move above the bars and the empty name before the axis is hidden; the legend starts at the left edge with tighter gaps. Also fixed in passing, because it shows plainly once the names sit above the bars: `.kernel-flow` used `var(--space-5)`, which `global.css` does not define (the scale is 1, 2, 3, 4, 6, 8, 12), so the whole `margin` declaration was dropped and the chart sat flush against the step list. It now uses `--space-4`. This also adds a 1 rem gap on desktop. `src/pages/paths/index.astro` uses the same undefined token; not touched here.
- HiCacheBreakEven: same layout change; each name and its link note share one wrapped line. On desktop a dashed line at the end of the recompute bar runs up through every row, with a fixed height (9.6 rem) that matches the desktop row heights. Once the names sit above the bars the rows have no fixed height, so on narrow figures that line is hidden and each bar carries a short dashed mark at the same position instead (a new empty `span.re-mark` in each track; markup change, no text).
- LmHeadCost: same layout change; the legend no longer indents to the bar column. The one remaining overlap was in the readout, not the chart: `tie_word_embeddings` (about 113 px) could not break inside its 83 px column and ran into the third column. It now has `<wbr>` after each underscore (markup change, same text).
- MhaHeads: below 30rem (where the desktop columns would leave the eight word columns under about 28 px) the rightmost column “最大的给了” is hidden, because the outlined peak cell in each row already shows the same word; the head and opening-share columns shrink to their numbers, and the opening-share header is held to two characters per line so it breaks as “开头 / 拿走”. Each word column is then 22 px at 375 px. Every two-character word (昨天, 书店, 了一, 小说) sits between one-character words, so a header slightly wider than its column still clears its neighbours. The two-character header width assumes Chinese text; it has to be revisited when the English edition gets this figure.

Verified on the dev server, every button state of each widget (FlashIo 5, HiCacheBreakEven 3, LmHeadCost 5, MhaHeads 2 modes × 4 layers), at 375, 560, 768 and 1280 px: 0 overlapping text, no text outside the figure body, no sideways scrolling. At 375 px the bar tracks are 179–189 px wide (previously 2–10 px) and the MhaHeads cells 22 px (previously 8 px). At 768 and 1280 px all four keep their desktop layout (MhaHeads also at 560 px uses the narrow one, with 44 px cells). In HiCacheBreakEven the per-bar marks sit exactly at the end of the recompute bar for all three models. Screenshots at 375 px of all four, HiCacheBreakEven also in the dark theme; FlashIo at 1280 px. Type check 0 errors, tests 10/10, 92 pages built, 0 broken references.

## Not covered

- Real phones, Safari and Firefox (Chromium emulation only); touch dragging was not tried.
- States other than the default, except where noted; dark theme.
- Information shown only on hover.
- Text rendered as HTML but smaller than the 0.7 rem floor (not measured).
