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
- **Zero page overflow does not mean a widget works on phones.** A figure clips its own content, so fixed label and value columns can squeeze a chart or slider to nothing with no page scroll at all (MqaBatch's bars had zero width at 375 px since publication); look at each widget at 375 px and measure its parts, not just the page.

## Review

- **Every question must land somewhere in the article.** After answering, decide whether it belongs in the article and name the section it goes into; an answer that only lives in the chat lets the next reader trip over the same question.
