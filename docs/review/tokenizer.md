# Tokenizer review record

Page: `src/content/topics/zh/tokenizer.mdx`
Status: All five steps of the review process are done. The user confirmed release on 2026-12-12 (“提交发布吧”). Open items below stay open; Safari and Firefox were not checked before release.

Rounds are listed in chronological order. Chinese text in quotes is the page wording at the time.

## 2026-12-09 Expansion: the files that make up a real tokenizer

The article was expanded around “what files make up a real model's tokenizer”, from 135 to about 200 lines.

| # | Question | Answer | Where it landed | Status |
|---|---|---|---|---|
| 1 | What is a tokenizer inside a model repository? | A few text files: `tokenizer.json` (authoritative), `merges.txt` + `vocab.json` (the legacy format for the slow tokenizer), `tokenizer_config.json` (runtime parameters), `config.json` (vocabulary size on the model side) | New section “分词器是几个文件，不是一个程序” (later renamed “分词器的文件组成”) | Resolved |
| 2 | Why are there two copies of the rules, and which one takes effect when edited? | The fast tokenizer reads `tokenizer.json` by default; editing only `merges.txt` has no effect, and if the two disagree, the same model tokenizes differently depending on how it is loaded | Same section, “three common pitfalls” | Resolved |
| 3 | What are special tokens and where do they come from? | `added_tokens` assign IDs directly and match as a whole; 26 in total (151,643–151,668); `<|im_start|>` / `<|im_end|>` together with `chat_template` form the chat format; `eos_token` is `<|im_end|>` | New section “特殊 token：从 151,643 号起” (later renamed “特殊 token”) | Resolved |
| 4 | Why does the embedding matrix have more rows than the vocabulary? | 151,643 + 26 = 151,669; the embedding has 151,936 rows, so 267 rows are unused | Same section | Resolved |
| 5 | How do other models' tokenizers differ? | Starting point (bytes vs. SentencePiece's `▁`), whether there is byte fallback, and vocabulary size, which drives Chinese compression; three file formats: `tokenizer.json`, `.model`, `.tiktoken` | New section “同样的活，别的模型怎么做” (later renamed “不同模型的分词器对比”) | Resolved |

Also: removed the unused `Predict` import; added a sentence on how the files relate to the `takeaway`; laid out figure 1 with tokens on one row and IDs aligned on the next; moved figure captions outside the frame and table titles above the tables (paper style).

Correction: an earlier version of this record said “`fig1` is never used and the page has no figure 1”. That was wrong. `fig1` is rendered by [`src/pages/[...slug].astro`](../../src/pages/[...slug].astro) as the tokenizer page's lead figure and was on the page all along. I had inserted a second one in the body, so figure 1 appeared twice; the copy in the body was removed and only the lead figure remains.

### Where the numbers come from

- 256 + `merges` 151,387 = 151,643 (base vocabulary), consistent with `public/tokenizer-data/qwen3-c1899de.json.gz`.
- 26 `added` entries with IDs 151,643–151,668, from the same data; 151,936 − 151,669 = 267.
- The `tokenizer_config.json` values (`model_max_length` 131072, `add_bos_token` false, `eos_token` `<|im_end|>`, `pad_token` `<|endoftext|>`, a `chat_template` present) are taken from the original file on the main branch of `Qwen/Qwen3-0.6B` on Hugging Face.
- Repository revision `c1899de` is taken from the model page's file list.

### Pending verification

- [x] (Resolved 2026-12-10 by item R6 of the external review: 14 of the 26 added tokens are marked `special`.) The old page said “22 个特殊 token” (22 special tokens). `added_tokens_decoder` actually has 26 entries; 22 may have been the length of `additional_special_tokens` (which excludes eos, pad, etc.). The page now says 26 and describes them as added tokens; distinguishing “22 marked special” would have required checking every entry's `special` field in the raw `tokenizer.json`.
- [ ] Why do the 267 extra embedding rows exist (alignment? reserved?). Only the arithmetic can be checked: 151,936 = 1187 × 128, i.e. padded exactly to a multiple of 128. No official explanation for the padding was found, so it is speculation and stays out of the article. The article now only says “no token corresponds to them, but they still get scored”.
- [ ] “GPT-2 era: two text files; later the tokenizers library merged them into one tokenizer.json” is a general history with no specific version number or documentation link.
- [x] The specific Chinese compression ratio (the old text said cl100k needs “约一个半 token 一个字”, about 1.5 tokens per character) was not measured: on 2026-12-09 it was deleted. The article keeps only what follows directly from UTF-8: with no applicable merge, one Chinese character is 3 byte tokens.
- [ ] `padding_side` is not set in `tokenizer_config.json`; the article only says parameters such as the padding direction exist and asserts no default.

## 2026-12-10 Centering figure captions and table titles

| # | Question | Answer | Where it landed | Status |
|---|---|---|---|---|
| 6 | Can figure captions and table titles be centered? | Common paper practice: centered when they fit on one line, full-width and justified when longer, never centered line by line. All 9 figure captions and 2 table titles on this page fit on one line, so all are centered | `.fig-caption` in `TkFigure.astro` and `.table-caption` in `global.css`: `width: fit-content` + `margin-inline: auto` | Resolved |

