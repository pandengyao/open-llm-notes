# Site-wide wording review: translationese and colloquial headings

Date: 2026-12-13
Scope: the 41 Chinese articles (`src/content/topics/zh/`), the page frame (`src/layouts/Topic.astro`, `src/components/common/RelatedTopics.astro`), the learning-path, model, questions and home pages, reader-facing strings in `src/data/`, and README.md.
Status: Approved for release by the user on 2026-12-13 (“可以提交发布”). All 41 articles change (40 were published; `kv-sharing` goes out in the same release), plus the frame of every article page, the paths, models, questions and home pages, `src/data/parts.ts` and `gists.ts`, and the text of 16 interactive figures. The reworded essence sentences stay pending review; approving the release did not mark them verified.

## 1. “亲手把它弄坏” and the other stock headings — Resolved, released

**Asked (user, 2026-12-13):** “不要出现‘亲手把它弄坏’这种词，没有这种说法，完全是直译机翻的感觉……请使用最地道的表达或专业的表达。所有表达都检查一下！”

**Cause.** Most component articles share a fixed section template that reads as a literal translation of English stock headings (“Break it yourself”, “What it changes”, “Why this form”, “Think about it in another setting”). It was copied onto 40 pages, so it was the most visible text on the site.

**What each section actually contains** (checked section by section before renaming, not assumed from the old names):

- “亲手把它弄坏”: in nearly every article, the simplest or most direct approach and where it fails (one-hot instead of an embedding table, a contiguous allocation per request, discarding the cache, greedy decoding, one pixel per token, no scaling…), usually with the interactive experiment. That is the problem the mechanism solves. “看它怎么坏的” (4 articles) and “合在一起时坏在哪” (1) play the same role.
- “它改了哪一处”: the mechanism.
- “为什么是这个形式”: alternatives compared, usually with a table from the paper.
- “用在哪些模型里”: which of the site's models use it, from their configs.
- “换一个情境想想”: multiple-choice questions (38) or an open question (2).
- “先猜一猜” as a heading (4 articles): a heading on top of the prediction box, which already carries the same label.

**Changed.**

| Old | New | Count |
|---|---|--:|
| 亲手把它弄坏 / 看它怎么坏的 / 合在一起时坏在哪 | 要解决的问题 | 28 + 4 + 1 |
| 它改了哪一处 | 工作原理 | 35 |
| 为什么是这个形式 | 设计取舍 | 30 |
| 用在哪些模型里 | 主流模型中的应用 | 14 |
| 换一个情境想想 | 思考题 | 40 |
| 先猜一猜 (heading) | removed | 4 |

Exceptions: `ngram-embedding` already had “它要解决什么”, which became 要解决的问题, so its “亲手把它弄坏” (one row per n-gram) became 朴素做法的问题; in `lm-head` that section is about sharing one table between input and output, so it became 共用一张表的影响.

**One-off headings (51).** Colloquial ones renamed to name their subject, for example: 数一数重复计算 → 不加缓存时的重复计算; 换来的计算，花掉的显存 → 以显存换计算; 生成时在等什么 → 批量解码的显存瓶颈; 先看一次前向能做什么 → 一次前向并行计算多个位置; 两种算法，同一个矩阵 → 递推形式与矩阵形式; 挑选与压缩：远处前文的两种减法 → 稀疏选择与压缩; HCA：压得更狠，全部都看 → HCA：高倍压缩，全量注意力; 一层里多了什么 → 层结构; 为什么能复用 → 前缀复用的条件; 四代各自在解决什么 → 四代版本各自解决的瓶颈; 它不解决什么 → 局限; 让一把尺子只管一小组数 → 分组量化; 省容量和变快是两回事 → 省显存不等于提速; 和 PTQ 比 → 与 PTQ 的比较; 在一个小模型上 → 小模型上的实测 (three articles). Specific question headings that read naturally were kept (为什么正好是 √d, 为什么存 K、V，不存 Q, 为什么小模型共用、大模型不共用, the three 为什么… subsections in `moe`). 为什么放在子层的入口 was at first kept, then renamed in the full read (item 4) because the section compares Pre-Norm with Post-Norm.

