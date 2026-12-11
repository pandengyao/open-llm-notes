# Tokenizer review record

Page: `src/content/topics/zh/tokenizer.mdx`
Status: Steps 1–4 of the review process are done (review, revision, real-page checks at desktop width and 375 px, record and lessons); step 5, the user's confirmation to publish, is pending.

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

## Open items

- [x] Line breaks in table 1: `use_fast=False` moved into the list in the body; the table's last column only holds fast / slow / 加载时 / 模型, with a 5.5rem minimum width. (2026-12-10)
- [ ] At 375 px, tables scroll horizontally without any “more to the right” cue. Table 1 currently scrolls about 52 px, table 2 about 185 px.

## Browser checks

- [x] Tables at 375 px: all 4 tables scroll inside `.table-scroll` (visible 311–340 px, content 464–488 px); the page stays 375 px wide with no horizontal overflow. (2026-12-10)
- [x] Figure 1 layout: the copy inserted in the body is gone; figures 1–9 each appear once. (2026-12-10)
- [x] `<|im_start|>`, `<|im_end|>`, `<|endoftext|>` render as inline code and are not treated as HTML. (2026-12-10)

## Change log

- 2026-12-09 First expansion: two new sections, figure 1 added, unused import removed, corrected 22 → 26 and 271 → 267.
- 2026-12-10 Captions and table titles centered (“centered on one line, full width when longer”); three browser checks ticked; two line-break problems in table 1 recorded.
- 2026-12-10 Polish round (items 7–15), external review (R1–R18), figure 1 row labels and left-aligned body text (19–20), terminology and title (23–24), headings and opening (21–22).
- 2026-12-11 Record translated into English and reordered chronologically; resolved verification items ticked.
