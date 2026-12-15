// Each component's “essence”: one sentence that states plainly what it does, shown at the very top of the component page and at the start of the home-page architecture diagram's hover text.
// This is the soul of the product (see AGENTS.md, product principle 4). Rules:
// - text: what follows directly from math or code, written as a plain statement. Accuracy comes first: exposing the mechanism is not the same as making an analogy; use a metaphor only when it matches the mechanism point for point.
// - views: one interpretation from research, not the single settled conclusion; label it “一种解释” (one interpretation) and give the citation in source.
// - Division of labor with gists.ts: a gist answers the specific question on the card; the essence says what the component itself is.
// 2026-11-26: drafted, then checked entry by entry by an expert (AWQ against §3 of the paper).
// 2026-11-27: merged updates from each component page's writing report and content review.
// 2026-12-09: added “q 为什么不存” (why q is not cached) for kv-cache and shared blocks for paged-attention; pending review.
// 2026-12-12: added the family sentence for the merged article sparse-compressed (DSA, CSA, HCA; see articles.ts), linear-attention (Mamba-2, Gated DeltaNet, KDA) and kv-sharing (MQA, GQA, MLA); all pending review.
//   Merged articles show their own sentence at the top and each component's sentence, unchanged, at the start of its section.
// 2026-12-13: wording only, no change in meaning: linear-attention 逐步加料 → 的逐步扩展, mtp 扔掉 → 去掉, quantization 该盯 → 应该关注, moe-routing 路由塌缩 → 路由坍缩 (one word for “collapse” site-wide); pending review.
// 2026-12-13: added the family sentence for the merged article position-encoding (RoPE, YaRN, M-RoPE, NoPE); pending review.

export interface Essence {
  text: string;
  source?: string;
}