**“坏” for “fails / degrades” (18 places).** For example: 直接点积坏在两处 → 直接点积有两个问题; 这就是 SWA 坏掉的样子 → 这就是 SWA 失效的情形; RTN 彻底坏掉 → RTN 完全失效; RTN 坏得越厉害 → RTN 退化越严重; 图里能看到两种坏法 → 图里能看到两种误差来源; 两种直觉的做法各坏一处 → 两种直觉的做法各有一个问题; the home-page question 模型会坏到什么程度 → 模型质量会下降多少. Kept: 最坏 (worst case) and 破坏 (standard words).

**Page frame and other pages.** 哪些模型用了它 → 采用的模型; 放回知识脉络 → 所属学习路径; 先看： → 前置知识：; related-topic block: 接着看 → 延伸阅读, 先补概念 → 前置知识, 对照做法 → 替代方案, 看后续变体 / 看原有做法 → 后续改进 / 原有做法, 看工程实现 → 工程实现, 回到模型原理 → 模型原理, 用到这一节 → 进阶内容, 一起理解 → 相关概念, 更多技术关联 → 更多相关内容; learning paths: 换个条件试着回答 → 思考题, the page description “……的技术依赖探索” rewritten; model pages: 追踪 X 的工程影响 → X 对推理系统的影响, 省法： → 节省方式：; questions page: 问答图鉴 → 常见问题 (“图鉴” is a Japanese loan for illustrated catalogues); README: 一句话说穿它在做什么 / 为什么是这个形式 → 一句话点明它的本质 / 为什么这样设计.

**Links.** Heading ids follow the heading text, so the anchors in `src/data/learning.ts` (5) and `src/pages/paths/[id].astro` (2) were updated; all Chinese fragment links in the build resolve (5 checked, 0 missing).

**Checked.** Type check 0 errors, tests 10/10, 92 pages built, 0 broken references. The continuous-batching page was looked at in the browser at 1280 px: outline, prediction box (keeps its own “先猜一猜” label) and the renamed frame labels.

## 2. Body prose — Answered, partly open

Searched all 41 articles for common translationese markers: “当……的时候” 0, “让我们” 0, “通过……来” 1 (natural), “本文” 0 (the one hit is inside “文本文件”), “进行” 1, “对于” 1. The prose was written in Chinese and reads naturally; colloquial but idiomatic words (扔掉, 拿来, 一笔账) were left alone. The 15 intro sentences of the form “这一页讲 / 看……” are a roadmap sentence rather than translationese; whether they count as the “本文将介绍” openers AGENTS.md forbids is **Open for discussion**.

The sentence-by-sentence read the user then asked for (“逐篇通读”) is item 4.

## 3. Locale migration — Open

RadixSchedule's text changed (one sentence, then 是编的 → 是示意值 in the full read), and the full read changed text in 15 more figures: ChunkBudget, CsaCost, DsaPick, EngramHash, GqaMerge, HcGain, HiCacheBreakEven, MlaCost, MoeRoutingBias, PagedAlloc, PdSplit, SamplingLoop, SoftmaxScaling, SpecAccept, SpecGamma. Under “Internationalization and figures” a modified figure should move its text into locale resources; as with the earlier CSS-only fixes, that migration was not done in this wording-only change.

The SVG-text fixes of 2026-12-13 (`review/widget-phone-audit.md`, group D) changed the drawings of 28 more figures, and some of them got new Chinese strings that exist only in the narrow drawing (listed there). Their text is still hard-coded too; the migration remains open for all of them.

**Pilot, 2026-12-13 (released 2026-12-15 with the rest).** The user asked to continue with the migration (“接着做图表文字的语言资源迁移”) and chose a pilot first, then batches by article, with Chinese text only for now (“先试点再分批”, “先只放中文”). Pilot: the four figures on linear-attention (MambaScan, DeltaWrite, DeltaCapacity, KdaDecay).

