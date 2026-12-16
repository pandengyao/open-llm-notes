# Widget audit at 375 px

Date: 2026-12-12
Scope: every interactive widget in `src/components/widgets/` (61, all used by at least one article) and `src/components/home/ModelDiagram.svelte`, on the 41 Chinese article pages that use them and the home page. There are no English article pages yet, so only the Chinese locale was checked.
Status: Groups A and B fixed locally by one shared slider rule; four of the seven group C widgets (FlashIo, HiCacheBreakEven, LmHeadCost, MhaHeads) fixed (see “Fixes”); approved for release by the user on 2026-12-13 (“可以提交发布”). SamplingKnobs, RadixTree and AttnQkv (group C) were still being fixed in another session at release time and were left out of it; they were fixed afterwards (see “Fixes”, second round) and approved for release by the user on 2026-12-13 (“可以提交发布”); they change three published pages (sampling, radix-attention, attention). Group C is done. Group D (SVG text) is fixed for all 28 widgets (see “Fixes”, third round) and approved for release by the user on 2026-12-13 (“可以提交发布”); it changes 22 published pages. The slider fix changes the phone layout of 29 widgets on 25 pages, 24 of them already published (the KV-sharing article is not yet); the chart fixes touch four published pages, three of them not affected by the slider fix (flash-attention, hicache, lm-head; mha is), so 28 pages in all, 27 of them already live.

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

### Collapsed chart columns, second round (2026-12-13), group C: SamplingKnobs, RadixTree, AttnQkv

Done in a separate session after the first round was released; layout and text-free markup only, no reader-facing text changed. Afterwards the wording of RadixTree and SamplingKnobs was revised in the main session (see `review/site-wording.md`, section 4), then those two were checked again at 375 and 1280 px; AttnQkv's text was read and left as it is.

- SamplingKnobs: twelve vertical bars at 375 px left about 15 px a column, so 31 pairs of labels overlapped and all twelve column labels were cut. At tablet width the desktop layout also cut “华盛顿” and “洛杉矶” (opening “中国的首都是…”, about 42 px a column at 768 px). Below 44rem each column now becomes a row: label on the left, a horizontal bar on the same linear scale (the dashed outline is still the distribution at temperature 1 before truncation), the percentage in a right-hand column. The bar, outline and label positions used to be inline `height`/`bottom` styles; they are now custom properties (`--before`, `--now`, `--top`, `--track-h`) read by the stylesheet, so the narrow rule can turn the same values into widths (markup change, no text; desktop geometry identical). Below 34rem the four mode buttons keep their words on one line (they broke as “温 / 度”, “top- / k”), and the sampled tokens go under the button instead of into a 130 px column beside it. Also fixed in passing, at every width: a sampled token could break across two lines (“小 / 说”, seen at 375, 768 and 1280 px); each token is now `inline-block`.
- RadixTree: part widths were proportional to the token count (floored at 260) with a zero basis, so short parts got about 22 px at 375 px and their text was cut at both ends; at 768 px “系统提示 1,200” in request 4 was cut by about a pixel. Below 44rem each part first takes the width of its text, the remaining width is still shared by token count (so “文档 A” stays the widest when there is room), and the parts wrap onto a second line when they do not fit (request 4 at 375 px). The inline `flex` became a `--grow` custom property for this (markup change, no text). Stacking the “这条请求” label above the bar stays at 34rem.
- AttnQkv: the audit had this as two touching labels; measured in all eight states it was 6–7 overlapping pairs each. The nine columns are 26 px at 375 px and labels like “10.7%” are about 35 px; and since `.pct` was a box exactly one column wide, `text-align: center` did not center the overflowing text, which spilled to the right only. Below 26rem (the existing breakpoint) each column now becomes a row: the word with its tag (“分隔符”, “自己”) under it, a horizontal bar on the same scale, and the percentage in a right-hand column. The bar height became a `--h` custom property on the track (markup change, no text). 26rem keeps the desktop layout at 560 px and up, where the labels fit.