export const essence: Record<string, Essence> = {
  tokenizer: { text: '分词是一种压缩：用一张有限的词表把文本切成片段，常见的组合合成一个 token，罕见的拆成更小的块。字节级 BPE 退到最底层是 256 个单字节，所以任何 UTF-8 文本都切得出来。' },
  embedding: { text: 'Embedding 是一张可学习的查找表：词表里每个 token 一行，token ID 就是行号，取一行等于用 one-hot 向量乘这个矩阵。表里的数和其余参数一起，按预测下一个词的损失训练。' },
  vit: { text: 'ViT 把图片当成一句话：切成固定大小的块，每块拉平后乘同一个可学习矩阵变成一个 token（等价于核大小和步长都等于块边长的一次卷积），加上位置向量交给标准 Transformer。原始、非混合式的 ViT 除了切块和换分辨率时对位置向量做二维插值，不像卷积网络那样在各层写入二维邻域结构，块与块的空间关系主要靠数据学出来；本页的 Qwen2-VL 视觉编码器去掉了这种位置向量、改用二维 RoPE，不在这个概括里。接到语言模型上还需要一个连接模块，本页的 Qwen 例子是把相邻 2×2 个 token 合并、用 MLP 投影到语言模型的维度，和文字排进同一个序列。' },
  rope: { text: 'RoPE 把位置写成旋转角度：q、k 的每对维度各自按所在位置转 mθᵢ、nθᵢ，两者做内积时角度相减，位置只通过相对距离 m − n 影响分数；分数仍取决于 q、k 的内容。' },
  yarn: { text: 'YaRN 给 RoPE 换刻度：按每对维度在训练长度里转了几圈分三段，转得多的不动，不满一圈的按扩展倍数放慢（和 PI 一样），中间线性过渡；另外把注意力分数整体乘一个随扩展倍数增长的系数 (0.1 ln s + 1)²。前者让训练中不满一圈的低频维度不转出原来的角度范围、最快的高频维度保持原速，后者补偿变长后注意力分布变平；这个系数是在 LLaMA 上拟合出来的经验式。' },
  nope: { text: '不加位置编码时，注意力本身对输入顺序不敏感：双向注意力是置换等变的，打乱顺序只让输出跟着换位置；没有别的顺序来源、各位置共用同一套参数时，整个双向 Transformer 也是这样，学不出位置。因果遮罩打破了这种对称，第 n 个词只看得到前 n 个词，但 softmax 求的是加权平均而不是个数，遮罩本身不直接给出位置索引；有起始标记这类锚点时，存在参数能让模型把位置算出来。Haviv 等的实验里，不加位置编码的 1.3B 因果语言模型（the Pile，序列 1024）中间层能被探针读出绝对位置；RoBERTa-large 结构的双向掩码语言模型（the Pile，序列 128）不加位置编码则训练失败。', source: 'Kazemnejad 等，2023（arXiv 2305.19466，§5.1 定理 1、附录 C.1）；Haviv 等，2022（arXiv 2203.16634，§5、§6、表 4）' },
  mrope: { text: 'M-RoPE 给每个 token 三个位置索引（时间、行、列），并把 RoPE 的旋转维度分成三组，各组按自己那个轴的索引转；每组内部仍是 RoPE，所以位置只通过两个 token 在每个轴上的索引差进入分数，分数仍取决于内容。文字的三个位置索引相同，数学上就是普通 RoPE。' },
  attention: { text: '注意力是一次可微的模糊查表：每个词用自己的 q 和前文每个词（含自己）的 k 做点积，经 softmax 变成一组非负、加起来为 1 的权重，输出是这些词的 v 按权重的加权平均。q、k 只决定权重，取回来的是 v；权重由当下的内容算出来，不是固定参数。在标准 Transformer 里，这是词与词之间交换信息的唯一地方。' },
  'attention-scaling': { text: '除以 √d 是在控制 softmax 的温度：初始化时若 q、k 各分量独立、均值 0、方差 1，点积的方差是 d；除以 √d 把它拉回 1，分数的尺度不再随维度变大。' },
  'attention-sink': { text: 'softmax 的权重必须加起来等于 1：就算当前词没有要找的东西，也得把全部权重分给前文（含自己）的 token。针对这个约束有两种改法，都不占缓存，也都要在训练里学会使用：在分母里加一个可学习、不带 value 的 sink 分数，真实 token 的权重合计就可以小于 1，相当于多了一个“取回零向量”的选项；或者在注意力输出上乘一个由当前词决定的门，权重分配不变，只把取回的结果缩小。', source: 'Xiao 等，2023，StreamingLLM（arXiv 2309.17453）§3.1；Qiu 等，2025，Gated Attention（arXiv 2505.06708）§4.3' },
  mha: { text: '多头是把一次查表拆成几次并行的小查表：每个头用自己的投影在一个较小的子空间里打分，各自得到一套权重、取回一份 v，拼起来再经输出矩阵写回。同一个词在同一层因此能同时有几种注意力分配。总宽度 h·d_h 固定时，投影参数、KV cache 和主要矩阵乘的计算量都和单个宽头一样；每头宽度固定时，它们随头数成正比。' },
  mqa: { text: 'MQA 让所有 query 头共用一组 K、V：每个头还用自己的 q 各算一套权重，但只能从同一张表里取。头数、每头 K/V 宽度、序列长度和存储精度都相同，且不计张量并行时的复制，KV cache 是同形状 MHA 的头数分之一。省下的是生成时每一步要从显存读的缓存字节，同时生成的序列越多、上下文越长，省得越多；实际生成速度不一定按同样的比例提高。' },
  gqa: { text: 'GQA 是在“每个头一张表”和“所有头一张表”之间取中间：每个头保留自己的 q，几个头共用一组 K、V。其他条件相同时，缓存和 KV 的组数成正比。' },
  mla: { text: 'MLA 用一个低秩投影把每个词压成一个低维向量来存，各头的 K、V 都从它展开；再用矩阵乘法的结合律把“展开”并进 q 的投影和输出投影，生成时注意力直接和压缩向量算。直接给这部分 key 加 RoPE 会让这种合并失效，所以位置信息单独走一小段所有头共用、不经过压缩的 key。' },
  swa: { text: 'SWA 让每层只看最近的一个窗口，远处的信息靠层层接力传过来，L 层最多看到约 L 个窗口那么远；这一层的缓存存满一个窗口以后就不再增长。接力只保证有一条路，不保证信息传过来还清楚。' },
  dsa: { text: 'DSA 是先粗筛再精查：一个很便宜的索引器给前文每个 token 打分，每个查询词只和分最高的 min(k, N) 个（N 是前文长度，V3.2 的 k 是 2048）做完整的注意力。索引器要给全部前文打分，所以只有前文足够长、索引器的开销小于省掉的那部分主注意力时，总计算才变少；它也不省缓存：前文每个 token 的 K、V 都得留着，索引器还要多存一份 key。' },
  csa: { text: 'DeepSeek-V4 的 CSA 是先给远处做摘要再挑：每 4 个 token 按学到的权重合成一条压缩条目（每条用到这 4 个和前一块的 4 个，第一条前面没有块，只有本块 4 个有效来源），压缩条目和索引器要打分的条目数都降到约 1/4（缓存实际省多少字节，还要看每条的维度、精度，以及滑动窗口和压缩途中要留的状态）；再按索引器分数最多挑 k 条压缩条目做注意力（已有的条目不足 k 条时全部选上），最近 128 个 token 和还没攒满一组的那几个交给同一层的滑动窗口原样看。' },
  hca: { text: 'HCA 是给远处做粗得多的摘要但全部都看：每 128 个 token 按学到的权重合成一条，不重叠、不挑选，前文的每一段都以一条摘要参与每一步的注意力；近处和还没攒满 128 个的那一块由同一层的滑动窗口原样看。' },
  'kv-sharing': { text: 'MQA、GQA、MLA 都是为了让生成时要存、要读的 KV cache 变小。MQA 和 GQA 让几个 query 头共用一组 K、V：每个头保留自己的 q，缓存和 KV 的组数成正比，MQA 是只有一组的极端，代价是同组的头只能在同一套 key、value 里挑。MLA 不让头共用，每层只存一个低维的压缩向量，各头的 K、V 都由它线性展开；生成时把展开矩阵并进 q 的投影和输出投影，直接和压缩向量算，位置信息另走一小段所有头共用、不经过压缩的 key。' },
  'sparse-compressed': { text: 'DSA、CSA、HCA 用两种办法减少每一步参与注意力的远处条目。挑选：一个比主注意力便宜得多的索引器给候选打分，每个查询词只和分最高的 k 条做注意力；它省计算、不省缓存，因为下一个词可能挑别的。压缩：相邻的 token 按学到的权重合成一条，以后的查询词共用，缓存和要看的条目一起变少，合成时丢掉的细节取不回来。DSA 只挑，HCA 只压（每 128 个 token 一条），CSA 先压（每 4 个一条）再挑。' },
  'position-encoding': { text: '注意力的打分只看 q、k 的内积，本身不知道词的先后，位置要另外放进去。RoPE 按位置索引旋转 q、k，位置只通过两个词的索引差进入分数；YaRN 改每对维度的转速和分数的尺度，让训练里转不满一圈的维度在更长的序列上也不转出训练时的角度范围；M-RoPE 给每个 token 时间、行、列三个位置索引，把旋转维度分给三个轴；NoPE 在部分层不转 q、k，这些层的先后只能来自因果遮罩加起始标记这类锚点，或者前面各层写进隐藏状态的位置信息。' },
  'linear-attention': { text: 'Mamba-2、Gated DeltaNet、KDA 不按 token 存 K、V，把前文压进每个头一个固定大小的状态矩阵 S，每来一个词更新一次，读的时候用 q 乘 S。三者是同一个更新式的逐步扩展：Mamba-2 每一步给整个 S 乘一个随当前词变的衰减（门），新内容直接累加；Gated DeltaNet 在门之外加 delta 规则，先用当前 key 读出 S 的预测，只写入预测错的部分，同一个 key 再写就是改写；KDA 把门从每个头一个数换成每个 key 维度一个数。状态大小和上下文长度无关；一个 key 维度为 d 的头只有 d 个两两正交的方向，要精确存的彼此独立的键值对多于 d 时必然互相覆盖。' },
  'gated-deltanet': { text: 'Gated DeltaNet 把前文压进每个头一个固定大小的“键→值”矩阵 S：每来一个词，先用门 α 让整个 S 按比例衰减，再用当前 key 读出 S 的预测，只沿这个 key 写入预测错的部分（delta 规则）。这两步合起来，正好是从衰减后的状态 αS 出发，对当前这对键值的平方误差 ½‖S k − v‖² 以学习率 β 走一步梯度下降。key 经 L2 归一化为单位向量，新 key 和旧 key 不正交时，这次写入漏进旧记录的部分正比于两个 key 的内积，也就是余弦（门的整体衰减另算）。', source: 'Yang、Kautz、Hatamizadeh 2024，arXiv 2412.06464，§3.1 式 10' },
  kda: { text: 'KDA 和 Gated DeltaNet 是同一种状态矩阵、同一条 delta 规则，只把门从每个头一个数换成每个 key 维度一个数：每一维有自己的衰减速度，一个头里就有几种不同的保留尺度。只看门的衰减、不计 delta 改写时，每一维有自己的保留因子，query 和 key 决定怎样组合这些因子（分量有正有负时，组合后的权重不一定随距离单调下降）；完整的 KDA 里，实际读到什么还取决于内容匹配和 delta 改写对各维的混合。所有分量相等时它就退回 Gated DeltaNet。', source: 'Kimi Team 2025，Kimi Linear 技术报告，arXiv 2510.26692，§3 式 1' },
  mamba: { text: 'Mamba 这一路的状态空间模型（SSM）把前文压进固定大小的状态 h：A 取负数，每来一个词旧状态乘 exp(Δ·A) 衰减，输入按离散化后的 B 写入，再按 C 读出。Mamba 让 Δ、B、C 由当前词算出，于是每个词自己决定留多少、写多少：旧状态乘 exp(Δ·A)，Δ·|A| 小时几乎原样留下，大时几乎被冲掉；新写入的是离散化后的 B̄ₜxₜ，A、B 固定时随 Δ 增大而增大，所以不能只看 Δ·|A| 判断写了多少。论文的解读是：Δ 大的词重置状态、只看当前输入，Δ 小的词保留状态、忽略当前输入（§3.5.2）。Mamba-2 再把衰减简化成每个头一个数，这时从零状态出发的核心递推和带衰减的线性注意力是同一个矩阵 Y = (L ∘ C Bᵀ) X（B 指离散化后的）：逐词递推是 SSM，整块相乘是没有 softmax 的注意力。完整的 Mamba-2 块还有短卷积、直连项 D、门控分支和输出投影，不在这个等式里。', source: 'Gu、Dao 2023，arXiv 2312.00752，§2–3、定理 1；Dao、Gu 2024，arXiv 2405.21060，§2（离散化约定）、§2.4、§5' },
  swiglu: { text: 'FFN 对每个 token 单独做一次“升维、非线性、降维”，token 之间不交换信息。SwiGLU 把输入投成两路，一路过 Swish 当门，和另一路逐元素相乘。它比两矩阵的 FFN 多一块矩阵；要和无偏置的两矩阵 FFN 对齐参数和矩阵乘加次数，可以把中间维度取为原来的 2/3（原论文做对比时就这样对齐），实际模型的中间维度各自选。' },
  moe: { text: 'MoE 把一层 FFN 拆成很多个专家，路由器为每个 token 只挑几个来算、按分数加权：固定专家大小和每个 token 选的个数时，参数随专家总数增长，专家部分的计算只随选中的个数增长；路由器打分、共享专家和跨卡通信另有开销。' },
  'moe-routing': { text: '路由器给每个 token 对每个专家打一个分，挑最高的 k 个、按分数加权输出；挑最高分本身不保证负载均衡，不加约束时 token 可能挤到少数专家上。DeepSeek-V3 给每个专家加一个只用于挑选、不进输出权重、按整批负载加减的偏置来拉平负载。' },
  'ngram-embedding': { text: 'N-gram 查表把每个位置结尾的几个 token 组合哈希成行号，从一张大表里直接取向量，再由一个门比较当前隐藏状态和取回向量投影出的 key，决定加进残差流多少；行号只由 token ID 决定。固定 n-gram 的阶数、头数、每行的维度和后面的模块，只增加表的行数时，每个 token 读的行数和投影的乘加次数都不随行数增长；这说的是计算量，实际延迟还要看表放在哪里、取回要多久。', source: 'Cheng 等 2026，Engram，arXiv 2601.07372 §2；DeepSeek-V4.1-Flash 的 inference/engram.py、inference/model.py（Hugging Face revision 314113f）' },
  residual: { text: '残差把每一层改成 x + F(x)：子层只算“在当前表示上加多少”，加回一条贯穿全模型的主干（残差流）。F 为 0 时信号原样传下去，反向时梯度里总有一项来自不经过任何子层的直通路径；它保证有一条路，不保证每层梯度一样大。' },
  rmsnorm: { text: 'RMSNorm 把一个向量除以它自己的均方根，再乘一组可学习的逐维缩放：忽略数值稳定项 ε 时，整体放大不改变输出；它不减均值、不加偏置。均值为 0 时，若缩放和 ε 相同、LayerNorm 不加偏置，两者完全相同。Pre-Norm 结构里它放在每个注意力、FFN 的输入上，残差主干本身不归一化。', source: 'Zhang、Sennrich 2019，arXiv 1910.07467，§4（均值为 0 时与 LayerNorm 相同）' },
  'hyper-connections': { text: '残差流加宽是把一条主干换成 n 条并行的流：每层从它们的加权和里读、把输出按权重写回，层与层之间用一个 n×n 矩阵混合各条流，子层宽度不变。mHC 要求混合矩阵是双随机矩阵（每个数不小于 0，每行、每列加起来是 1）：精确的双随机矩阵谱范数不超过 1，相乘后仍是双随机矩阵，所以只看残差混合这条直通路径，连乘多少层都不会放大信号（子层写入的部分不在这个保证里）。实现里用有限次（20 次）Sinkhorn 迭代近似这个约束，结果只是近似双随机，没有严格相同的保证，27B 模型上放大倍数峰值约 1.6。', source: 'DeepSeek 2025，arXiv 2512.24880，§4.1–4.2、§5.4' },
  'qk-norm': { text: 'QK-Norm 在打分前对每个头的 q、k 各做一次归一化。本站讲的 Qwen3 版本用 RMSNorm：RMSNorm(c·x) = RMSNorm(x)（c > 0，忽略数值稳定项 ε），所以分数不再随投影矩阵的整体大小平方增长；之后乘一组可学习的逐维缩放，照样除以 √d。缩放固定时分数有上界，但缩放参数在训练中可以长大，上界也跟着变大；上界以内的实际分数还取决于 q、k 的方向。别的 QK-Norm 写法不一定这样，例如 L2 归一化成单位长度、再乘一个可学习的标量，就不再除以 √d。' },
  'lm-head': { text: '输出层用一个“词表 × 隐藏维度”的矩阵给每个 token 打分：分数是最后一层的向量和这个 token 那一行的内积，softmax 后就是下一个 token 的概率。所以几千维也能给十几万个 token 打分，代价是所有上下文的原始线性分数（logits）拼起来秩不超过隐藏维度；这张表可以和输入的 Embedding 共用，省下 V × d 个参数。' },
  sampling: { text: '采样是在模型给出的下一个 token 分布上按概率随机选：温度 T > 0 时把 logits 除以 T，缩放分数之间的间距、只改分布的尖锐程度，不改排序；温度 0 不能直接代进这个除法，本站的交互图把它当成直接取第一名（贪心）。top-k、top-p、min-p 先截掉尾巴，把留下的重新归一化再抽，区别只在留多少：固定个数、凑够累计概率、或不低于第一名概率的一定比例。' },
  mtp: { text: 'MTP（多 token 预测）让每个位置除了下一个 token，还要预测再往后的几个 token，多出的预测损失从共享的主干反传，改变的是主模型本身。做法各家不同：Gloeckle 等在共享主干上并排接几个独立的头；DeepSeek-V3 接的是串联的小模块，预测第 2 个 token 时输入里有第 1 个 token 的 embedding（训练时用数据里真实的 token），所以它预测的是“接了这个词以后再接什么”，多出的损失乘一个小权重 λ 加进训练。V3 推理时可以把模块去掉，也可以留着当投机解码的草稿。', source: 'DeepSeek-V3 技术报告（arXiv 2412.19437）§2.2；Gloeckle 等 2024（arXiv 2404.19737）§2' },
  'kv-cache': { text: 'KV cache 是用显存换计算：因果遮罩保证前文的 k、v 不会再变，存下来以后每一步只算新词那一行；前文的 q 只在自己那一行用过一次，后面不再用，所以不存。代价是缓存随长度线性增长，每生成一个词都要把用到的缓存从显存读一遍。' },
  'flash-attention': { text: 'FlashAttention 算的是标准注意力，没有用稀疏或低秩近似，矩阵乘的计算量也没少（反向还要重算一遍注意力矩阵）；它省的是显存读写：分块在片上算完，用在线 softmax 逐块合并，N×N 的分数矩阵从不完整写进显存。实际浮点结果会因分块顺序、中间精度和具体内核略有不同。' },
  'paged-attention': { text: 'PagedAttention 把操作系统的分页内存搬到 KV cache 上：KV 切成固定大小的块，用块表把请求的逻辑块映射到不连续的物理块，用到多少分多少，每条请求最多浪费最后一块的零头；开头相同的序列还能共用同一批只读块，要往里写时复制一份。注意力内核按块表去取 K、V。' },
  'radix-attention': { text: 'RadixAttention 把 KV cache 当成按 token 前缀索引的缓存：模型权重、适配器、位置编码条件和实际前缀输入（含图像这类非文本输入）都相同时，一个 token 的 K、V 只由它和它前面的输入决定，所以开头相同的请求可以直接复用这段缓存、跳过它的预填充；SGLang 用基数树找最长的相同前缀，显存不够时先淘汰最久没用的可淘汰叶子，正在跑的请求用着的节点不删。' },
  hicache: { text: 'HiCache 给前缀缓存做分层存储：显存放不下时把 KV cache 写到 CPU 内存和外部存储；本地基数树记下每段前缀在显存还是内存，外部存储里有没有，用时再向存储后端查，再用到时搬回显存。只有搬运和等待的代价低于重新预填充时才省时间，所以它用逐层边搬边算、提前预取和预取超时放弃来压低等待。' },
  'speculative-decoding': { text: '投机解码用便宜的猜测换大模型的串行步数：草稿模型先接连猜出 γ 个 token，大模型一次前向算出这 γ + 1 个位置的分布。p、q 是同一个前缀下、经过同样温度和截断处理后，大模型和草稿给的下一个 token 分布。从左到右逐个判断，以 min(1, p/q) 的概率收下；只保留连续收下的那一段，第一次被拒时从 max(0, p − q) 归一化后的分布重抽一个，后面的草稿全部丢掉；γ 个全收下时，再从大模型第 γ + 1 个位置的分布抽一个。这个规则保证输出分布和大模型自己按同样设置采样完全相同（浮点误差以内）。' },
  'continuous-batching': { text: '连续批处理把调度的单位从“一批请求”缩小到“一步”：每一步结束，做完的请求立刻离开，排队的请求在有空槽位、显存放得下时补进来，槽位不用陪最长的那条空等。省多少取决于提前做完以后有没有请求可补，也受长度分布、排队顺序和资源限制影响，不是长度越参差就一定省得越多。请求同时到达又一样长时，在每步耗时相同的示意调度模型里，两者排出的步数相同；请求陆续到达时，新请求也不用等当前一整批做完。' },
  'chunked-prefill': { text: '分块预填充把一个长提示词的预填充切成多块、分在多步里做：每一步先放进所有正在解码的请求，再用总 token 预算剩下的名额放预填充块，一步的总 token 数有了上限。于是每一步都继续解码，不再等整段长提示词预填充完才恢复生成；token 不多时一步主要受读权重限制，按目标负载事先测量来选预算，可以控制混合步的耗时、降低长预填充造成的 TBT 尖峰，但混合步仍可能比纯解码慢，也不是对任意负载的硬时延保证。代价是长提示词自己分多步才做完，后面的块还要重读前面块的 KV。' },
  'pd-disaggregation': { text: 'PD 分离让一组卡只做预填充、另一组只做解码，请求做完预填充后把整份 KV cache 交给解码卡：两种工作不再在同一批里互相拖慢，两边可以各选卡数和并行方式；整体吞吐由慢的那一侧决定，比例不对时反而不如合并部署，KV cache 的搬运要靠够快的链路或边算边搬来藏住。' },
  'expert-parallel': { text: '专家并行把 MoE 层的专家整个分到不同的卡上，权重不动、搬 token：每个 token 把隐藏向量发到它选中的专家所在的卡（分发），算完发回原卡按路由权重相加（汇合）。专家总数固定、均匀分配、不计冗余副本时，卡越多每卡的专家权重越少，而每个 token 要去的卡数不超过它选的专家数。代价是每层两次全对全通信，而且这一层要等最慢的那条专家计算加通信的路径做完，负载不均会让其他卡空等；最慢的不一定是收到 token 最多的卡，解码时专家计算常受读权重限制。' },
  quantization: { text: '量化是用更少的可表示值近似权重、激活或 KV cache。最常见的均匀整数量化里，每个数存一个小整数编码，再配一个共用的步长（必要时加零点）还原成实数；误差主要取决于步长，按 min-max 规则定步长时，它由共用它的那组数的范围决定（对称量化时就是其中最大的绝对值），所以粒度和位宽一样要紧。真正应该关注的是这一层的输出 WX，而不是每个权重本身。' },
  gptq: { text: 'GPTQ 按固定顺序一列一列地把权重取到格点上，每量化一列，就用校准输入的 H = 2XXᵀ 算出还没量化的列该怎样调整。不加阻尼、相应的子矩阵可逆时，这个调整正是“已量化的列固定以后，剩余列取连续值时，这一层在校准输入上的输出平方误差最小”的解；实现给 H 加了阻尼，算的是一个略改过的二次近似，只是尽量减小校准输出误差。一列定下就不再改，整体是贪心的，结果和列的顺序有关，所以既不保证每一步对原始误差精确最优，也不保证最终的离散权重全局最优。每行一组量化参数时，官方实现在任何补偿之前就按原始权重定好这一套格点（连校准里恒为 0 的输入通道置零都在这之后），所以和直接取整（RTN）用的是同一套；分组时，实现用补偿过的权重定下一组的格点。', source: 'GPTQ：Frantar 等 2022，arXiv 2210.17323，第 3–4 节、算法 1' },
  awq: { text: 'AWQ 用校准激活的平均幅度当作输入通道重要性的代理指标，给每个输入通道的权重乘上缩放 s 再量化，同时把对应的激活除以同一个 s，不量化时数学上计算不变。没有截断时，通道 j 的有效格点间距和误差上界变为原来的 Δ′/(s_j Δ)（Δ、Δ′ 是缩放前后所在组的步长）：组内步长不变时这个比正好是 1/s_j，放大的通道（s_j > 1）变细、缩小的通道（s_j < 1）变粗；步长也变了时，要看完整的比值，不能只看 s_j 大于还是小于 1。这些都是上界，不保证每个权重的实际误差变小，效果看校准数据上的输出误差。放大太多会抬高整组步长、伤到其他通道，所以 s 取激活幅度的 α 次方，α 按这一层的输出误差在校准数据上搜索。', source: 'AWQ：Lin 等 2023，arXiv 2306.00978，第 3.2 节式 (2)–(5)、表 2' },
  smoothquant: { text: 'SmoothQuant 用一次数学上等价的通道重缩放，在激活和权重之间交换量化难度：给每个输入通道一个缩放 s_j = max|X_j|^α / max|W_j|^(1−α)，激活除以 s、权重乘以 s，不量化时计算不变；激活里固定在少数通道上的离群幅度有一部分搬到了权重上。通道幅度不为零、s_j > 0 时，α = 0.5 让校准统计里每个通道的激活最大值和权重最大值相等。之后两边各用相应粒度的 INT8 量化：激活按张量或按 token，权重按张量或按输出通道；量化后的精度仍要实测。', source: 'SmoothQuant：Xiao 等 2022，arXiv 2211.10438，第 3–4 节、式 (3)(4)、表 2、表 7' },
  qat: { text: '量化感知训练在训练的前向里就把权重（以及激活、KV cache）取到格点上，反向时用直通估计把取整的导数当成 1，把梯度传给一直保留的浮点主权重，让参数在量化误差下继续学；这是有偏的梯度估计，不是取整真的可导。', source: 'Jacob 等 2017，arXiv 1712.05877，第 3 节；STE：Bengio 等 2013，arXiv 1308.3432，第 4 节' },
};