- After the first change the table titles were still not centered: they are written as `<p>`, and the more specific `.prose p { margin: 0 0 1.15em }` in the article overrode `margin-inline: auto`. Changing the selector to `.prose .table-caption` fixed it. Neither the build nor the type check shows this; it was found by measuring the left and right margins.
- The multi-line branch isn't used on this page yet, so long text was injected temporarily into a caption and a table title: 3 lines at 1280 px and 5 lines at 375 px, both full-width (zero side margins) and justified.

## 2026-12-10 Polish: layout, text, figures

The user's requirements: a simple page without too many elements (in particular no stack of rules at the end); coherent, lean, non-redundant explanations; well-drawn figures; no AI flavor. Scope still limited to the tokenizer page.

| # | Problem | Change | Where it landed |
|---|---|---|---|
| 7 | Five horizontal rules at the end of the page | The takeaway, related links and previous/next links no longer draw rules and are separated by whitespace; removed the “全部组件讲解” block that duplicated the sidebar | `Topic.astro`, `RelatedTopics.astro`, `PrevNext.astro` |
| 8 | Two headings stacked at the top | Removed the “先看结果” heading; figure 1 now follows the lead directly; one fewer TOC entry | `src/pages/[...slug].astro` |
| 9 | The body, the essence and the takeaway repeated each other | The takeaway is compressed to one sentence; all metaphors (glasses, screwdriver, building blocks, parrot, free lunch) removed; zero em dashes | `tokenizer.mdx`, rewritten throughout |
| 10 | Figures and the text around them said the same thing | Figure 2 lost its per-row notes, figures 5 and 6 lost their footnotes, figures 4 and 7 keep only footnote information the body doesn't have | `TkFigure.astro` |
| 11 | The right half of figure 1 was cut off on phones | On narrow screens it switches to a wrapping layout in which each token and its ID form one column | Same file, `@container` |
| 12 | Large empty first column in figures 3 and 4 | The article-table rule “first column 9rem” also applied to tables inside figures; that global rule was deleted | `global.css` |
| 13 | Figure 7 squeezed until unreadable on phones | The card scrolls horizontally and the curve keeps its 40rem size; the y-axis title is vertical and no longer collides with the starting label | `TkFigure.astro` |
| 14 | “加载时” in table 1 broke onto two lines | Tables under a table title get a 5.5rem minimum width on their last column | `global.css` |
| 15 | After removing the 29rem minimum width, table 2 showed one character per line | Scoped by column count: tables with five or more columns get 29rem, the table under a table title gets 24rem | `global.css` |

Numbers unchanged: the 43 characters, 11 tokens, 57 byte tokens and 151,387 / 151,643 / 151,936 / 267 in the article were not touched. Page height went from 13,874 px to 12,656 px (at 375 px from 20,129 to about 18,000).

### Pitfalls found by measuring in this round

- `overflow: clip` on `.tkf .figure-body` overrode the global `@container { .figure-body { overflow-x: auto } }`, so figure 7's 480 px chart was clipped instead of scrolling.
- The article-table rules `td:first-child { width: 9rem }` and the narrow-screen `min-width: 29rem` also applied to tables inside figures, which gave figures 3 and 4 large empty space and horizontal scrolling.

## 2026-12-10 External review: 18 comments checked one by one

Another session sent the page to an external model for review, which produced 18 comments. Each was checked against the data and the source code: **17 hold, 1 does not**, and all accepted ones landed in the article. These items are numbered R1–R18 to keep them apart from the main sequence.

