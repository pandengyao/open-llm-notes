# Reader edition · 2026-12-15

## Audit and release scope

The Chinese library had 38 MDX articles plus four post-training routes with short answers. The reading units are now 23 architecture, 15 inference systems and four post-training articles, covering 51 component IDs. The four existing multi-component articles and all 13 entry redirects stay in place. No new English article or model ranking was created. The user explicitly requested direct publication following local checks. This is not a human verification of the new or revised essence sentences; those remain pending.

- **Navigation.** MDX titles are canonical for reading surfaces, metadata and search. Short technical terms on diagrams and inline references still identify the underlying component. The stable section fragments in merged articles distinguish those targets. Edited prediction prompts keep their previous fragments.
- **Layout.** A warm paper background, restrained ink-green controls, dark-mode tokens, serif headings, a 72ch reading measure capped at 46rem and thin rules replace the dense home card grid. Mechanism colors keep their original meanings. Inline redirect styles prevent a fallback document from adding 48px of horizontal padding to every article on phones.
- **Examples.** Every article has a direct `#worked-example` link. There are 43 numerical SVG traces, including a separate `#mla-example`, and four additional training-flow figures. The data is in `src/figures/traces.ts`, words in `src/i18n/`, and captions in MDX. Numbers in toy examples are constructed inputs, not measurements of named hardware or models.
- **Quality gates.** `npm run check`, `npm test`, `npm run build` and `python3 scripts/check-pages.py` cover diagnostics, numerical checks, collection invariants and the production graph. The pre-release browser review included 320/375/768/1024/1100/1440 px, light and dark themes, the model picker, search filters, the article drawer and outline, old URLs, overflow containers and all twelve registered experiments at 375 and 1440 px. An earlier pass found oversized pinned columns, a moving label that could coincide with a fixed label, and a missing shared reset on the attention experiment. The revision shortens the affected headers, uses separate label radii and registers the common reset action.

## Source checks

**Primary sources fetched on 2026-12-15 for the new objectives and the attention scaling qualification:**

