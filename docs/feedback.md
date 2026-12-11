# Feedback and requirements

Requirements the user has raised during reviews, grouped by topic and paraphrased rather than quoted. Each entry records three things: the requirement, why it came up (usually because I got something wrong), and where the change landed.

Division of labor: settled rules go into [AGENTS.md](../AGENTS.md); judgments that apply to other pages go into [lessons.md](lessons.md); this file keeps only the origin and the reason, so the same mistake isn't repeated. Per-page Q&A lives in [review/](review/).

## Choosing models: by usage and benchmarks, not release date

- **Check the data before changing the featured list.** (2026-12-10) Two rounds in a row I treated “popular” as “newest flagship”: the first round missed DeepSeek-V4.1-Flash; the second missed Qwen4-35B-A3B (released 12-03, then #1 on Hugging Face trending) and Amazon Ergo (#2 among open weights on Artificial Analysis). I also claimed “there are no live leaderboards in this environment” — in fact the web tools were available all along; I hadn't looked, not couldn't.
  Current practice: run `scripts/check-new-models.py` to catch anything missed, then check Hugging Face downloads, likes and trending plus the Artificial Analysis open-weights tier, and record the numbers and fetch date in the rationale table at the end of `src/data/models.ts`.
- **Say so explicitly when a model is API-only; it isn't an omission.** (2026-12-10) MiniMax-M4 scores 47 on Artificial Analysis, tied with the top open-weight model Kimi K3.1 Pro, but among the 24 repositories under MiniMaxAI the newest language model is still M3.1-Flash; M4 has no weights. The same goes for Qwen4-Max, GLM-5.4 and Step 5. The site only includes models with a downloadable `config.json`; such cases are written into the rationale table so the list doesn't look like it missed them.
- **Discover new models as soon as they appear.** (2026-12-10) Hugging Face publishes new models irregularly, and relying on someone remembering to look is too slow. Landed in `scripts/check-new-models.py` (compares against the site's list in three groups: new versions of covered models, new models from known vendors, possible new vendors) and `.github/workflows/new-models.yml` (runs daily, writes results into one fixed issue, comments when new repositories appear).

## Content: grounded in real files and real numbers

- **Pages like the tokenizer page must be grounded in a real model's files.** (2026-12-09) The old page only explained the principle of byte-level BPE; readers still didn't know what each file in a model repository does or which one actually takes effect when edited. Rewritten against a real repository: `tokenizer.json` (authoritative), `merges.txt` + `vocab.json` (legacy format), `tokenizer_config.json` (runtime parameters), plus where special-token IDs come from. Landed in two new sections of `src/content/topics/zh/tokenizer.mdx` and in `docs/review/tokenizer.md`.
- **Don't add a table that only looks concrete without measuring it.** (2026-12-09) I proposed a table of Chinese token compression ratios; the user judged it not worth it: such a table either requires actually running several tokenizers or just copies someone else's numbers. The judgment is in `lessons.md`.
- **Remove outdated content completely, down to the last reference.** (2026-12-09) Removing the “实验室” (labs) section meant deleting not just the pages but also its navigation, layout hooks, data files and links in article bodies; the useful tests were moved to `scripts/tests/`.
- **Always use standard terminology.** (2026-12-10) The user found “编号” (number) for token IDs unprofessional. Replaced site-wide by context: token ID, 位置索引 (position index), 符号 (symbol) for what BPE merges, 预切分词 (pre-token), 专家索引 / 逻辑块索引 (expert index / logical block index), interactive figures' UI text included. Rule added to the writing rules in AGENTS.md.
- **Headings name the subject.** (2026-12-10) Colloquial headings such as “切多细” were replaced with descriptive ones such as “切分粒度：字节、字符与词”; English terms appear in the body at first use, not in headings. Rule added to AGENTS.md.
- **Openings should pull the reader in.** (2026-12-10) The tokenizer page used to open with a definition. Rewritten as fact → contrast → question (“模型读到的不是文字，是整数”: 43 characters become 11 integers, then the odd cuts, then how large a unit to cut by). Rule added to AGENTS.md; on 2026-12-11 it was loosened so that an experimental observation or a usage scenario also counts, and numbers must never be invented to fit the pattern.

## Formatting and layout

- **Number figures and tables the way papers do, not inside the drawing.** (2026-12-09) “图 1” used to be drawn inside the SVG frame and table titles sat inside the tables. Now captions go below figures and titles above tables, and the text refers to “图 2” and “表 1”. Landed in `src/components/common/TkFigure.astro` and `.table-caption` in `src/styles/global.css`; rule added to the writing rules in AGENTS.md.
- **Put figure 1's tokens and IDs on two rows.** (2026-12-09) Tokens and IDs were squeezed into one row, so it was unclear which ID belonged to which token. Now a two-row aligned grid; on 2026-12-10 row labels (“分词” / “token ID”) were added and hidden on narrow screens.
- **Center the page content.** (2026-12-09) Landed in `body.has-sidebar .page` in `global.css`.
- **Keep the page simple; no stack of rules at the end.** (2026-12-10) The user's first reaction was that the bottom had too many horizontal lines. Now the takeaway, related links and previous/next links have no rules, and the “全部组件讲解” (all component pages) block that duplicated the sidebar is gone. Rule added to `docs/lessons.md`.
- **Explanations should be coherent and lean, without an AI flavor.** (2026-12-10) Every section used to lean on a metaphor (thick glasses, screwdrivers, building blocks, a parrot, no free lunch), and the metaphors contradicted each other. Rewritten to keep only facts and causes; all metaphors removed; each point stated once (not in the figure, the caption and the body).
- **Figures must be well drawn.** (2026-12-10) Redone so they read on real devices: figure 1 wraps on narrow screens, figure 7 scrolls instead of shrinking, figures 3 and 4 lost the empty space a global rule had forced on them, and footnotes inside figures keep only what the body doesn't say.
- **Delete unreasonable global rules instead of patching around them.** (2026-12-10) I first added an override inside the figure component; the user asked to delete the global rules themselves. Two were removed (a 29rem minimum width on every table on narrow screens, and a fixed 9rem first column), then a rule scoped by column count was added for wide tables only.
- **Center figure captions and table titles.** (2026-12-10) Following common paper practice: centered when they fit on one line, full-width and justified when longer, never centered line by line. This applies only to numbered captions and table titles; the 60 explanations on interactive-figure cards (77–461 characters each) are multi-line paragraphs and by the same rule should not be centered, so they were left alone. Landed in `.fig-caption` in `TkFigure.astro` and `.table-caption` in `global.css`; rule added to AGENTS.md.
- **Fix uneven character spacing in body text.** (2026-12-10) Justified body text spread leftover space between Chinese characters in lines containing English words and inline code. Body text and essence sentences are now left-aligned site-wide. Lesson added.

## Platform

- **Every page must work on both desktop and narrow screens.** (2026-12-09) Going by an old memory, I assumed the site was desktop-only; the user made clear that mobile counts too. Landed in product principle 3 of AGENTS.md and the 375 px check under Contributing.

## Page architecture and responsive design

- **Redo the information architecture and responsive behavior using reference products.** (2026-12-10) References: Notion, Obsidian, GitBook, OneNote — multiple columns on desktop, columns collapsing one by one on narrow screens, drawers with a scrim and focus return, a separate width cap for the article. Landed:
  - The mobile location bar shows the full path (section › group › page); below 64rem the duplicate breadcrumb in the article is hidden.
  - When the right-hand TOC is squeezed out between 64 and 75rem, an expandable “本页内容” (on-page TOC) appears in the article, placed after the lead and before the first figure.
  - Opening the drawer moves focus to its close button (it used to stay on `body`); Escape closes it and returns focus to the trigger.
  - A back-to-top button (appears after 900 px of scrolling, 44 px).
  - Narrow screens no longer justify text, so Chinese characters aren't spread apart.
  - On touch screens, tool buttons and chips are at least 44 px; the home-page diagram can be dragged horizontally on narrow screens, with a right-edge fade and a hint, and module titles get an underline on hover and focus.
  - The home-page diagram no longer looks cut off at 834 px.
- **Two rounds of GPT review.** (2026-12-10) Round one raised 8 issues, 6 fixed (breadcrumbs, header spacing, TOC position, justification, clickable-figure cues, touch target size). Round two confirmed 4 resolved; 2 couldn't be judged from screenshots, so I verified them with puppeteer (hover underline works, touch buttons are 44 px). Two were left on purpose: the side margins at 1024 px (the article keeps its 45rem reading width and isn't widened to fill space) and roughly 130 px of header on the first mobile screen (on pages with a sidebar the header isn't sticky and scrolls away).

## Reader interaction

- **No on-site Q&A or comments; questions go through issues and PRs.** (2026-12-10) We discussed “select text to ask in a side panel, others answer, comments at the end”. On-site interaction either depends on GitHub accounts (giscus: a barrier for readers in China, and the script may not load there) or needs a self-hosted backend (operations, moderation, compliance), and unchecked answers would sit next to checked content. Decision: not for now. Readers open an issue for questions and a PR for changes; the existing “在 GitHub 提交勘误” (report an error on GitHub) link at the end of each article is the entry point. Good questions go into the article per “answers go into the article”. Revisit when there are more readers.

## Language and internationalization

- **Language policy for the repository.** (2026-12-11) Developers worldwide are the long-term audience, the Chinese community the first one. AGENTS.md is in English; README stays Chinese-first with an English version; code comments, developer messages, developer docs and templates are in English; site content stays Chinese and is not batch-translated; commit messages are English or bilingual. Landed in the “Language policy” section of AGENTS.md; comments, scripts and `docs/` were translated.
- **Figure text must switch with the page language.** (2026-12-11) The site is meant to become bilingual, and figures carry teaching content, so their text can't be baked in. Checked first: the repository has no raster images with text; every figure is drawn by code, so only the strings need to move into locale resources. Rule added as “Internationalization and figures” in AGENTS.md: text separate from the drawing, one layout for all languages, captions in the content layer, each figure migrated when it is next modified.

## Git

- **Commit messages in English or bilingual; no AI as contributor.** (2026-12-11) The user commits through Claude Code but doesn't want Claude listed among the repository's contributors. Rule in AGENTS.md: author and committer are the user's configured Git identity, no AI co-author lines, no changes to Git config without asking, and no rewriting history or faking identity to hide AI involvement. Found while checking: the initial commit `e2e2564` carries a `Co-Authored-By: Claude` trailer; removing it would require rewriting history, which is the user's call.

## Ways of working

- **Lessons learned during interactive work must be written down, not just said in the chat.** (2026-12-09, 2026-12-10) First the user asked for review rules to go into AGENTS.md, then for the feedback they gave to be organized into a document — consolidated, not copied from the conversation. Hence three layers: AGENTS.md (settled rules), lessons.md (reusable judgments), this file (origins and reasons).
- **Do one page thoroughly, then generalize.** (2026-12-10) “当前先只优化分词页，沉淀经验” (optimize only the tokenizer page for now and distill the lessons). Changes land on the tokenizer page first; practices proven there go into lessons.md and AGENTS.md, and other pages follow later instead of rolling out site-wide at once.
- **Say so when it's slow, and parallelize when possible.** (2026-12-09) During the 47-page audit I dispatched subagents one after another and the user waited too long. Since then up to three run at once (more fills up memory), conclusions come first and details go into the report.

## To do

- In `src/data/kv.ts`, Qwen3.8-Flash-Next's indexer keys are counted as one entry per token, but Qwen4's implementation of the same mechanism compresses every 4 tokens into one entry (`indexer_compress_ratio`). Check Qwen3.8-Flash-Next's implementation before deciding whether to change that entry.
- Next candidates for the featured list: Ling-3.2-flash (AA 33), Inkling 2 Small (AA 31).
- On 40-layer models the layer strip's last axis tick (“40”) sits right at the content column's right edge at 375 px; `overflow` is visible so it isn't clipped, but it's tight. Qwen4 and DeepSeek-V4.1-Flash behave the same; it's existing layout, not caused by recent changes.