| # | Comment | Verdict | Change |
|---|---|---|---|
| R1 | “`vocab_size` not matching the tokenizer vocabulary causes an error or zero-padding” contradicts the 267 rows on the same page | Holds. 151,936 rows vs. 151,669 tokens is exactly a mismatch that does not error | Now: `vocab_size` is the number of matrix rows; only out-of-range IDs fail, and extra rows are simply unused |
| R2 | “The model never uses the 267 rows” is inaccurate | Holds. The output layer shares the embedding, so these rows still get scored | Now: normal tokenization never produces these IDs, but scoring still covers them and generation usually masks them |
| R3 | “龘 splits into two bytes” | Holds. The data is `E9 BE` (82912) + `98` (246): two tokens, three bytes | Now “two tokens”, plus a sentence that `E9 BE` alone is not valid UTF-8 |
| R4 | Llama's byte-fallback tokens are at 3–258, not at the end of the vocabulary | Holds | Position corrected |
| R5 | “No regex, merges across the whole sentence” describes SentencePiece too loosely | Holds. It splits on whitespace by default | Table 2 and the body now say “splits on whitespace” |
| R6 | Not all 26 added tokens are special | Holds, and more precisely than the comment: only **14** are marked `special` in `tokenizer.json` / `tokenizer_config.json`; the other 12 (`<tool_call>`, `<|fim_*|>`, `<think>`, etc.) are not | Section retitled “加进去的 token” at the time; states that 14 of the 26 are special |
| R7 | “tokenizer_config only controls usage” is too absolute | Holds. `added_tokens_decoder` affects whole-token matching and the special flag | Now “mainly runtime parameters, but it also affects tokenization” |
| R8 | “If the segmentation changed every time, the model couldn't learn” | Holds. BPE-dropout is used as regularization | Now: inference must be deterministic; training can perturb segmentation on purpose |
| R9 | “Most emoji are 4 bytes” | Holds. Composite emoji consist of several code points | Restricted to “single-code-point emoji” |
| R10 | Missing: the mapping from bytes to printable characters (`Ġ`) | Holds; `tokenizer.json` does contain `Ġ`, `Ċ`, and `"!": 0` | Added a paragraph: IDs are not byte values |
| R11 | Missing: a single token is not necessarily complete UTF-8 | Holds | Merged into the sentence from R3 |
| R12 | Missing: NFC's effect on round-tripping | Holds | Added a sentence: decoding returns the normalized text |
| R13 | Declaring `eos_token` is not the same as where generation actually stops | Holds | Added a sentence: also check `eos_token_id` or the stop-token list |
| R14 | The heading “分词器是几个文件” conflicts with the opening's “做这件事的程序叫分词器” (the program is the tokenizer) | Holds | Renamed “规则存在哪几个文件里” at the time |
| R15 | Treats BPE as byte-level BPE | Holds | Now “字节级 BPE” (byte-level BPE), noting that falling back to bytes is what this variant does |
| R16 | “tokenizer.json is authoritative” is too absolute | Holds | Limited to this repository and the default loading path |
| R17 | The strawberry paragraph over-reaches | Holds | Now “it sees three pieces; to count letters it first has to break them back into characters” |
| R18 | “46 rules used” should be the number of merges | **Does not hold.** In `tokenizer-figures.json` the 46 steps each have a distinct rank, so 46 merges = 46 rules | Kept, rephrased as “46 merges using 46 rules” |

Data used for checking: `added_tokens_decoder` in `tokenizer_config.json` (revision `c1899de`) has 26 entries, 14 with `special=true`; the `added_tokens` array in `tokenizer.json` agrees; in figure 9's `facts.rare`, 龘 is two tokens; `rules.chunks` has 46 ranked steps, still 46 after deduplication.

## 2026-12-10 Row labels in figure 1, body text alignment

| # | Problem | Change | Where it landed |
|---|---|---|---|
| 19 | Figure 1's two rows had no labels, so readers couldn't tell the pieces from the IDs | Added row labels in the first grid column (“分词”, then “编号”, later “token ID”), hidden on narrow screens (≤34rem) where the figure switches to the wrapping layout | `TkFigure.astro` |
| 20 | Uneven spacing between Chinese characters in body text | Caused by `text-align: justify` + `text-justify: inter-character`: in lines with English words and code, leftover space is spread between every pair of Chinese characters. Body text and essence sentences are now left-aligned site-wide | `global.css`, `Topic.astro` |

## 2026-12-10 Terminology and title

These items were recorded after the fact; numbers 23 and 24 were assigned when this record was translated.

| # | Problem | Change | Where it landed |
|---|---|---|---|
| 23 | “编号” for token IDs is not professional terminology | Replaced by context: token ID, 位置索引 (position index), 符号 (symbol), 预切分词 (pre-token); the same sweep covered 18 other pages, the data files and interactive figures. Rule added to AGENTS.md | `tokenizer.mdx` and site-wide |
| 24 | The title “BPE 分词：一句话怎样变成 11 个编号” didn't fit | Now “BPE 分词：从字节到 token ID”; figure 1's caption is now “Qwen3 切出的 token 及其 ID” | `tokenizer.mdx`, `src/pages/[...slug].astro` |

## 2026-12-10 Headings and opening

| # | Problem | Change | Where it landed |
|---|---|---|---|
| 21 | Colloquial headings such as “切多细”, “切得越粗”, “同样的活” | Replaced with noun phrases naming the object or the problem: 切分粒度, 词表规模与序列长度, 不同模型的分词器对比; English terms go into the body at first use, not into headings | The 11 second-level headings of `tokenizer.mdx` |
| 22 | The opening led with a definition and didn't pull the reader in | Starts from a concrete contrast (“模型读到的不是文字，是整数”: 43 characters become 11 integers), then points out the odd cuts, then asks how large a unit to cut by | First three paragraphs |

Heading changes: 切多细 → 切分粒度：字节、字符与词; 训练：反复合并最常见的一对 → BPE 训练：贪心合并相邻符号对; 规则存在哪几个文件里 → 分词器的文件组成; 切新文本：按规则的顺序重放 → 编码：按合并规则重放; 合并之前，先预切分 → 预切分; 规则越多，切得越粗 → 词表规模与序列长度; token ID 进了模型 → token ID 与嵌入矩阵; 特殊 token：从 151,643 起 → 特殊 token; 同样的活，别的模型怎么做 → 不同模型的分词器对比; 用自己的句子试试 → 交互：输入任意文本.

## 2026-12-11 Visual and typographic pass

