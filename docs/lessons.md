# Lessons

Judgments learned while reviewing and revising pages that apply beyond a single page. One per bullet, each tied to a concrete practice; details that only hold for one page stay in `docs/review/<component id>.md`.

## Numbers

- **Check numbers against identities.** Vocabulary size, merge count and embedding rows are related (256 + `merges` = base vocabulary; base vocabulary + `added` = rows actually used). When you change one, re-derive the others. If they don't add up, one of them is wrong.
- **No order-of-magnitude claims without a measurement.** A figure like “大约一个半 token 一个字” (about 1.5 tokens per character) can't be checked by readers and wasn't meant to be checked by the author; deleting it is better than keeping it. What follows directly from a definition (a Chinese character is 3 bytes in UTF-8) is fine to state.
- **Search the whole site before changing a number.** The same number often appears in the body, a table, a figure caption and the essence sentence; changing one occurrence without searching for the rest creates the next contradiction.
- **Recompute a merged table on one basis.** When pages that each had their own cost table become one comparison, rerun every row with the same script and the same unit (one layer, one step, the same lengths) instead of copying cells from the old pages; then check that the numbers the old pages printed still come out.

## Sources

- **One fact, one source.** If two sources disagree (say, two different section numbers in a paper), either reconcile them or explain that they are two different experiments — don't leave readers to discover the contradiction.
- **Claims about a paper must point to a location.** An equation number, table number, section number or commit all work; if you can't point to one, downgrade the claim to pending verification instead of stating it as a conclusion.
- **Keep simulated and measured data visibly separate.** Phrases like “图里这组矩阵” (the matrices in this figure) or “示意数据” (illustrative data) must be distinguishable at a glance from numbers measured on real models; otherwise an illustrative figure gets cited as an experimental result.
- **Generate figure data from the exact repository and revision the article cites.** A base model and its post-trained sibling can share `merges.txt` and `vocab.json` yet differ in added tokens and every weight; put the repository and revision in the generating script's usage line, and check the output against the cited files.

## Revising

- **Read a template's fixed text as a Chinese reader would before it spreads.** Stock section headings were translated from an English template once and then copied onto 40 pages, so one unidiomatic phrase became the site's most visible text; a template's fixed strings need the same scrutiny as a page title.
- **Check the rendered result, not just the type check.** A clean `astro check` only means the types are right. After a layout change, load the page and confirm the structure really changed (caption outside the frame, table title above the table); that is much closer to “it's fixed” than a passing check.
- **Explain each concept thoroughly on one page only.** Other pages link to it with one sentence instead of re-explaining; re-explanations drift away from the original sooner or later.
- **Merge pages for reading, keep components as data.** A merged article covers several components; each keeps its id, data, essence and section anchor, and every link goes through `pathOf()` to `<article>/#<id>`, so model pages, cards and search never have to know which components were merged.
- **Measure style changes, don't just eyeball them.** For centering or alignment, measure whether the left and right margins are equal. A `<p class="…">` inside the article body gets overridden by more specific rules such as `.prose p`; neither the build nor the type check reports it, and a quick look easily misses it.
- **When a rule has two branches, test both.** If the page currently has only one case (e.g. every caption fits on one line), temporarily inject data to exercise the other case; “we don't need it yet” is not a reason to skip verification.
- **Don't justify Chinese body text.** When a line mixes English words and inline code, justification spreads the leftover space between every pair of Chinese characters and the spacing becomes visibly uneven (worst with `text-justify: inter-character`). Left-aligned text with a ragged right edge reads better.
- **Scope global rules by where they apply, not by the page you're on.** A minimum width on every article table also stretches the small tables inside figures; “only tables with five or more columns” limits it to the tables that actually don't fit. After the change, measure every affected page across the site.
- **Separate the end of a page with whitespace, not a rule above every block.** A line above the takeaway, the related links and the previous/next links turns the end of the page into a stack of rules; type size and spacing already separate them.
- **Text inside a figure must not repeat the body.** If the same explanation appears in the caption, in a footnote inside the figure and in the body, readers read it three times. A figure keeps only what the body doesn't say.
- **Count the uses before changing a shared style.** First find how many places use it and how long their content is, then decide: numbered captions are one line, while the explanations on interactive-figure cards are 2–9-line paragraphs, so centering everything at once makes the latter unreadable.