Verified on the dev server with transitions disabled, at 375, 560, 768, 1024 and 1280 px, every state: SamplingKnobs both openings × four modes × eight slider stops, plus three draws per mode (88 states per width), RadixTree all six steps, AttnQkv two modes × four layers; every run hydrated. 0 overlapping text, nothing outside the figure body, nothing clipped or cut with an ellipsis, no sideways scrolling, no sampled token broken across lines. Layouts: SamplingKnobs rows up to 768 px, columns at 1024 and 1280; RadixTree wrapping up to 768 px, proportional one-line bar at 1024 and 1280; AttnQkv rows at 375 px only. AttnQkv bar widths match their values to within 1 px; the desktop bars are unchanged (98.1 % is 157 px of the 160 px track, labels 6 px above). Screenshots: all three at 375 px, SamplingKnobs at 375 px in the dark theme (min-p 0.1 after a draw) and at 768 px, RadixTree request 4 at 375 px, AttnQkv at 1280 px. Type check 0 errors, tests 10/10, 92 pages built, 0 broken references.

### SVG text, group D (2026-12-13): all 28 widgets

Asked: “接着修 SVG 小字”. The pattern is the tokenizer figure 7 one: each widget draws its SVG twice from the same data and state, a wide drawing for desktop and a narrow one about 300 units wide for phones, and a `@container` rule shows one of them. The narrow drawing is capped at 18–20rem, so 12-unit text renders at 10–12 px from 375 px up to the breakpoint. Where the two drawings share most of their markup, it lives in one Svelte snippet that takes a geometry object (positions, sizes, which labels to show); a `<pattern>` or `<marker>` gets one id per drawing, because the copy inside the hidden SVG does not paint. Where a drawing only carried a heading or a caption, the text moved into HTML instead. The switch sits at 34–40rem of figure width (26 and 28rem for EmbedTable and EngramHash), chosen per widget from where the wide drawing's text drops below about 9.5 px; for reference the figure is 263 px wide at a 375 px viewport, 611 px at 768 and 662 px at 1280.

| Widget | Narrow layout |
|---|---|
| FlashOnlineSoftmax | No second drawing: the plane's labels are 12.5 units (they were sized for full width but the plane is shown at about 0.8× beside the table), 11 below 36rem |
| HcGain | Stacks below 42rem (was 34rem); chart text 13.5–14.5 units; cell values 12 px below 30rem |
| EmbedTable | Narrow heatmap with 17 columns and a shorter label column below 26rem |
| EngramHash | Cell strip wraps at 10 per line instead of 19, lines balanced (11 cells → 6 + 5) |
| MoeRoutingBias | The sparkline takes its own row in the readout below 34rem, axis text 11 px |
| DsaPick | “最早” and “当前词 →” moved out of the SVG into HTML; the SVG has no text left |
| MhaCost | The two captions moved into HTML; the strip stretches to the width (`preserveAspectRatio="none"`, non-scaling strokes) |
| RadixTree | Narrow drawing is an indented outline (one node per row, parent above child) instead of a left-to-right tree |
| HcaRatio | Narrow bar with segment labels above it and swatches; headings and the zoom caption moved into HTML |
| CsaBlocks | Narrow token map with 7.2-unit cells; row names on their own lines |
| ResidualAblate | Narrow chart, 300 units, same log scale and ticks |
| ResidualDepth | Output panel under the input panel |
| NormCompare | Each row's name and description on a line above its bars |
| MambaScan | Row labels become step numbers, section labels go on their own lines, the per-token a values become one sentence (“A、B、C 是 .497，其余 .995”; a is constant within each kind of token), and the notes beside the matrix go under it |
| DeltaWrite | Write list and read-back side by side, the matrix under them |
| DeltaCapacity | Row names above each chart; the bottom caption on its own line |
| KdaDecay | Rows labeled with α only (header “α”); both headings on two lines |
| ChunkBudget | Lane names above the lanes, the two scale bars on a line each; the first-token note is centered under its line and kept inside the drawing |
| BatchSlots | 15.5-unit cells, step numbers on odd steps only, caption on two lines |
| EpFanout | The grid alone across the width, notes above and below |
| SmoothShift | Weight panel under the activation panel, each with its own y labels |
| GptqSteps | Output panel under the weight panel |
| QuantGrid | Narrower columns, taller plot; code labels thinned to every 2nd (or more) code when their spacing is under 1.15× the font size |
| AwqScale | The four label rows get headers on the left (权重 w, 输入 ×, 缩放 s, 误差占比) and the columns hold only numbers, in their shortest form (0.9, −1) |
| YarnBands | The YaRN band names go above the plot on two lines, each inside its band; legend on two rows |
| NopeCount | The output bars sit right beside the matrix rows they belong to; captions shortened or split |
| SwaReach | 6.5-unit cells, rows labeled with the layer number (header “层”) |
| RopeRotation | The score curve under the circle |