The user found the page not polished enough and asked for a full pass on typography, formulas, figures, special characters, layout and overall style, keeping content, accuracy and interactions. Checked on the rendered page at 1440, 1280, 768 and 375 px, light and dark. (The page has no LaTeX formulas, so the formula part had nothing to change.)

| # | Problem found on the page | Change | Where it landed |
|---|---|---|---|
| 25 | Every figure frame had an empty white strip at the top: the stage cancelled the body's side padding but not its top padding | Single surface, no inner band; padding lives on the stage | `TkFigure.astro` |
| 26 | Figures 3 and 4 had large empty space above and below their tables | Their tables matched the article-table rules and were wrapped in `.table-scroll` (margins 24/32 px) by `enhanceArticle`; figure tables are now excluded from both | `global.css`, `src/lib/article.ts` |
| 27 | Chinese quotation marks came out as narrow Latin glyphs (“dog.”“dog!”“dog?” ran together); …… sat on the baseline | A `Han Punct` face maps U+201C/201D, U+2026 and U+2014 to the local Chinese sans face, listed first on Chinese pages only; single quotes stay Latin because ’ is also the apostrophe | `global.css` |
| 28 | `'s`、`'ll` had been turned into opening single quotes by smart quotes | Written as code: they are literal strings the regex matches | `tokenizer.mdx` |
| 29 | The paper title in the references had emphasis dots under every Latin letter | `<cite>`, set in italic; Chinese titles stay upright because `font-synthesis` is off | `tokenizer.mdx`, `global.css` |
| 30 | Figure 6 showed emphasis dots under “字节”: the article's `em` style reached into the figure | The byte count is a plain span | `TkFigure.astro` |
| 31 | Chinese labels inside figures were 11–12.5 px, below the site's 14 px floor for Chinese | Labels and notes on the type scale (`--t-small`, `--t-micro` only for ticks, IDs and short labels); in-figure notes in the sans face like captions, not the serif | `TkFigure.astro` |
| 32 | Tokens, raw bytes and IDs looked alike from figure to figure | One vocabulary: token = sans text in a thin box; raw byte (incomplete UTF-8) = monospace hex on a neutral fill; ID = small monospace digits; ␣ drawn lighter than the letters. The 11 tokens of the running example keep their figure 1 color in figures 2, 6 and 8. The workbench follows the same rules | `TkFigure.astro`, `TokenizerWorkbench.svelte` |
| 33 | Figure 5 did not show which pair each step merged | Tokens that did not exist in the previous row are bold with a dark outline, with a one-line key; notes line up in one column next to the tokens (subgrid) | `TkFigure.astro` |
| 34 | Figure 4's header said “语料剩” and its cells “70 块”, while the body calls the column “语料剩几个符号” and the unit 符号 (the site term for what BPE merges) | Header now reads “语料剩几个符号”, cells show the number and the decrease, the note says “79 个符号” | `TkFigure.astro`, `src/i18n/tokenizer.ts` |
| 35 | Figure 7: the end label sat on the curve, the y-axis title was rotated, ticks were 10 px | Horizontal axis title above the plot, end label below its point, tick marks, 12 px text drawn at display size | `TkFigure.astro` |
| 36 | Figure 9 claimed “two different token IDs” for is / ␣is without showing them | Each token shows its ID (from the same data file) | `TkFigure.astro` |
| 37 | Table 2 left “切” alone on a line (“按空白切”), broke GPT-4o at its hyphen and split “20 万” | Three-rule table style (strong rules above and below, hairlines between rows, code without chips); cells break only between phrases at ≥ 60rem; first column of captioned tables on one line; non-breaking spaces between numbers and 万 | `global.css`, `tokenizer.mdx` |
| 38 | Captions were bold throughout, competing with headings | Number (“图 2”, “表 1”) semibold, title regular; the gap is a margin, not a typed ideographic space | `TkFigure.astro`, `global.css` (`.cap-num`), `tokenizer.mdx` |
| 39 | The workbench touched the paragraph below it | Same outer spacing as the figures | `TokenizerWorkbench.svelte` |
| 40 | On phones the title broke inside 字节 (“从字 / 节到”) | Headings break only between phrases (`word-break: keep-all`), title 1.8rem below 46rem | `Topic.astro`, `global.css` |
| 41 | Inline code had wide padding, leaving holes next to full-width brackets | Tighter chip (0.3em), no ligatures, clones its box across line breaks | `global.css` |

Text in figures 1–9 and in the workbench moved to `src/i18n/tokenizer.ts` (AGENTS.md: a modified figure moves its text into locale resources). The English strings were rendered on a temporary page at 1280 and 375 px: no overflow besides figure 7's intended horizontal scroll; the page was deleted afterwards.

Site-wide effect of the global changes, measured on all 47 article pages: no page overflows horizontally at 375, 1024, 1280 or 1440 px. A first version applied `keep-all` to table cells at every width; at 375 px it widened about 25 tables on other pages past the screen, so it is limited to ≥ 60rem.

### Pending verification

