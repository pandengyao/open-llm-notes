# Lessons

Judgments learned while reviewing and revising pages that apply beyond a single page. One per bullet, each tied to a concrete practice; details that only hold for one page stay in `docs/review/<component id>.md`.

## Numbers

- **Check numbers against identities.** Vocabulary size, merge count and embedding rows are related (256 + `merges` = base vocabulary; base vocabulary + `added` = rows actually used). When you change one, re-derive the others. If they don't add up, one of them is wrong.
- **No order-of-magnitude claims without a measurement.** A figure like “大约一个半 token 一个字” (about 1.5 tokens per character) can't be checked by readers and wasn't meant to be checked by the author; deleting it is better than keeping it. What follows directly from a definition (a Chinese character is 3 bytes in UTF-8) is fine to state.
- **Search the whole site before changing a number.** The same number often appears in the body, a table, a figure caption and the essence sentence; changing one occurrence without searching for the rest creates the next contradiction.

## Sources

- **One fact, one source.** If two sources disagree (say, two different section numbers in a paper), either reconcile them or explain that they are two different experiments — don't leave readers to discover the contradiction.
- **Claims about a paper must point to a location.** An equation number, table number, section number or commit all work; if you can't point to one, downgrade the claim to pending verification instead of stating it as a conclusion.
- **Keep simulated and measured data visibly separate.** Phrases like “图里这组矩阵” (the matrices in this figure) or “示意数据” (illustrative data) must be distinguishable at a glance from numbers measured on real models; otherwise an illustrative figure gets cited as an experimental result.

## Revising

- **Check the rendered result, not just the type check.** A clean `astro check` only means the types are right. After a layout change, load the page and confirm the structure really changed (caption outside the frame, table title above the table); that is much closer to “it's fixed” than a passing check.
- **Explain each concept thoroughly on one page only.** Other pages link to it with one sentence instead of re-explaining; re-explanations drift away from the original sooner or later.
- **Measure style changes, don't just eyeball them.** For centering or alignment, measure whether the left and right margins are equal. A `<p class="…">` inside the article body gets overridden by more specific rules such as `.prose p`; neither the build nor the type check reports it, and a quick look easily misses it.
- **When a rule has two branches, test both.** If the page currently has only one case (e.g. every caption fits on one line), temporarily inject data to exercise the other case; “we don't need it yet” is not a reason to skip verification.
- **Don't justify Chinese body text.** When a line mixes English words and inline code, justification spreads the leftover space between every pair of Chinese characters and the spacing becomes visibly uneven (worst with `text-justify: inter-character`). Left-aligned text with a ragged right edge reads better.
- **Scope global rules by where they apply, not by the page you're on.** A minimum width on every article table also stretches the small tables inside figures; “only tables with five or more columns” limits it to the tables that actually don't fit. After the change, measure every affected page across the site.
- **Separate the end of a page with whitespace, not a rule above every block.** A line above the takeaway, the related links and the previous/next links turns the end of the page into a stack of rules; type size and spacing already separate them.
- **Text inside a figure must not repeat the body.** If the same explanation appears in the caption, in a footnote inside the figure and in the body, readers read it three times. A figure keeps only what the body doesn't say.
- **Count the uses before changing a shared style.** First find how many places use it and how long their content is, then decide: numbered captions are one line, while the explanations on interactive-figure cards are 2–9-line paragraphs, so centering everything at once makes the latter unreadable.

## Review

- **Every question must land somewhere in the article.** After answering, decide whether it belongs in the article and name the section it goes into; an answer that only lives in the chat lets the next reader trip over the same question.