// One interpretation from research, not the single settled conclusion; the page labels it “一种解释” (one interpretation)
export const views: Record<string, Essence> = {
  embedding: { text: '一种解释（分布假设）：用法和上下文相近的 token，训练后往往有相近的表示。本页在训练好的 Qwen3-0.6B-Base 上看到：“猫”和“狗”的余弦是 0.44，“猫”最近的是繁体“貓”和英文 cat。这是训练结束后的相似度，没有测梯度或训练轨迹，不能据此确认这些向量是怎么形成的。', source: '分布假设：Harris 1954；最终权重的相似度见 scripts/embedding/emb_sim.py' },
  attention: { text: '一种解释：注意力负责在词与词之间搬运信息，FFN 负责在每个词内部用存在参数里的知识加工它。回忆一条事实时，常见的过程是：前面层的 FFN 先往主语上补充相关属性，后面层的注意力再把需要的那一条取到要预测的位置。', source: 'Elhage 等，2021，“A Mathematical Framework for Transformer Circuits”（前半句）；Geva 等，2023，“Dissecting Recall of Factual Associations”（arXiv 2304.14767）' },
  'attention-sink': { text: '一种解释：开头的 token 对后面每个词都可见，所以最容易被学成放多余权重的去处。', source: 'Xiao 等，2023，StreamingLLM（arXiv 2309.17453）§3.1' },
  kda: { text: '一种解释：各维衰减快慢不同，作用类似 RoPE 的多种频率，所以 KDA 层能替不加位置编码的 MLA 层提供词序。它给的是远近和新旧，不是精确的相对相位。', source: 'Kimi Team 2025，Kimi Linear 技术报告（arXiv 2510.26692）§6.1' },
  swiglu: { text: '一种解释：FFN 像一组键值记忆。每个中间单元是一对键和值：键是第一层权重的一行（按 PyTorch 的存法），对输入里的某种模式起反应；值是第二层权重对应的一列，按反应强度加进输出，常常是推高某些下一个词。在事实回忆的实验里，改中间几层 FFN 的权重就能改掉一条事实，但知识在模型里具体怎么分布还没有定论。', source: 'Geva 等，2021（arXiv 2012.14913，研究对象是 ReLU FFN）；Meng 等，2022，ROME（arXiv 2202.05262）；Hase 等，2023（arXiv 2301.04213）' },
  moe: { text: '一种解释：如果把 FFN 看成键值记忆，MoE 就是把一个大记忆库分成很多个小库，每个 token 只翻几个。这只是类比。实证上，Mixtral 8×7B 的路由分析没有看到明显按主题分配专家，观察到一些和句法相关的规律，相邻 token 常选同一个专家。', source: 'Geva 等 2021，arXiv 2012.14913（类比）；Jiang 等 2024，Mixtral of Experts，arXiv 2401.04088 §5（实证）' },
  'moe-routing': { text: '一种解释：不加约束训练时，门控网络常收敛到总给同几个专家大权重的状态；这种不均会自我强化，被选得多的专家训练得更快、更擅长这些 token，于是更常被选中，其余专家收不到训练信号（DeepSeek-V3 报告称之为路由坍缩）。这是训练中观察到的现象和作者的解释，不是 top-k 在数学上必然推出的过程。', source: 'Shazeer 等 2017，arXiv 1701.06538 §4；DeepSeek-V3 技术报告（arXiv 2412.19437）§2.1.2' },
  'ngram-embedding': { text: '一种解释：固定搭配直接查表取出来，省掉了前几层靠矩阵乘法把这些搭配重新拼出来的工作。', source: 'Cheng 等 2026，Engram，arXiv 2601.07372 §6.1' },
  mtp: { text: '一种解释：多出来的损失让主模型的表示更多地考虑后面几步，相当于逼它提前为后面的词做准备。', source: 'DeepSeek-V3 技术报告（arXiv 2412.19437）§2.2；Gloeckle 等 2024（arXiv 2404.19737）§5' },
};