- [**Hugging Face TRL, SFTTrainer: completion-only and assistant-only loss**](https://huggingface.co/docs/trl/sft_trainer)
- [**Rafailov et al. (2023), Direct Preference Optimization, §§3–4**](https://arxiv.org/pdf/2305.18290)
- [**Shao et al. (2024), DeepSeekMath, §4.1 and §4.1.2**](https://arxiv.org/pdf/2402.03300)
- [**Hinton, Vinyals & Dean (2015), Distilling the Knowledge in a Neural Network, §2**](https://arxiv.org/pdf/1503.02531)
- [**Yang et al. (2022), Tensor Programs V, Definition 4.1**](https://arxiv.org/pdf/2203.03466)

The review records separate article-specific resolutions from human sign-off. Existing historical measurements and model-specific benchmarks were not all rerun. The site build and the browser checks do not constitute a reproduction of those experiments.

## Live review and corrective pass

**Published baseline for this pass.** [**First Pages deployment, f470601**](https://github.com/pandengyao/open-llm-notes/actions/runs/49510919952) succeeded on 2026-12-15. All 93 served documents matched the local title, description, canonical and redirect checks. All 4,528 internal link and redirect instances resolved, including fragments, and 98 directly referenced assets matched local bytes. Chrome checked 80 non-redirect routes at 375 px in both themes, 1280 px light and 1440 px dark. The automated checks for page overflow, visible SVG text collisions and console errors passed, but inspecting screenshots and scanning all DOM IDs found issues not covered by those checks.

**Question.** Why change a page that passed the link and overflow checks?

**Answer.** The engineering overview rendered five catalog illustrations twice. Their SVG pattern IDs collided, and the phone layout reduced annotated diagrams to 72 px. It also presented speculative verification as a required decode stage. The overview now follows a request with a partial prefix hit through scheduling, prefix reuse, prefill, sampling and decoding. Its links have the actual article titles. Narrow catalogs use a text index rather than miniaturized diagrams; the article figures are unchanged.

**Where.** `SectionPage.astro`, `src/i18n/pipeline.ts`, `Catalog.astro` and `PartCard.astro`. `scripts/check-pages.py` reproduced all five collisions in the first build and now rejects repeated IDs anywhere in a document. **Status: Resolved.**

**Question.** Can a closing mark end up alone at the left edge after a formula?

**Answer.** Yes. An equation is a scrollable inline box, and the browser allowed a break before the following full stop in DPO at 1440 px and RMSNorm at 320 px. The build now groups the equation with adjacent Chinese closing punctuation without modifying its accessible MathML. Only the equation can scroll.

**Where.** `src/lib/rehype-math-tail.mjs`, `src/styles/global.css` and `scripts/tests/math-tail.test.mjs`. **Status: Resolved.**

**Technical review.** The [**tokenizer record**](tokenizer.md) distinguishes the order in the real vocabulary from the general merge rule. Regression tests now exercise all 43 numerical traces, including overlapping BPE merges, attention masks, non-orthogonal memory writes, asymmetric routing and both sides of the transfer break-even points. These are checks on teaching examples, not measurements of deployed models.

## Mobile article stability · 2026-12-18

**Question.** Why did a working model link sometimes skip the answer, and why did the text below a table keep moving even after loading?

**Baseline.** At **`238c55a`**, two cold Chrome passes at 375 × 812 with normal motion missed 7 of 16 headings. The affected targets were `#csa2`, `#glm-kpool`, `#minimax-blocks` and `#inkling-bias`. Independently, the height of **CSA2 table 4** alternated between 388.16 and 530.75 CSS px at 375 px; **AWQ table 1** alternated between 177.22 and 224.75 at 320 px. A wider scan found 13 unstable table or adjacent-block samples in six articles, including downstream movement. A matching fragment or a single screenshot did not detect these failures.

**Resolved in the sampled browser.** Incoming fragments were animating to offsets measured before layout settled. [**Topic**](../../src/layouts/Topic.astro) lets the browser place them immediately. [**Reading position**](../../src/lib/reading-position.ts) respects the actual header and target insets, cancels pending correction on reader input and distinguishes reload from history traversal. It leaves restored live documents alone, remembers a visible block and keyboard focus for a rebuilt document, and uses per-entry positions for in-page history where the Navigation API is available. [**Evidence disclosures**](../../src/components/common/TopicEvidence.astro) open without issuing a competing scroll.

**Independent table fix.** The last cell's padding was both an output and an input of column measurement. [**Article enhancement**](../../src/lib/article.ts) now measures the table without the trailing snap space; [**CSS**](../../src/styles/global.css) puts that space outside its cells. [**Resize handling**](../../src/lib/scroll-state.ts) batches table updates outside observer delivery. Oversized columns pan freely: mandatory snapping had made the right end of **RMSNorm table 2** unreachable at 320 px.

**Verification.** [**Browser regression**](../../scripts/check-reading-stability.py) exercises fresh featured links, a scrolled outline return, reload, keyboard focus on return, and 60 consecutive table frames with the following text, keyboard panning, end access and resizing. Local checks included both themes at 320, 375, 768 and 1440 px, delayed fonts, restored and reconstructed documents, and 627 resize samples across the 37 articles with enhanced tables. The first layout fix alone left observer delivery errors; a later absolute-offset restoration still drifted when the outgoing document changed height. Both failures were reproduced before revising the implementation.

**Pending verification.** Physical phones and other browser engines remain untested. A changed viewport width or unavailable history features leave restoration to the browser. These checks do not verify article content or resolve the separate mobile search dismissal offset.

## Title and figure ledger

Titles below quote the old and new Chinese surfaces. The article link goes to the worked example, the record link to the reasoning and any pre-existing open questions. The four former short-answer pages are marked explicitly.

### Model architecture

| Record | Previous title | Article | New diagrams and worked example |
|---|---|---|---|
| [01](tokenizer.md) | **BPE 分词：从字节到 token ID** | [**字节级 BPE：合并优先级与 token ID**](https://pandengyao.github.io/open-llm-notes/tokenizer/#worked-example) | **重叠符号对的优先级** — Overlapping byte pairs and merge priority |
| [02](embedding.md) | **Embedding：一张可学习的查找表** | [**Embedding：按 token ID 查表与梯度累加**](https://pandengyao.github.io/open-llm-notes/embedding/#worked-example) | **重复查表的反向传播** — Repeated lookup and scatter-add |
| [03](vit.md) | **图片怎么变成 token** | [**ViT：图像分块与视觉 token 投影**](https://pandengyao.github.io/open-llm-notes/vit/#worked-example) | **分块投影与序列长度** — Patch projection and sequence scaling |
| [04](position-encoding.md) | **位置编码：RoPE、YaRN、M-RoPE 与 NoPE** | [**位置编码：RoPE 的相对相位与长上下文扩展**](https://pandengyao.github.io/open-llm-notes/position-encoding/#worked-example) | **旋转方向与共同平移** — Joint rotation and a signed position offset |
| [05](attention.md) | **注意力：q、k、v 为什么要分开** | [**因果自注意力：Q、K 打分与 V 聚合**](https://pandengyao.github.io/open-llm-notes/attention/#worked-example) | **因果掩码与一行输出** — Causal mask and a weighted value row |
| [06](attention-scaling.md) | **为什么要除以 √d** | [**缩放点积注意力：分数方差与 Softmax 饱和**](https://pandengyao.github.io/open-llm-notes/attention-scaling/#worked-example) | **减去最大值与缩放的差别** — Scale versus shift at large logits |
| [07](attention-sink.md) | **门控与 Attention Sink：多出来的注意力放在哪** | [**Attention Sink：归一化约束与输出门控**](https://pandengyao.github.io/open-llm-notes/attention-sink/#worked-example) | **虚拟分数与逐维门控** — Virtual sink versus output gate |
| [08](mha.md) | **多头注意力：为什么拆成很多个小头** | [**多头注意力：独立权重与输出投影**](https://pandengyao.github.io/open-llm-notes/mha/#worked-example) | **两个头独立归一化** — Independent normalization and concatenation |
| [09](kv-sharing.md) | **KV 共享与压缩：MQA、GQA 与 MLA** | [**MQA、GQA 与 MLA：共享 KV 头还是压缩表示**](https://pandengyao.github.io/open-llm-notes/kv-sharing/#worked-example) · [MLA](https://pandengyao.github.io/open-llm-notes/kv-sharing/#mla-example) | **同组查询头的不同输出**; **MLA 的投影吸收** — Four query heads, two KV groups and low-rank absorption |
| [10](swa.md) | **SWA** | [**滑动窗口注意力：局部掩码与跨层感受野**](https://pandengyao.github.io/open-llm-notes/swa/#worked-example) | **跨两层的最远可达位置** — Two-hop reach under a causal band mask |
| [11](sparse-compressed.md) | **稀疏与压缩注意力：DSA、CSA 与 HCA** | [**DSA、CSA 与 HCA：稀疏选择与分块压缩**](https://pandengyao.github.io/open-llm-notes/sparse-compressed/#worked-example) | **先选位置与先压缩的差异** — Selection before and after block compression |
| [12](linear-attention.md) | **线性注意力：Mamba-2、Gated DeltaNet 与 KDA** | [**线性注意力与状态空间：衰减、写入和纠错**](https://pandengyao.github.io/open-llm-notes/linear-attention/#worked-example) | **一次带衰减的纠错写入** — Residual write into a non-orthogonal memory |
| [13](swiglu.md) | **SwiGLU：FFN 里多了一路乘法** | [**SwiGLU：双分支门控与 FFN 参数预算**](https://pandengyao.github.io/open-llm-notes/swiglu/#worked-example) | **正负门值的逐通道作用** — Signed gates and projection budget |
| [14](moe.md) | **MoE：参数很多，每个 token 只用一小部分** | [**混合专家模型：稀疏激活与参数容量**](https://pandengyao.github.io/open-llm-notes/moe/#worked-example) | **从逐 token 路由到专家负载** — Top-two routing, load and weighted output |
| [15](moe-routing.md) | **MoE 路由与负载均衡** | [**MoE 路由：专家选择偏置与负载均衡**](https://pandengyao.github.io/open-llm-notes/moe-routing/#worked-example) | **偏置改变集合，不直接改变混合比例** — Selection bias without reweighting |
| [16](ngram-embedding.md) | **N-gram 查表：把固定搭配直接查出来** | [**N-gram 嵌入：多路哈希与上下文查表**](https://pandengyao.github.io/open-llm-notes/ngram-embedding/#worked-example) | **一次碰撞与多路寻址** — A collision in one hash table only |
| [17](residual.md) | **残差连接：每层只写一个改动量** | [**残差连接：恒等路径与梯度传播**](https://pandengyao.github.io/open-llm-notes/residual/#worked-example) | **恒等路径与梯度相消** — Cancellation on one axis, gain on the other |
| [18](rmsnorm.md) | **RMSNorm：只管尺度，不管均值** | [**RMSNorm：不做中心化的均方根归一化**](https://pandengyao.github.io/open-llm-notes/rmsnorm/#worked-example) | **非零均值与逐维增益** — Nonzero mean and learned gain |
| [19](hyper-connections.md) | **残差流加宽：多条流的混合与约束** | [**多路残差连接：双随机混合与信号增益**](https://pandengyao.github.io/open-llm-notes/hyper-connections/#worked-example) | **行归一化与列约束** — Row versus doubly stochastic mixing |
| [20](qk-norm.md) | **QK-Norm：打分前先把 q、k 拉回固定尺度** | [**QK-Norm：逐头归一化与注意力分数尺度**](https://pandengyao.github.io/open-llm-notes/qk-norm/#worked-example) | **范数漂移与方向重加权** — Norm drift and unequal learned gains |
| [21](lm-head.md) | **输出层：给词表里每个 token 打一个分** | [**语言模型输出层：词表投影与权重共享**](https://pandengyao.github.io/open-llm-notes/lm-head/#worked-example) | **共享权重与候选排序** — Tied projection with a ranking reversal |
| [22](sampling.md) | **采样：从分数里挑下一个 token** | [**解码采样：温度缩放与概率截断**](https://pandengyao.github.io/open-llm-notes/sampling/#worked-example) | **温度与 top-p 的执行顺序** — Order-sensitive temperature and nucleus filtering |
| [23](mtp.md) | **MTP：每个位置多预测一个 token** | [**多 token 预测：训练目标与推理草稿**](https://pandengyao.github.io/open-llm-notes/mtp/#worked-example) | **训练标签与序列尾部** — Shifted training targets and the missing tail |

### Inference systems

| Record | Previous title | Article | New diagrams and worked example |
|---|---|---|---|
| [24](continuous-batching.md) | **连续批处理** | [**连续批处理：迭代级调度与槽位复用**](https://pandengyao.github.io/open-llm-notes/continuous-batching/#worked-example) | **两个槽位的迭代时间线** — Uneven request lengths and an early refill |
| [25](chunked-prefill.md) | **分块预填充** | [**分块预填充：token 预算与解码间隔**](https://pandengyao.github.io/open-llm-notes/chunked-prefill/#worked-example) | **解码负载变化时的分块预算** — Changing decode load and a partial last chunk |
| [26](pd-disaggregation.md) | **PD 分离** | [**Prefill 与 Decode 分离：调度隔离与 KV 传输**](https://pandengyao.github.io/open-llm-notes/pd-disaggregation/#worked-example) | **阶段隔离的时延收支** — Transfer break-even with a fixed startup cost |
| [27](expert-parallel.md) | **专家并行** | [**专家并行：跨设备分发与加权汇合**](https://pandengyao.github.io/open-llm-notes/expert-parallel/#worked-example) | **本地专家与远端专家的分发** — Local and remote dispatch with a return path |
| [28](kv-cache.md) | **KV cache** | [**KV cache：因果复用与显存开销**](https://pandengyao.github.io/open-llm-notes/kv-cache/#worked-example) | **追加一个位置的字节账** — Per-layer bytes and incremental decode reads |
| [29](paged-attention.md) | **PagedAttention：KV cache 的分页管理** | [**PagedAttention：逻辑块映射与显存碎片**](https://pandengyao.github.io/open-llm-notes/paged-attention/#worked-example) | **跨块寻址与尾块空位** — Two page boundaries and a partial block |
| [30](radix-attention.md) | **RadixAttention：开头相同的请求，前缀只算一次** | [**RadixAttention：基数树索引与前缀复用**](https://pandengyao.github.io/open-llm-notes/radix-attention/#worked-example) | **公共前缀与相同后缀** — Prefix split and a matching but unusable suffix |
| [31](hicache.md) | **HiCache：前缀缓存的分层存储** | [**HiCache：分层 KV 存储与回迁成本**](https://pandengyao.github.io/open-llm-notes/hicache/#worked-example) | **固定开销与回迁临界长度** — Short versus long hits across the same link |
| [32](flash-attention.md) | **FlashAttention：分块计算的精确注意力** | [**FlashAttention：在线 Softmax 与显存读写**](https://pandengyao.github.io/open-llm-notes/flash-attention/#worked-example) | **跨块更新最大值与加权和** — Rescale an earlier block after a maximum changes |
| [33](speculative-decoding.md) | **投机解码：小模型先猜，大模型一次验完** | [**投机解码：接受概率与拒绝后的分布校正**](https://pandengyao.github.io/open-llm-notes/speculative-decoding/#worked-example) | **拒绝一次后如何分配剩余概率** — Probability overlap and a two-way residual draw |
| [34](quantization.md) | **量化：少存几位，输出怎样尽量不变** | [**低比特量化：分组尺度与舍入误差**](https://pandengyao.github.io/open-llm-notes/quantization/#worked-example) | **离群值怎样改变邻近权重** — An outlier with global and group scales |
| [35](gptq.md) | **GPTQ：量化一列，让后面的权重补上误差** | [**GPTQ：逐列量化与二阶误差补偿**](https://pandengyao.github.io/open-llm-notes/gptq/#worked-example) | **相关输入怎样改变下一次舍入** — Correlated columns and a changed rounding decision |
| [36](awq.md) | **AWQ：给重要的输入通道换一把更细的尺子** | [**AWQ：激活感知的权重通道缩放**](https://pandengyao.github.io/open-llm-notes/awq/#worked-example) | **通道放大的有效区间** — A useful rescale and an excessive rescale |
| [37](smoothquant.md) | **SmoothQuant：把激活的难度挪一部分给权重** | [**SmoothQuant：激活离群值与通道尺度迁移**](https://pandengyao.github.io/open-llm-notes/smoothquant/#worked-example) | **激活与权重的反向缩放** — Equal floating-point dot products, different quantized outputs |
| [38](qat.md) | **QAT：训练时就带着量化** | [**量化感知训练：伪量化与直通估计**](https://pandengyao.github.io/open-llm-notes/qat/#worked-example) | **浮点更新如何跨过舍入边界** — Small updates crossing a quantization threshold |

### Post-training

| Record | Previous title | Article | New diagrams and worked example |
|---|---|---|---|
| [39](sft.md) | **监督微调（原为占位页）** | [**监督微调：因果移位与回答损失掩码**](https://pandengyao.github.io/open-llm-notes/sft/#worked-example) | Training flow and **首个回答由哪个位置预测** — Shifted labels, response mask and gradient path |
| [40](dpo.md) | **DPO（原为占位页）** | [**DPO：偏好对与参考策略的对数概率比**](https://pandengyao.github.io/open-llm-notes/dpo/#worked-example) | Training flow and **两个概率同时下降的偏好对** — Both probabilities fall while preference improves |
| [41](grpo.md) | **GRPO（原为占位页）** | [**GRPO：组内优势估计与策略裁剪**](https://pandengyao.github.io/open-llm-notes/grpo/#worked-example) | Training flow and **一组四份回答的优势与裁剪** — Mixed rewards, clipping and the zero-variance case |
| [42](distillation.md) | **蒸馏（原为占位页）** | [**知识蒸馏：温度软化与分布匹配**](https://pandengyao.github.io/open-llm-notes/distillation/#worked-example) | Training flow and **首选相同，尾部排序相反** — Same argmax, opposite tail probabilities |