- Each widget's words are in `src/i18n/widgets/<Widget>.ts`, keyed by locale; the component keeps layout, data and everything language-neutral (numbers, formulas such as 1 − a or S ← S + v kᵀ, symbols, model names). Functions in the resource place computed numbers in a sentence, so word order belongs to the locale.
- `src/i18n/widget-text.ts` builds each widget's accessor. A locale without text throws at build time, so an English page that uses a widget before its English text is written fails the build instead of showing Chinese (tested in `scripts/tests/widget-text.test.mjs`).
- Sentences with inline italics, subscripts or superscripts are arrays of parts (`Rich`), rendered by `src/components/common/Rich.svelte`; a label split around a fixed symbol (“（每步乘一次保留率 α）”) is a pair of strings with the symbol drawn by the component. DeltaWrite's sentences keep their `k_A` notation, which the component already rendered as italic with subscripts.
- Each widget takes `locale` (default zh), declared as `interface Props` so the /widgets/ catalog lists it. The Chinese article passes nothing.
- Checked: every state of the four widgets (48: server-rendered, hydrated, each button twice over, in order) has the same text, the same aria labels and the same HTML structure as before the change; the italic and subscript styles in DeltaWrite still apply. Type check 0 errors, tests 12/12, 92 pages built, 0 broken references.

Open for discussion: AGENTS.md says captions belong to the content layer (set in the MDX and translated with the article). These widget captions are inside the components, so for now they moved into the resource files like the other text; moving them into the MDX would change all 60 widgets' usage and the caption's formula rendering, and is a separate decision. Once the pilot's format is approved, it goes into “Internationalization and figures” in AGENTS.md so the remaining 56 widgets follow it.

**All widgets, 2026-12-13; approved for release by the user on 2026-12-15 (“可以提交发布”).** The user approved the pilot's format (“格式可以，继续分批”); it went into “Text comes from locale resources” in AGENTS.md, and the remaining 56 widgets were migrated in three batches (attention and architecture, KV cache and serving, quantization). All 60 widgets in `src/components/widgets/` now take their words from `src/i18n/widgets/`, and none has Chinese left outside comments and data.

- Conventions added for cases the pilot didn't have: a caption with a script path in `<code>` is a pair of strings with the `<code>` element in the component (HiCacheBreakEven, PagedAlloc); a sentence with an inline `<b>` or `<strong>` is split into the parts before and after it, so the element and its styles stay in the component; data rows take their text by spread (`{ id: 'q06', ...s.models.q06 }`); a widget whose code already uses the name `s` calls its accessor `tx`. Elements drawn by `Rich` don't get the component's scoped CSS, so those selectors became `figure :global(i)` and the like (ChunkBudget, KvSteps).
- Checked: every state of the 56 widgets (724: server-rendered, hydrated, each button twice, each slider at its minimum, middle and maximum, at 375 px) has the same text, the same aria labels and the same HTML structure as before the change. The first comparison found four differences, all fixed: three unit labels (“ 维”, “ 个”, “ 个 token”) gained a space, because Svelte drops the leading space of static text in `<small> 维</small>` but keeps it in a string; and PagedAlloc's caption showed its `<code>` tags as text. The computed font, size, weight, style and color of every italic, subscript, superscript, bold, `small`, `code` and `tspan` element match too (51 widgets; the 5 migrated before that baseline was taken were checked by their HTML only). Type check 0 errors, tests 12/12, 92 pages built, 0 broken references, and the /widgets/ catalog lists the `locale` prop for all 60.
- Kept in the components as data, not moved: example sentences and tokens that are the figure's input (KvSteps' words, EngramHash's tokens and its default selection) and words in the measured data files. They are part of what the figure computes on; an English page would need its own examples and data, not a translation of these.

Open:

- KvCalc's model notes (short names, why a model's cache looks the way it does, context-length notes, the parts of each cache layout) come from `src/data/kv.ts`, which is Chinese-only like the rest of `src/data/`. They need localization in the data layer before an English page can use KvCalc.
- Captions stay in the resource files; whether they move into the MDX (see above) is still open for discussion.
- Other figures still hard-code Chinese: the component thumbnails in `src/figures/parts.ts`, `ModelDiagram.svelte` and `ModelCompare.svelte`. AGENTS.md (“Migrate gradually”) now says so; they move when they are next modified.