Some wide drawings were also small on desktop, and their text was raised: SmoothShift (8.5 px at 1280, now 10.8), MambaScan (value labels 9–9.5 → 10 units), FlashOnlineSoftmax (9–9.5 → 12.5 units), HcGain (10.5 → 14.5 units), MoeRoutingBias (10 → 14 units), ResidualAblate (10.5 → 11 units), QuantGrid (9.5–10 → 11 units), DsaPick and RadixTree.

Also fixed in passing, in the same widgets:

- Controls that broke inside a button or squeezed a group name to one character per line at 375 px: DeltaWrite and RopeRotation (mode buttons), KdaDecay (dimension tabs), BatchSlots (“一组请求”), NopeCount (“遮罩”, “输入” now sit on their own line above their buttons).
- Legends whose swatch landed on a different line from its label: SmoothShift, QuantGrid, AwqScale (each swatch and label are now one unit).
- GptqSteps: the compensation arrow covered the “0.6” label of w₂; it now lands between the old and new position. The w subscripts went from 8 to 10 units.
- AwqScale: “误差占比” started 12 units left of the drawing; the label column is wider.
- ChunkBudget: the axis title sat above the SVG box (y = 6 with 11.5-unit text); the wide viewBox now starts at y = −8.
- DsaPick: the four remaining 不挑时 became 不做选择时, as in the article (see `review/site-wording.md`).

New reader-facing text exists only in the narrow drawings, where a label had to be shortened or split: MambaScan (第 i 行：第 i 步的状态里各词占多少; the a-value sentence), AwqScale (row headers), NopeCount (注意力权重：行是当前词，列是被看的词; 输出), EpFanout (the notes regrouped into two lines), YarnBands (band names split), KdaDecay (α header), SwaReach (层), BatchSlots (caption split). Everything else reuses the existing strings.

Verified on the dev server with transitions disabled, every button state and three slider positions of each widget, at 375, 414, 768 and 1280 px: smallest SVG text per widget 9.9–12.3 px at 375 px (was 3.1–8.9), and at least 9.7 px at the other three widths; 0 overlapping text, no text outside its drawing, no sideways scrolling. QuantGrid's code labels checked in all 12 bit-width × granularity combinations. Screenshots at 375 px of every widget, several in more than one state (RadixTree request 4, DeltaWrite step 4, KdaDecay slowest pair, SmoothShift and QuantGrid after a change, GptqSteps step 2, YarnBands with YaRN). Type check 0 errors, tests 10/10, 92 pages built, 0 broken references.

Not done: the figures' text is still hard-coded Chinese (locale migration, see `review/site-wording.md` section 3); dark theme not checked for these widgets (no colors changed); ResidualDepth's wide arrow between the panels is a zero-length path that shows only its head, as before.

## Not covered

- Real phones, Safari and Firefox (Chromium emulation only); touch dragging was not tried.
- States other than the default, except where noted; dark theme.
- Information shown only on hover.
- Text rendered as HTML but smaller than the 0.7 rem floor (not measured).

## 2026-12-16 · Tick labels and diagram bounds

**Question.** Does a clean page-width check also mean the labels are readable?

**Answer.** No. At the right edge, an absolutely positioned label could break `1M` or `256` into separate lines. At 320 px the gallery also squeezed an expert count into a model annotation. The shared slider style now treats each number as a unit; notes get their own line on short tracks. `MqaBatch` marks intermediate stops without printing all ten labels on the smallest screens. The selected value and all ten positions remain available. `KvCalc` adjusts label density to the track, not the page, and keeps memory units together. The `MoeRoutingBias` sparkline and `CsaBlocks` map reserve room for the first and last glyphs.

**Where and checks.** `src/styles/global.css`, `src/components/widgets/`, the corresponding locale resources and `scripts/check-reading.py`. The gallery is static, so its tests measure default tick and SVG bounds only. Interactions were tested separately on the real article pages. The local Chrome sweep included the gallery, KV cache, expert parallelism and MoE routing from 320 to 1440 px. The two themes were also exercised at 320, 375, 390, 768, 1024 and 1440 px.

**Follow-up.** On the local production build, seven sliders covered 936 combinations of stop, width and theme. All six MoE bias settings retained eight experts, with bar lengths matching the underlying shares and rounded labels, and two assignments per token in total. The focus ring now encloses the ticks rather than crossing them. Home and End were checked on the MoE, MQA and HCA sliders at eight widths. These are rendering and interaction checks, not new measurements of model performance.

**Status: Open for discussion.** Part of the [**visual release under review**](home.md), not a change to the numerical models.