- [x] (Resolved 2026-12-11, see “Figure data re-sourced to c1899de” below.) Figure 2 showed the BPE vocabulary as 151,665 (`ids.lastAdded + 1` in `src/data/tokenizer-figures.json`, whose `added_tokens` ended at 151,664, i.e. 22 added tokens). The article, table 2 and `public/tokenizer-data/qwen3-c1899de.json.gz` all give 26 added tokens ending at 151,668, so 151,669.

## 2026-12-12 Phones: tables, figure 7, scroll hints, sticky outline

The user's GUI round (items 2–4 of their list) plus Codex's local review. Checked on the rendered page at 375, 390, 430, 768 and 1280 px, light and dark. Nothing in the article text changed.

| # | Problem found on the page | Change | Where it landed | Status |
|---|---|---|---|---|
| 42 | At 375 px table 2 has six columns but showed four; after scrolling the model names were gone, and narrow columns wrapped Chinese one or two characters per line (起点 was 45 px wide) | Grid tables on narrow screens: each column is at least as wide as its widest cell on one line, capped at 8rem (7rem for the first column), measured after the web fonts load; a table still wider than its box pins its first column and shows a hint above it (“左右滑动查看全部 6 列”), with a right-edge fade while columns are hidden | `src/lib/article.ts` (`prepareTable`, `measureColumns`), `global.css` | Resolved |
| 43 | Codex: scrolled to the right end, the pinned column covered the left of the 词表 column, so 151,669 read as 1,669 | Columns snap to the pinned column's edge (`scroll-snap-type: x mandatory`, `scroll-padding-inline-start` = pinned width), so at rest no column is cut; the columns that fit at the end fill the view exactly, the remainder becoming padding after the last column (100 px for table 2 at 375 px); while a column slides under the pinned one, a 0.75rem fade over its leading padding marks the cut text. Measured: at every rest position the first visible column starts exactly at the pinned edge; at the end “分词器的文件” is flush with it | `src/lib/article.ts` (`alignTableEnd`), `global.css` | Resolved |
| 44 | Table 1 (three columns of running text) was 384 px wide in a 340 px box, rows up to 211 px tall | Text-heavy tables with two or three columns stack on phones (≤ 40rem): each row is a block, the file name its title, the other cells led by their column name; ARIA table roles keep it a table for screen readers. Same rule site-wide: 21 tables on 18 pages (attention, embedding, kv-cache …) | `src/lib/article.ts`, `global.css` | Resolved |
| 45 | Figure 7 scrolled at 375 px, so the two ends (57 and 11) were never on screen together | A second drawing of the same curve from the same data, about 310 units wide, swapped in for containers ≤ 40rem: both ends visible, all text 12.0 px, no overlaps (measured); the 10,000 tick keeps its mark but not its label, which would hit the end value. The wide drawing is unchanged | `TkFigure.astro` | Resolved |
| 46 | The workbench's preset row scrolled with no cue | Shared swipe hint under the row (“左右滑动查看更多”) and a right-edge fade, shown only while the row overflows | `TokenizerWorkbench.svelte`, `ScrollHint.svelte`, `src/lib/scroll-state.ts` | Resolved |
| 47 | On phones the sticky strip only offered the knowledge directory; a floating back-to-top button covered text and tables | The strip shows the current section and opens the on-page outline (scroll tracking, jump on tap, Esc and outside tap close it, keyboard opening focuses the current entry, focus returns to the button); back to top moved into the strip; the floating button is hidden on pages with the strip | `Topic.astro`, `Base.astro` | Resolved |
| 48 | Codex: with a heading already at y = 65–110 px, the strip still named the previous section (also on attention) | Activation line moved to 3.5rem below where anchor jumps land (116 px at 375 px); headings at 66, 100 and 112 px now count as current; jumps still land at 60 px under the strip with the right label | `Topic.astro` | Resolved |
| 49 | At 1280 px the right outline left single characters on a line (“……重 / 放”, “……对 / 比”) | Entries with punctuation or spaces break only there (`keep-all` + `pretty`); entries without any (“不同模型的分词器对比”) split into two even lines (`balance`). No outline entry on any of the 47 pages ends with a one- or two-character line at 1280 px (measured) | `Topic.astro` | Resolved |

## 2026-12-11 Figure data re-sourced to c1899de

The user approved fixing figure 2's number. Cause: `scripts/tokenizer/bpe_story.py` said to run it on Qwen3-0.6B-Base, while the article (“图 1–9 和表 1 的数据由 Qwen3-0.6B 的 `tokenizer.json`（revision `c1899de`）算出……图 8 的向量取自同一模型权重”) cites Qwen3-0.6B at `c1899de`. So the whole figure data file came from the Base repository, not only the number in figure 2.

What the two repositories share and what they don't (Hugging Face file API, fetched 2026-12-11; Base at `main`):

| File | Qwen3-0.6B `c1899de` | Qwen3-0.6B-Base | Same? |
|---|---|---|---|
| `merges.txt` | 1,671,853 B, blob `31349551d90c` | same | yes |
| `vocab.json` | 2,776,833 B, blob `4783fe10ac3a` | same | yes |
| `tokenizer.json` | 11,422,654 B, 26 added tokens (last 151,668) | 7,031,645 B, 22 added tokens (last 151,664) | no |
| `config.json` | `vocab_size` 151936, `hidden_size` 1024, `tie_word_embeddings` true | same values | values yes |
| `model.safetensors` | 1,503,300,328 B: `embed_tokens` and a stored `lm_head` copy | 1,192,135,096 B: `embed_tokens` only | no |