## 4. Full read of every article (“逐篇通读”) — Resolved, released

**Asked (user, 2026-12-13):** “逐篇通读” — read all 41 Chinese articles sentence by sentence, then the text in the figures, and fix whatever still reads as translated, colloquial or non-standard.

**How.** Each article's reader-facing lines (prose, captions, prediction questions and explanations, `<details>` summaries, tables; not code, display math or imports) were printed and read in order; every edit was an exact, single-match replacement, logged with old and new text (about 330 edits). Facts, numbers, citations and formulas were not changed. Natural idiomatic Chinese was left alone: 为什么… question headings, 一笔账 in passing, 最坏, 好处 / 坏处, 拦腰截断, 打平 inside a figure note. The figures' Chinese text (about 180 KB) was scanned with a list of the colloquialisms found in the articles, and each hit was read in context.

**What changed, by kind.**

| Kind | Examples |
|---|---|
| Slang for a technical idea | 撞车 / 撞上 → 哈希冲突 (ngram-embedding, EngramHash); 转圈 / 转进循环 / 同一圈 → 陷入循环 / 这段循环 (sampling, SamplingLoop, gists); 每步换人 → 每步替换请求 (continuous-batching, chunked-prefill, pd-disaggregation, parts.ts); 一次过模型 → 一次送进模型做前向计算; 毛病 → 问题; 互相串 → 互相干扰; 逐步加料 → 逐步扩展 (linear-attention) |
| Colloquial verbs and judgments | 瞎猜 / 闭着眼乱猜 → 随机猜测; 白放 → 闲置; 白猜 → 浪费; 扔掉 → 丢弃 / 去掉; 塞进 → 放进; 干活 → 工作; 大头 → 主要开销 / 很大一部分; 吃不满 → 用不满; 拖一拖 → 拖动 / 试试; 换得很亏 → 很不划算; 盯 → 关注; 凭什么 → 为什么 / 靠的是什么; 图什么 → 有什么用 |
| Calques and odd phrasing | 字符这个起点比看起来贵 → 以字符为起点，代价比看上去大; 这也是为什么 Gemma 4 31B 用 GeGLU → 因此 Gemma 4 31B 用的 GeGLU……; 正好是 ReLU 的本行 → 正好是 ReLU 擅长表示的分段线性函数; 这一页讲它改了什么 → 这一页讲它的结构……; 改了哪一处 / 改了哪里 → 的改进 / 改动 (mrope, yarn, rope tables) |
| Terminology | mrope: 图后的第一个文字 token ID是多少 → 图后第一个文字 token 的位置索引是多少 (the question asks for a position index, not a token ID); radix-attention: token id → token ID; Qwen3 词表“第 100,472 号” → token ID 100,472 (embedding); 上表 / 下图 → 前面那张表 / 下面的图 (rmsnorm, yarn) |
| Headings | rmsnorm 为什么放在子层的入口 → 归一化的位置：Pre-Norm 与 Post-Norm; kv-sharing 为什么位置要单独走一条 → 解耦 RoPE (neither is a link target) |
| Page titles | embedding 一张表里的数为什么会有意思 → Embedding：一张可学习的查找表; hyper-connections 残差流加宽：几条主干怎么混 → 残差流加宽：多条流的混合与约束; paged-attention PagedAttention：KV cache 的显存怎么分 → PagedAttention：KV cache 的分页管理; hicache HiCache：显存放不下的前缀缓存，挪到内存和存储里 → HiCache：前缀缓存的分层存储; flash-attention FlashAttention 省的是哪一笔 → FlashAttention：分块计算的精确注意力; yarn 读 128K 时改了 RoPE 的什么 → YaRN：把 RoPE 从 4K 扩展到 128K. Titles phrased as natural questions were kept (为什么要除以 √d, 图片怎么变成 token…); `swa` keeps the short title “SWA” like “KV cache” and “PD 分离”. |
| Questions | Six page questions changed (swiglu, moe-routing, mtp, hyper-connections, expert-parallel, gptq); `scripts/check-content.mjs` requires the frontmatter question and `src/data/parts.ts` to match, so both were edited. |