- **Keep article styles out of figures.** Rules written for body text (`.prose em`, `.prose table`, the table scroll wrapper) also match elements inside static figures and silently add emphasis dots or empty margins; exclude `figure` in the selector instead of patching each figure.
- **Measure a global typography rule on every page at every width.** `word-break: keep-all` on table cells fixed one table at desktop but pushed about 25 tables on other pages past a 375 px screen; scan all pages before keeping such a rule, and scope it by width if needed.
- **Give Chinese quotes, ellipses and dashes a Chinese face.** With a Latin face first in the stack, “ ” … — take narrow Latin glyphs; map just those code points to the local Chinese face on Chinese pages, and leave ’ alone because it is also the apostrophe.
- **One visual vocabulary per page for tokens, bytes and IDs.** A token, a raw byte and an ID should look the same in every figure on the page, and the same token keeps the same color from figure to figure, so readers recognize objects instead of re-reading legends.

- **A pinned column needs column-aligned stops.** With a sticky first column, any free scroll position can hide the left part of a cell, and 151,669 reads as 1,669; snap columns to the pinned edge, make the end position column-aligned too (pad after the last column) and fade text where it slides under.
- **Choose a table's phone layout from its content.** Two or three columns of running text read best stacked (row title, then labeled cells); comparison tables with many short cells keep the grid and scroll; decide per table from measured text length, not one global rule.
- **Give column minimums from content, capped.** A minimum of “the widest cell on one line, up to about eight characters” stops Chinese from wrapping one or two characters per line without making short columns wide; measure after the web fonts load.
- **Redraw a chart for narrow screens instead of scrolling it.** If both ends of a curve carry the message, a second drawing from the same data at the phone's width keeps 12 px text and shows everything at once; scrolling hides one end.
- **One hint for everything that scrolls sideways.** Tables, figures and preset rows use the same arrow-and-text hint and right-edge fade, shown only while the content actually overflows, so readers learn it once.
- **Break short CJK labels by their own break points.** Outline entries with punctuation or spaces break only there (`keep-all` + `pretty`); entries without any are split evenly (`balance`); per-character wrapping leaves “……对 / 比”, and dictionary word segmentation split 分词器.
- **Render every locale before calling a figure done.** English labels are longer: on the home diagram four of them overlapped or ran out of the frame and had to be shortened to measured widths; a check in Chinese alone would have passed.
- **Render a control once and move it with CSS order if needed.** Two copies of a picker or live region shown by breakpoint duplicate focus targets and announcements; one element in DOM order, placed visually with `order`, keeps focus and reading order intact.
- **Check a title's first phrase against the phone line.** Headings use `keep-all`, so a run of Chinese breaks only at punctuation or spaces; if the run before “：” is longer than a 375 px line (about 10 characters for the h1), the next line starts with the colon. Shorten the phrase rather than patching break points.
- **Measure a new title on the real page, not on a copy of its text.** The site's Chinese–Latin spacing changes where a heading may break, so a title that wraps cleanly as plain text can still split “KV / cache” or “IO / 感知” on the page.
- **Keep pinned first columns short.** On phones a table's first column stays put while the rest scrolls; a long row label there leaves no room for the numbers, so define long names in the sentence above and use short labels in the table.
- **Lay out shared controls with one shared rule.** Thirty sliders in 29 widgets each had their own three-column grid and only five had a narrow layout; one container-query rule in `global.css`, keyed on the common markup, fixed all of them at once. When a new widget gets a slider, use the same markup (`.slider` > label, track, output) instead of a new narrow rule.
- **Use only the spacing tokens `global.css` defines.** The scale skips 5, 7 and 9–11; `var(--space-5)` is undefined, and an undefined `var()` drops the whole declaration, so `margin: 0 auto var(--space-5)` also lost its centering and FlashIo's chart sat flush against the list above it.
- **A mark meant to span several rows should not have a fixed height.** HiCacheBreakEven's reference line was 9.6 rem tall to match its desktop rows and stopped short once the narrow layout made rows taller; draw such a reference per row, or position it against the container that holds all the rows.
- **Pass data to a figure's CSS as custom properties, not as inline geometry.** An inline `height`, `bottom` or `flex` beats every stylesheet rule, so a narrow layout cannot turn a vertical bar into a horizontal one; `style="--now: 12.8"` with `height: calc(var(--now) * 1%)` in the stylesheet lets each layout use the same value its own way (SamplingKnobs, AttnQkv, RadixTree).
- **`text-align: center` does not center text wider than its box.** Overflowing text spills to the inline end only, so AttnQkv's percentage labels, each in a box one 26 px column wide, sat to the right of their bars and ran into the next label; center an absolutely placed label with `left: 50%` and a transform, or give it room.
- **Size SVG text in rendered pixels, not drawing units.** A label of 10 units in a 690-wide viewBox renders at under 4 px in a 263 px figure; when the scale drops below about 0.8, draw a second, narrow drawing from the same data and switch with a container query instead of shrinking the wide one (group D, 28 widgets). Check desktop too: a drawing placed beside a table is often shown at 0.7×.
- **Give each copy of a drawing its own `<marker>` and `<pattern>` ids.** When two SVGs share an id and the first is `display: none`, the reference resolves to the hidden one and nothing paints, so arrowheads and hatching vanish from the visible drawing.
- **Keep a legend swatch and its label in one inline box, and keep control labels on one line.** Otherwise a narrow figure wraps between a swatch and its text, breaks “直接累加（线性注意力）” inside its button, or stacks a two-character group name one character per line.
- **Snapshot every state before a change that must not change the output.** Moving text into resources should leave the page byte-for-byte the same; recording each state's text, aria labels and markup before the change and diffing afterwards proves it for every state, which looking at a few screenshots cannot.
- **A table title changes how the table's first column behaves.** Under a title the first column does not wrap, and on phones it is pinned while the rest scrolls, so a sentence or a qualifier in that column can cover the whole table at 375 px (position-encoding table 1: 310 px pinned in a 292 px box); keep first-column cells to names and move the rest into other columns or the text.
- **Restart the dev server after changing `articles.ts` or a rehype plugin.** Both are loaded with the Astro config, so a running dev server keeps the old anchors and article list; review such changes on a fresh build.
- **Moving markup text into a string is not neutral.** Svelte 5 drops the leading and trailing spaces of static text in an element but keeps them in `{expr}`, and tags inside a string render as text, so `<small> 维</small>` gained a space and a caption showed `<code>` literally; trim such strings and keep elements in the component.
- **Keep semicolons out of comments inside `interface Props`.** The /widgets/ catalog splits fields at `;`, so `locale?: Locale; // page language; …` made it report the props as unreadable.
- **Zero page overflow does not mean a widget works on phones.** A figure clips its own content, so fixed label and value columns can squeeze a chart or slider to nothing with no page scroll at all (MqaBatch's bars had zero width at 375 px since publication); look at each widget at 375 px and measure its parts, not just the page.

## Review

- **Every question must land somewhere in the article.** After answering, decide whether it belongs in the article and name the section it goes into; an answer that only lives in the chat lets the next reader trip over the same question.

## Reader edition (2026-12-15)

- **Keep redirect CSS local to its document:** styles imported through a shared route can silently reduce the reading width of unrelated pages even when nothing overflows the viewport.
- **Test the counterfactual as well as the arithmetic:** include two distinct groups, a crossing of a block boundary or an update on either side of the relevant threshold.
- **Separate label orbits in direction diagrams:** equal vector directions are a valid state and must not cause two labels to cover each other.
- **Check ID uniqueness as well as fragment existence:** rendering the same inline SVG twice can silently redirect its pattern or clipping references.
- **Treat a scrollable inline formula and its closing punctuation as one wrapping unit:** Chinese line-breaking rules alone do not keep punctuation attached to an inline box.

## Illustrated atlas (2026-12-15)

- **Check the axis, not just the total.** Two mistaken factors can cancel in a byte estimate, and equal packed byte counts can hide opposite packing directions.
- **Make measurements identifiable.** Record the exact checkpoint, processor versions, input construction and output, keeping derived slots and projected memory separate from actually produced tensors.
- **Exercise the real worker.** A preset can work with no vocabulary loaded, so validate a non-preset input against the pinned tokenizer and inspect the selected byte range.
- **Keep a byte atomic.** A horizontally scrolling ruler still needs non-shrinking cells, or inherited emergency wrapping can split every two-digit byte vertically.
- **Validate a merge with the original bookmarks.** A target can exist but point to the wrong example if the original articles used identical heading IDs.
- **Check a fresh development response after recording new evidence.** Reading a public file once at module load can leave stale data in the dev server even when a clean build succeeds.

## Illustrated index and subject colors (2026-12-16)

- **Keep subject and data colors independent:** a key stays a key when the reader moves from an attention diagram to an infrastructure article.
- **Use the available track width:** a gallery, an article and a resizable sidebar can give the same widget different space at the same viewport width.
- **Check actual glyph bounds:** compare SVG labels to their view box on screen and inspect individual HTML text runs so a deliberate second line is not mistaken for a split number.
- **Test navigation during state changes:** a delayed height animation above the target can undo the reader's chapter jump.

## Evidence and comparison (2026-12-16)

- Do not use an unchanged field name or output shape to infer an unchanged architecture; trace the field into the consumer.
- Cross a real storage boundary in a sparse-attention example, because candidate count, retained bytes and measured traffic can move in different directions.
- Test an unavailable reward separately from a genuine zero and from an entirely constant group.
- Verify that a pinned file exists at that revision, not just that the repository or a nearby architecture exists.
- A reset acknowledgement must clear on the next interaction, even when its visual timer has not expired.

## Model entry points (2026-12-16)

- A shortcut can repeat a destination but must not own a second place in the reading sequence, a second count or a second current marker.
- Verify current-link visibility after a saved disclosure finishes reopening, not just on initial navigation.
- Never transfer usage, evaluation or user reports between checkpoints just because the configuration and reference code match.

## Model-specific reading paths (2026-12-16)

- A successful link check is insufficient: verify the visible heading, example scope and reverse link after activating the card.
- Keep the actual mechanism, its closest general lesson and a comparison-only destination distinct in data as well as in typography.
- Test a short prefix and both sides of a block boundary before interpreting a fixed-size selector output as a count of usable keys.
- Check key storage separately from key scoring, selection granularity and measured memory traffic.

- Carry technical paints on the data role, not a subject, SVG child index, coordinate or localized label.
- Test light and dark heat labels against the mixed cell paint, including mid-scale values and reduced-motion state changes, not just against the page canvas.

## Grouped discovery and worked traces (2026-12-17)

- In an illustrated index, let the family size determine only how many shared tracks it occupies, not the scale of each illustration.
- When a trace stores the next operation, attribute the resulting state to the previous transition and recompute the completed count from the symbols remaining.
- An input token's function in a rendered prompt is not its tokenizer `special` flag.
- Test native fragment jumps after history restoration and inspect the selection indicator during the first frames, including with reduced motion enabled.

## Compact controls and real examples (2026-12-17)

- Measure header hit rectangles on both sides of each breakpoint with reserved actions hidden and visible, not just the icons at a typical phone width.
- Switch a diagram and its pan controls using the same available-width condition, and verify the smallest labels with actual font metrics.
- Render the first worked input through the same encoding path as the editor, and never reset an edited draft on visibility or hash changes.
- For a deep link into a long illustrated page, test a cold visit with smooth scrolling enabled and verify the prompt, not just any visible portion of the widget.

## Linked directory entries (2026-12-17)

- Test the space between adjacent deep links as well as the links themselves when extending an article link across its container.
- Inspect actual line breaks at the width where a new grid column fits, not only at common screen sizes.

## Shared frame, local measure (2026-12-17)

- When capping a page's inner width, measure the actual drawing after padding and check that viewport-dependent navigation gaps stop growing before they squeeze search.

## Model reading paths (2026-12-17)

- Label layer strips along the axis that actually changes between layers; a mask and a head-sharing scheme can apply simultaneously.
- Keep cache accounting independent of how an explanation is worded, and test the boundary where another index group becomes complete.

## Article reading position (2026-12-18)

- Test the first cold landing, reload and Back after a deliberate scroll as distinct behaviors; an unchanged URL does not imply an unchanged reading position.
- Keep scroll alignment space out of intrinsic table measurements, then check the following paragraph and the last column across consecutive frames.

## Tokenizer examples (2026-12-18)

- Test the exact text including trailing line breaks, every token ID and the unchanged suffix; matching token counts alone cannot establish correctness.
- A single-model experiment should depend only on that model's resources, even when another tokenizer is available for comparison.

## Repository examples (2026-12-18)

- Follow the actual file-page controls and parse the resulting data: a large-file pointer and an inline JSON document can both be labeled Raw.
- Match profile examples by repository and full revision, and name any changes in punctuation or displayed dimensions before readers follow a link.

## Model behavior (2026-12-20)

- Test a template flag and a generation override separately: a change in input IDs does not establish a change in sampling settings.
- Keep file lookups available without making a storage detail the reason to explore a model.

## Agent traces (2026-12-20)

- Label scripted decisions before showing a trace and change one observation at a time to distinguish tool execution from what reaches the model.
- Check the test process, the client event and the follow-up payload separately; a completed turn is not proof of task success.