Evidence, all checked on 2026-12-11:

- Figure 8's 11 rows (first 32 dims) were read from both `model.safetensors` files with HTTP range requests, using the same BF16 → float32 conversion and rounding as the script: the old data equals Base in 11 of 11 rows and Qwen3-0.6B in 0 of 11. For example, row 109,366 starts with −0.0022, −0.0698 (Base) and 0.0008, −0.0615 (`c1899de`).
- `c1899de` stores `lm_head.weight` although `tie_word_embeddings` is true. Five full rows (0, 104,167, 151,643, 151,668, 151,935) are byte-identical to `embed_tokens`, so the article's “输出层和嵌入层共用这个矩阵” holds for the weights actually loaded. Answered (no change needed).
- The 26 added tokens in `tokenizer_config.json` (`added_tokens_decoder`, `c1899de`) match the shipped asset entry for entry.

Change: in `src/data/tokenizer-figures.json`, `ids.lastAdded` became 151,668 (taken from the shipped `c1899de` asset), and `emb.vec` holds the 11 rows from `c1899de`'s `model.safetensors`. Everything else in the file was left as it was, because it depends only on merges and vocabulary, which are identical. A cross-check against the browser encoder pinned to `c1899de` (the one the tests use) found everything matching: all 35 (bytes, ID) pairs in the data, all 21 texts re-encoded (figure 2's sentence, the rule chunks, figure 9's facts), and the merge count (151,387). The script's usage comment now names `Qwen/Qwen3-0.6B`, revision `c1899de`, and says why not Base. On the page, figure 2 reads 151,669, and figure 8 shows the new rows at 1024 and 375 px, with no overflow and no console errors.

- [x] (Resolved 2026-12-11.) Full rerun of `bpe_story.py` against `c1899de`. The run used the downloaded `tokenizer.json` (11,422,654 B, sha256 matches the Hugging Face LFS oid) and `config.json` (git blob hash matches), with `tokenizers` 0.23.3. The weights were not downloaded: the only use of `model.safetensors` is figure 8's 11 rows × 32 values, so a copy of the script read the header and those rows by HTTP range from the pinned revision. That was the only change to the copy. All of the script's own asserts passed, and the output is byte-identical to `src/data/tokenizer-figures.json` (66,093 B).

Question from the user (2026-12-11): does running the tokenizer require the real weights? Answered (no change needed). Tokenization uses only `tokenizer.json`; the weights take over only after the IDs exist. In this script, only figure 8 reads them, and it reads 704 bytes.

## Open items

- [x] Line breaks in table 1: `use_fast=False` moved into the list in the body; the table's last column only holds fast / slow / 加载时 / 模型, with a 5.5rem minimum width. (2026-12-10)
- [x] At 375 px, tables scroll horizontally without any “more to the right” cue. (Resolved 2026-12-12: table 1 stacks, table 2 pins its first column and has a hint and an edge fade; items 42–44.)
- [ ] Snapping and the pinned column were checked in Chromium only; Safari and Firefox (min-width on table cells, `scroll-snap` with a sticky column, `mask-image`) still need a look.

## Browser checks

- [x] Tables at 375 px: all 4 tables scroll inside `.table-scroll` (visible 311–340 px, content 464–488 px); the page stays 375 px wide with no horizontal overflow. (2026-12-10)
- [x] Figure 1 layout: the copy inserted in the body is gone; figures 1–9 each appear once. (2026-12-10)
- [x] `<|im_start|>`, `<|im_end|>`, `<|endoftext|>` render as inline code and are not treated as HTML. (2026-12-10)

## Change log

- 2026-12-09 First expansion: two new sections, figure 1 added, unused import removed, corrected 22 → 26 and 271 → 267.
- 2026-12-10 Captions and table titles centered (“centered on one line, full width when longer”); three browser checks ticked; two line-break problems in table 1 recorded.
- 2026-12-10 Polish round (items 7–15), external review (R1–R18), figure 1 row labels and left-aligned body text (19–20), terminology and title (23–24), headings and opening (21–22).
- 2026-12-11 Record translated into English and reordered chronologically; resolved verification items ticked.
- 2026-12-11 Visual and typographic pass (items 25–41); figure and workbench text moved to locale resources; figure 2 vocabulary mismatch recorded as pending verification.
- 2026-12-11 Figure data re-sourced from Qwen3-0.6B-Base to Qwen3-0.6B `c1899de`: figure 2 now reads 151,669, figure 8 shows `c1899de` weights; script usage comment corrected. Full rerun against `c1899de` (weights read by byte range, not downloaded) reproduced the file byte for byte.
- 2026-12-12 Phone round (items 42–49): table 1 stacks, table 2 pins its first column and snaps by column, figure 7 has a narrow drawing, scroll hints for presets, sticky outline in the strip, outline line breaks at 1280 px; two findings from Codex's review fixed.
- 2026-12-12 User confirmed release (“提交发布吧”); build, tests, link check and a 375 px overflow check rerun before the commit; pushed to `main` for the Pages deploy.