The most edits went to sparse-compressed (32; 挑 / 不挑 / 压 / 减法 shorthand: the table now reads 是否选择、是否压缩, 不挑时 → 不做选择时; the same phrase was still in the DsaPick figure in four places, two labels and two readout sentences, and was changed there with the SVG-text fixes, released 2026-12-13), flash-attention (17), kv-sharing (17) and linear-attention (17).

**Checked.** Type check 0 errors; tests 10/10 and content checks pass (41 articles, questions match `parts.ts`); 92 pages built; `check-pages` 0 broken references; all 605 Chinese fragment links in the build resolve. At 375 px on the real pages: the five new titles break into two lines at the colon (the first tries for flash-attention and paged-attention split “IO / 感知” and “KV / cache”, so those two were rewritten; plain-text tests in the page did not predict this, because the site's Chinese–Latin spacing changes the break points); GqaMerge's axis label 均匀随机猜测 15 万 stays inside the figure; SamplingLoop's legend and readout wrap cleanly. Viewport reset to desktop.

**Not changed, Open.**

- ~~`src/data/essence.ts` still has 扔掉 (mtp), 该盯 (quantization), 逐步加料 (linear-attention), 路由塌缩 (moe-routing).~~ **Resolved, essence pending review** (user: “Change both”, 2026-12-13): 去掉, 应该关注, 的逐步扩展, 路由坍缩; wording only, meaning unchanged. The header of `essence.ts` records the change as pending review; only a human marks it verified.
- ~~“Collapse” is written 塌缩 in moe-routing but 坍缩 in rmsnorm.~~ **Resolved** (same answer): 坍缩 everywhere, the more common form in Chinese technical writing (mode collapse 模式坍缩, representation collapse 表示坍缩). Changed in moe-routing (3 places), MoeRoutingBias (the γ = 0 message) and the essence sentence; the qk-norm gist's colloquial “softmax 塌到一个词上” now matches its article: “softmax 几乎把全部权重给一个词”. No 塌 is left in `src/` or the build. Re-checked: type check 0 errors, tests 10/10, 92 pages built, `check-pages` 0 broken references; on the moe-routing page 坍缩 appears 4 times and 塌 none.
- ~~RadixTree has 算完不扔 and 是编的; SamplingKnobs and AttnQkv were not scanned in detail.~~ **Resolved, released** (2026-12-13, after the phone-layout session finished; approved with “可以提交发布”): every line of text in the three figures was read. RadixTree: 算完不扔 → 算完不丢弃; 缓存本身不用搬 → 不需要移动; 多轮对话省得最多的就是这种情况 → 多轮对话正是前缀复用节省最多的场景; 被别人复用，等它们自己变成叶子才轮到 → 被其他请求复用，……才会被淘汰; 正在跑的请求用着的节点 → 正在处理的请求用到的节点; legend 这次新算、加进树 → 这次新计算、加入树中; caption 长度是编的 → 是假设的. SamplingKnobs: slider label 留几个 k → 保留个数 k; `aria-label` 调哪一个 → 调节哪个参数; 点一下，看看……接什么 → 点击按钮，查看……接出什么; 低于它的都清掉 → 清零 (as top-k's 其余清零); 排名低不等于接不下去 → 不等于不能作为续写. Kept, to match the sampling article as reviewed: 抽 / 抽样, 门槛, 原样的分布, the tick label 不截 (a tick has no room for 不截断). AttnQkv: nothing to change (这叫 sink matches the article's “sink 的来由”). Checked on the real pages at 375 px (RadixTree all six steps, AttnQkv all eight states, SamplingKnobs top-k and min-p after a draw) and at 1280 px (the RadixTree legend stays on one line; 保留个数 k is not cut and the slider keeps its width).
- In GqaMerge at 375 px the row label “两两取平均：4 组” leaves 组 alone on a line; seen while checking, existing before this change, not fixed.