## 2026-12-15 · Reader edition

**Question.** Can token IDs resolve an overlapping pair?

**Answer.** No. Swapping the two rule ranks consumes the middle byte on opposite sides even though the vocabulary stays fixed.

**Where.** [**字节级 BPE：合并优先级与 token ID**](https://pandengyao.github.io/open-llm-notes/tokenizer/#worked-example), **重叠符号对的优先级**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Live review: rank versus ID

**Question.** Does the two-rule example contradict the rank order of IDs in Qwen3-0.6B?

**Answer.** No. On 2026-12-15, all 151,387 merge products in [**Qwen3-0.6B, c1899de**](https://huggingface.co/Qwen/Qwen3-0.6B/tree/c1899de) had ID 256 plus the zero-based rank. [**Hugging Face Tokenizers, BPE::from_config**](https://github.com/huggingface/tokenizers/blob/c5665e3c13f381d2cf619152d984951c3b2fa86e/tokenizers/tk-encode/src/models/bpe/serialization.rs#L138-L185) takes the rank from the merge list and looks up the product ID independently. Swapping ranks with a fixed teaching vocabulary changes the result, which the browser encoder test reproduces. The file also distinguishes 26 added tokens from the 14 marked special.

**Where.** The example is now figure 6 in **编码：按合并规则重放**, before the pre-tokenization boundary counterexample. Figure labels and data provenance follow the new order. The original heading anchors, the worked-example fragment and the component data keys are unchanged. `scripts/tests/tokenizer-tutorial.test.mjs` checks the pinned mapping and both artificial rule orders.

**Status: Resolved.** No change to human sign-off.

## 2026-12-15 · Illustrated atlas

**Question.** Can the visible token IDs be reproduced without any model parameters?

**Answer.** Replay the overlapping pair ranks, check both vocabulary representations and round-trip the actual templated message. The sixteen input IDs include template tokens, not generated text.

**Where.** [**字节级 BPE：合并优先级与 token ID**](../../src/content/topics/zh/tokenizer.mdx) · **重叠符号对的优先级** and `#python-example`. Trace: `tokenizer`; upstream replay: `scripts/observations/tokenize.py`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-17 · Training counts, encoding spans and prompt roles

**Question.** Can a reader reconstruct the first tie, the completed merges and the twelve template positions, then try a new input without passing through a second summary?

**Answer.** Figure 4 now renders the actual weighted corpus and first hit spans. Both `es` and `st` occur nine times, with the local lexicographic convention breaking ties in rounds 1, 3, 5, 6 and 8. Recomputed lengths: 79, 70, 61, 54, 47, 41, 35, 29, 26. Figure 5 attributes the *previous* transition's rule to its result. The real example begins with a space; four snapshots show 0, 4, 8 and 11 completed merges. Fixed character tracks stay aligned; a bold edge identifies spans new since the last displayed state. Figure 12 separates structural roles from vocabulary flags: four content pieces plus three boundaries, two role names, five newline pieces and two thinking markers. Only the three boundary occurrences have the special flag.

**Source replay, 2026-12-17.** Downloaded five non-weight files (`config.json`, `tokenizer_config.json`, `tokenizer.json`, `merges.txt`, `vocab.json`) at [**Qwen3-0.6B c1899de**](https://huggingface.co/Qwen/Qwen3-0.6B/tree/c1899de289a04d12100db370d81485cdf75e47ca). All five SHA-256 digests matched the [**manifest**](../../public/observations/sources.json). Local Transformers 5.17.0 and Tokenizers 0.23.2 reproduced the [**recorded script**](../../scripts/observations/tokenize.py) stdout, prompt, IDs, raw symbols and decoded pieces. The [**pinned tokenizer implementation**](https://github.com/huggingface/tokenizers/blob/c5665e3c13f381d2cf619152d984951c3b2fa86e/tokenizers/tk-encode/src/models/bpe/serialization.rs#L138-L185) enumerates merges separately from vocabulary lookup. No model weights or inference were needed.

**Where.** `tokenizer.mdx`, `TkFigure`, `TokenReadout`, `tokenizer-story.ts` and the tokenizer tutorial tests. The MDX owns the closing experiment and the single Embedding link. `Topic` and `TopicEvidence` retain the normal ending elsewhere. Existing claim anchors still open the exact quoted correction and the knowledge index includes the implementation link. SFT belongs next to the template, not in a second reading list.

**Status: Resolved** for the illustrated trace and local navigation. Both the official tokenizer and browser worker returned 285 for `is` and 374 for ` is`. From the default workbench bottom through the public footer measured about 550 CSS px at 375 × 844. No article or essence approval is implied. The aligned ASCII examples are not a general-purpose segmentation display for arbitrary Unicode.

## 2026-12-17 · Complete the input, then re-tokenize it

**Question.** When the reader arrives from the diagram, is the first result for that exact phrase? Does typing a character necessarily append a token?

**Answer and evidence.** No such append rule holds for editing text. On 2026-12-17 the local [**Qwen3-0.6B tokenizer**](https://huggingface.co/Qwen/Qwen3-0.6B/blob/c1899de289a04d12100db370d81485cdf75e47ca/tokenizer.json) replay without added special tokens gave `35946, 104373, 99565, 99593, 21894` for `我昨天买了一本`. Adding `书` replaces the last piece with `本书` (`101602`). Adding `小说` or `漫画` instead preserves all five IDs and adds `104032` or `107006`. These are encodings of four whole strings, not a model generation trace.

**Resolved locally.** `tokenizer-lab.ts` renders the opening row and examples with `replayQwen`, the same pinned encoder and merge replay used by the free-input worker. Comparing the common ID prefix identifies the changed suffix. The first version incorrectly opened on an unrelated preset. The opening state now matches reset without a scroll handler. The separate widget gallery retains a valid free-input default with no article props. Tests cover the actual home link, editing across anchors, the three endings, reset, live encoding and byte selection. This is an interaction revision, not human approval of the article.

### 2026-12-17 · Cold entry from the home question

**Question.** Does the experiment land below the reading toolbar when fonts finish loading during a long animated jump?

**Finding.** With normal motion on the [**first deployed revision**](https://github.com/pandengyao/open-llm-notes/commit/df90e12e732fedf73f8456ab3c984606d67f35cd), the 375 and 320 px cold starts could leave the top of the workbench above the viewport even though the IDs were correct. Reduced motion landed at the intended 60 px inset. A browser comparison changing only the target's scroll behavior reproduced the correct inset in normal motion too.

**Resolution.** Use immediate native placement for this fragment in `TokenizerWorkbench.svelte`, without a timer, input reset or scroll listener. `check-reading.py` retains the reduced-motion path and checks the prompt, final ID and twelve frames of target position with normal motion. Production delivery is tracked separately.

## 2026-12-18 · Overlap, decoding and exact multiline input

**Question.** Why does **喜欢吃** disappear after adding **我**, and can a decoded sentence determine the original token boundaries?

**Resolved in the Chinese article.** Two sequences share the text and length but not the first two IDs. The lead uses the workbench encoder, with colors fixed by ID. The [**vocabulary**](https://huggingface.co/Qwen/Qwen3-0.6B/blob/c1899de289a04d12100db370d81485cdf75e47ca/vocab.json) crops and [**rules**](https://huggingface.co/Qwen/Qwen3-0.6B/blob/c1899de289a04d12100db370d81485cdf75e47ca/merges.txt) show the shared middle symbol. Rechecked the chat checkpoint, not Base, with `tokenizers==0.23.2` on 2026-12-18. [**Reproduction**](../../scripts/tokenizer/overlap.py) verifies the whole-string control and the separate in-memory rank swap. Positions 109111 and 115589 are one-based after the version line. No weights were fetched. Figure 9 reuses the recorded embedding sample, not a new measurement.

**Figure pass.** Move the boundary constraint ahead of training; keep the eight training rounds next to the encoding trace. Distinguish illustrative word segmentation from measured counts, show all eleven IDs beside their six source chunks and put zero rules outside the logarithmic axis. Separate ordinary text from added tokens. Group role names and thinking markers with their newlines. The small three-model comparison was run on the pinned [**Qwen**](https://huggingface.co/Qwen/Qwen3-0.6B/blob/c1899de289a04d12100db370d81485cdf75e47ca/tokenizer.json), [**DeepSeek**](https://huggingface.co/deepseek-ai/DeepSeek-V3/blob/e815299b0bcbac849fa540c768ef21845365c9eb/tokenizer.json) and [**mBERT**](https://huggingface.co/google-bert/bert-base-multilingual-cased/blob/3f076fdb1ab68d5b2880cb87a0886f315b8146f8/tokenizer.json) files on the same date; the other implementations are references, not timing or inference results.

**Reproduction and corrections.** On the previous public revision, a two-line input became a space-separated pair, and the 90-byte template yielded 15 rather than 16 IDs. Blocking only mBERT broke the Qwen worker. The textarea, template preset and Qwen-only worker now preserve all seven LF characters and both final line breaks. The initial content check caught a stale question in `parts.ts`; the first page check caught two literal emphasis markers and unregistered screenshot crops. Both entries now share a lossless, manifested source capture. The first mobile return test also found a 21 px shift when the preset hint appeared; it now shares an existing line. The [**reader checks**](../../scripts/check-reading.py) exercise the real worker with mBERT blocked, verify each ID, inspect both rule lines and preserve the original home completion checks.

**Pending verification.** Native mobile keyboards and hardware IME behavior need physical-device review. Synthetic composition events do not certify a particular keyboard. No editorial approval changed.

## Repository handoff · 2026-12-18

**Resolved.** The file section now links directly to the [**single-file preview**](model-files.md), not to the beginning of the guide. It returns to the existing embedding heading for row 104167 and explicitly names the 16 magnitudes shown in Figure 9. Figure 12 includes the period after the apple, unlike the guide's 15-ID template example. No experiment, editorial flag or article anchor was changed.
