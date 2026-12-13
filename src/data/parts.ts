// Components: the individual mechanisms in model architecture and inference systems. One page per component, except
// components that a merged article explains side by side (articles.ts): they keep their entry here and get a section there.
// slot sets its position on the anatomy diagram; each relation carries a one-line why, shown as-is under “接着看” (read next).
// For how components are grouped in the catalog and which column each sits in, see catalog.ts.

export type Slot =
  | 'tokenize' | 'embed' | 'position' | 'attention' | 'ffn' | 'norm' | 'output'   // model diagram
  | 'schedule' | 'prefix-cache' | 'kv-store' | 'kernel' | 'decode-loop'           // inference-system diagram
  | 'precision'                                                                    // not on the diagram; rendered as a toggle
  | 'post';                                                                         // post-training; not on the architecture diagram

export type Relation = {
  to: string;
  type: 'alternative' | 'needs' | 'pairs_with' | 'evolves_from';
  why: string;
  recommended?: true;     // shown first: technical links that follow on from this page's question
  reverseWhy?: string;    // explanation suited to reading this relation from the other end
};

export interface Part {
  id: string;
  name: string;
  full?: string;          // full name
  map: 'model' | 'serving' | 'both' | 'post';
  slot: Slot;
  question: string;       // the question this page answers
  relations: Relation[];
}

export const parts: Part[] = [
  { id: 'tokenizer', name: '分词', full: 'Tokenization', map: 'model', slot: 'tokenize',
    question: 'Qwen3 为什么把“我喜欢吃苹果。Tokenization is unbelievably useful.”切成 11 个 token？', relations: [
      { to: 'embedding', type: 'pairs_with', why: '切出来的每个 token ID，下一步要查表变成向量' }] },
  { id: 'embedding', name: 'Embedding', full: 'Token Embedding', map: 'model', slot: 'embed',
    question: '这张表里的数一开始是随机的，“猫”和“狗”为什么最后会挨在一起？', relations: [
      { to: 'lm-head', type: 'pairs_with', why: '输入查表和输出打分都是一张“词表 × 维度”的矩阵，可以共用同一张' }] },
  { id: 'rope', name: 'RoPE', full: 'Rotary Position Embedding', map: 'model', slot: 'position',
    question: '为什么用旋转来表示位置？', relations: [
      { to: 'yarn', type: 'pairs_with', recommended: true, why: '想用比训练时更长的上下文，就要调整 RoPE 的旋转频率' },
      { to: 'mla', type: 'pairs_with', why: 'RoPE 和 MLA 的矩阵吸收冲突，MLA 只好单独留出一段维度给位置' }] },
  { id: 'yarn', name: 'YaRN', full: 'Yet another RoPE extensioN method', map: 'model', slot: 'position',
    question: 'DeepSeek-V3 预训练 14.8T token 时序列最长 4K，之后只多训了不到 1% 的 token 就能读 128K。改了什么？', relations: [
      { to: 'rope', type: 'needs', why: '外推改的是 RoPE 每对维度的转速，先看懂 RoPE 再看它' }] },
  { id: 'nope', name: 'NoPE', full: 'No Positional Encoding', map: 'model', slot: 'position',
    question: '有些层完全不加位置编码，为什么还能工作？', relations: [
      { to: 'rope', type: 'alternative', why: '和每层都加 RoPE 的做法对比' }] },
  { id: 'mrope', name: 'M-RoPE', full: 'Multimodal RoPE', map: 'model', slot: 'position',
    question: '一张图里的图像块有行、有列，视频还多一个时间轴。只有一个位置索引的 RoPE 怎么表示它们？', relations: [
      { to: 'rope', type: 'evolves_from', recommended: true, why: '把 RoPE 的旋转维度分成几段，分别跟着时间、高、宽转', reverseWhy: '图像和视频里要同时保存时间、行、列的位置。M-RoPE 把旋转分到三个轴上。' }] },
  { id: 'attention', name: 'Attention', map: 'model', slot: 'attention',
    question: 'q、k、v 都从同一个词向量算出来，为什么要分成三个，不直接拿词向量算相似度？', relations: [
      { to: 'attention-scaling', type: 'pairs_with', recommended: true, why: '算分数时为什么要除以 √d' },
      { to: 'mha', type: 'pairs_with', why: '一个头里每个词只有一套权重，多个头可以各分一套' },
      { to: 'gqa', type: 'pairs_with', recommended: true, why: '仍按 query 打分和加权取值，但一组 query 头共用同一组 K、V，少存一些。', reverseWhy: '先看一个 query 怎样用 K 打分，再对 V 加权。共享发生在提供给各个头的 K、V 上。' },
      { to: 'mla', type: 'pairs_with', recommended: true, why: '保留按权重取值的注意力计算，把每个 token 需要缓存的表示压小。', reverseWhy: '先弄清注意力权重从哪里来、输出由什么决定，再看 MLA 如何分解其中的矩阵。' }] },
  { id: 'attention-scaling', name: '缩放点积', full: 'Scaled Dot-Product Attention', map: 'model', slot: 'attention',
    question: 'Attention 算分数时要除以 √d。去掉它会怎样？为什么偏偏是 √d，而不是 d？', relations: [
      { to: 'attention', type: 'needs', why: '先知道分数和 softmax 在哪一步' },
      { to: 'kv-cache', type: 'pairs_with', why: '缓存里存的 k 就是这一步拿来和 q 打分的那个；K、V 怎么存都不影响这一步的缩放' }] },
  { id: 'attention-sink', name: '门控与 Attention Sink', full: 'Attention Sink / Gating', map: 'model', slot: 'attention',
    question: 'Llama-2-13B 读一本 6.5 万 token 的书，只留最近 1024 个 token，困惑度是 5158；把其中 4 个位置换成全书开头的 4 个 token，困惑度回到 5.4。这 4 个 token 里有什么？', relations: [
      { to: 'attention-scaling', type: 'pairs_with', why: 'softmax 的权重必须加起来等于 1，没东西可看时，多出来的权重总得放在某处' },
      { to: 'swa', type: 'pairs_with', why: 'gpt-oss、DeepSeek-V4 都给滑动窗口配了 sink，窗口滑走了也有地方放多余的权重' }] },
  { id: 'mha', name: 'MHA', full: 'Multi-Head Attention', map: 'model', slot: 'attention',
    question: '为什么要分成多个注意力头，而不是用一个大的头？', relations: [
      { to: 'attention', type: 'needs', why: '先看懂一个头是怎么算的' },
      { to: 'mqa', type: 'alternative', why: '每个头各存一组 K、V，缓存随 h·d_h 增长，MQA 让所有头共用一组' }] },
  { id: 'mqa', name: 'MQA', full: 'Multi-Query Attention', map: 'model', slot: 'attention',
    question: 'GQA 论文里，T5-XXL 从 MHA 改成所有头共用一组 K、V 并补训 5%，推理快了约 6 倍，平均分只掉 0.6。为什么后来多数模型选了 GQA？', relations: [
      { to: 'mha', type: 'evolves_from', why: '从每个头各有一组 K、V，减到所有头只有一组' },
      { to: 'gqa', type: 'alternative', why: '一组太少、每头一组太多，GQA 取中间' },
      { to: 'kv-cache', type: 'pairs_with', why: '省下来的是推理时 KV cache 的显存' }] },
  { id: 'gqa', name: 'GQA', full: 'Grouped-Query Attention', map: 'model', slot: 'attention',
    question: 'gpt-oss-120b 的 64 个 query 头只配 8 组 K、V，KV cache 只有每头一组的 1/8。共用会丢掉什么？', relations: [
      { to: 'mqa', type: 'evolves_from', why: 'GQA 的一个极端：所有头共用一组 K、V；为什么多数模型没选它，见 GQA 一节' },
      { to: 'mla', type: 'alternative', why: '同样为了省 KV cache，GQA 让头共用 KV，MLA 把 KV 压成一个小向量' },
      { to: 'kv-cache', type: 'pairs_with', why: '省下来的是推理时 KV cache 的显存' }] },
  { id: 'mla', name: 'MLA', full: 'Multi-head Latent Attention', map: 'model', slot: 'attention',
    question: 'DeepSeek-V3 每层只给每个 token 存 576 个数，128 个头的 K、V 从哪里来？', relations: [
      { to: 'gqa', type: 'alternative', why: '另一条省 KV cache 的路：让多个头共用 KV，不做压缩' },
      { to: 'rope', type: 'needs', why: 'MLA 要单独处理 RoPE，先知道 RoPE 是怎么转的' },
      { to: 'kv-cache', type: 'pairs_with', why: 'MLA 省的就是这块显存' }] },
  { id: 'swa', name: 'SWA', full: 'Sliding Window Attention', map: 'model', slot: 'attention',
    question: '每层只看最近一小段，远处的信息怎么传过来？', relations: [
      { to: 'csa', type: 'pairs_with', why: 'DeepSeek-V4 每层都用滑动窗口看近处，用 CSA 或 HCA 看远处' }] },
  { id: 'dsa', name: 'DSA', full: 'DeepSeek Sparse Attention', map: 'model', slot: 'attention',
    question: 'DSA 每次只和 2048 个前文算注意力，可要挑出这 2048 个，得先给前文每个词打一遍分。省在哪？', relations: [
      { to: 'mla', type: 'evolves_from', why: 'DeepSeek-V3.2 在 V3 的 MLA 上加了索引器' },
      { to: 'csa', type: 'pairs_with', why: 'V4 的 CSA 先压缩再挑，DSA 是不压缩直接挑' }] },
  { id: 'csa', name: 'CSA', full: 'Compressed Sparse Attention', map: 'model', slot: 'attention',
    question: '以 DeepSeek-V4-Pro 为例，1M 上下文压完还剩约 26 万条，CSA 每个词只挑其中 1024 条（0.4%）。V3.2 的 DSA 已经只挑 2048 个 token，为什么还要先压缩？', relations: [
      { to: 'dsa', type: 'evolves_from', why: '在 DSA 的“挑选”之前加了一步“压缩”' },
      { to: 'swa', type: 'pairs_with', why: '近处和还没攒满一组的那几个 token 交给同一层的滑动窗口，远处交给 CSA' }] },
  { id: 'hca', name: 'HCA', full: 'Heavily Compressed Attention', map: 'model', slot: 'attention',
    question: 'DeepSeek-V4-Pro 的 HCA 层每 128 个 token 压成 1 条，1M 上下文只剩 8,192 条，全部都看、不挑。压得这么狠还有什么用？为什么要和 CSA 层交替排？', relations: [
      { to: 'csa', type: 'pairs_with', why: 'V4-Pro 前两层用 HCA，之后 CSA、HCA 交替（30 层 CSA、31 层 HCA）；V4-Flash 前两层只有滑动窗口，之后再交替' }] },
  { id: 'gated-deltanet', name: 'Gated DeltaNet', full: '门控 Delta 规则线性注意力', map: 'model', slot: 'attention',
    question: '128 维里最多有 128 个两两正交的 key。新 key 和旧 key 不正交时，写进去会怎样影响旧内容？', relations: [
      { to: 'attention', type: 'alternative', why: '标准注意力的 KV cache 随长度增长，GDN 的状态大小固定' },
      { to: 'kda', type: 'pairs_with', why: 'Kimi 的 KDA 是同一类思路的变体' }] },
  { id: 'kda', name: 'KDA', full: 'Kimi Delta Attention', map: 'model', slot: 'attention',
    question: 'Kimi K3.1 和 GLM-5.3-Flash 的 MLA 层都不加显式位置编码。KDA 每一维各自决定忘多快，这怎样给模型提供远近和先后的信息？', relations: [
      { to: 'gated-deltanet', type: 'evolves_from', why: '在 Gated DeltaNet 的基础上把门控做得更细' }] },
  { id: 'mamba', name: 'Mamba-2', full: 'Selective State Space Model', map: 'model', slot: 'attention',
    question: 'Nemotron 3 Ultra 的 60 个处理前文的块里，48 个是 Mamba-2，不存 K、V。它靠什么记住前文？', relations: [
      { to: 'gated-deltanet', type: 'alternative', why: '同样只存固定大小的状态，更新规则不同' }] },
  { id: 'swiglu', name: 'SwiGLU', full: 'Swish-Gated Linear Unit', map: 'model', slot: 'ffn',
    question: 'SwiGLU 多一个矩阵，论文为了参数量不变把中间层缩到 2/3。参数一样多，它为什么更好？', relations: [
      { to: 'moe', type: 'pairs_with', why: 'MoE 管用哪几个 FFN，SwiGLU 管每个 FFN 内部怎么算，两者独立' }] },
  { id: 'moe', name: 'MoE', full: 'Mixture of Experts', map: 'model', slot: 'ffn',
    question: 'DeepSeek-V3 有 671B 参数，每个 token 只用 37B。没用到的那 634B 有什么用，为什么不干脆做一个 37B 的稠密模型？', relations: [
      { to: 'swiglu', type: 'pairs_with', why: '每个专家通常是一套 FFN，DeepSeek-V3 等模型里用 SwiGLU，也可以是别的激活结构' },
      { to: 'moe-routing', type: 'pairs_with', recommended: true, why: '路由器怎么挑专家、怎么不让 token 全挤到少数几个专家上' },
      { to: 'expert-parallel', type: 'pairs_with', recommended: true, why: '专家分在不同的卡上，token 要跨卡发送' }] },
  { id: 'moe-routing', name: 'MoE 路由', full: 'Router & Load Balancing', map: 'model', slot: 'ffn',
    question: '路由器给每个 token 挑得分最高的几个专家。训练时如果不加约束，负载常会集中到少数几个专家上。DeepSeek-V3 为什么主要靠给每个专家调一个偏置，而不是加大辅助损失？', relations: [
      { to: 'moe', type: 'needs', why: '先知道专家和稀疏激活是什么' },
      { to: 'expert-parallel', type: 'pairs_with', why: '专家忙闲不均，在多卡上就成了有的卡排队、有的卡空着' }] },
  { id: 'ngram-embedding', name: 'N-gram 查表', full: 'Engram / N-gram Embedding', map: 'model', slot: 'ffn',
    question: 'DeepSeek-V4.1-Flash 把 1966 亿参数放进查找表，每个 token 只读 48 行。为什么不把这些参数做成专家？', relations: [
      { to: 'moe', type: 'pairs_with', why: '两者都把参数做大、每个 token 只用一小部分；Engram 论文发现把 20%～25% 的稀疏参数从专家挪到查表最好' },
      { to: 'embedding', type: 'pairs_with', why: '同样是查表，但查的是几个 token 连在一起的组合，而且放在第一层之后（第二层的输入处），先有一点上下文' }] },
  { id: 'residual', name: '残差连接', full: 'Residual Connection', map: 'model', slot: 'norm',
    question: 'ResNet 论文里，不加残差的 56 层网络连训练误差都比 20 层高。层数多了，为什么反而训不好？', relations: [
      { to: 'rmsnorm', type: 'pairs_with', why: 'Pre-Norm：每个子层先归一化输入，再把结果加回残差流' }] },
  { id: 'rmsnorm', name: 'RMSNorm', full: 'Root Mean Square Layer Normalization', map: 'model', slot: 'norm',
    question: 'LayerNorm 要减均值、再除以标准差；RMSNorm 去掉了减均值这一步。为什么去掉了效果也差不多？', relations: [
      { to: 'residual', type: 'needs', why: '归一化放在残差分支上，主干本身不归一化' },
      { to: 'qk-norm', type: 'pairs_with', why: '同样的归一化，用在 q、k 上' }] },
  { id: 'hyper-connections', name: '残差流加宽', full: 'Hyper-Connections / mHC', map: 'model', slot: 'norm',
    question: 'DeepSeek 在 27B 模型上让 4 条残差流不加约束地混合，信号穿过几十层后放大了约 3000 倍；mHC 只要求混合矩阵里的数都不小于 0、每行每列加起来等于 1，为什么就够了？', relations: [
      { to: 'residual', type: 'evolves_from', why: '普通残差是 1 条残差流，这里拓宽成 n 条，每层仍然只读写 1 条的宽度' }] },
  { id: 'qk-norm', name: 'QK-Norm', full: 'Query-Key Normalization', map: 'model', slot: 'norm',
    question: '已经除以 √d 了，Qwen3 为什么还要给 q、k 各做一次 RMSNorm？', relations: [
      { to: 'attention-scaling', type: 'pairs_with', why: '同样是在控制注意力分数的大小' },
      { to: 'mla', type: 'alternative', why: 'MLA 推理时不展开每个头的 K，没法做 QK-Norm；Kimi K2 改用 QK-Clip，直接缩小 q、k 的投影权重' }] },
  { id: 'lm-head', name: '输出层', full: 'LM Head / Output Projection', map: 'model', slot: 'output',
    question: '最后一层的向量只有几千维，词表有十几万个 token。它怎么给每个 token 打一个分？为什么很多小模型让它和 Embedding 共用一张表？', relations: [
      { to: 'sampling', type: 'pairs_with', why: '打完分以后，从这些分数里挑下一个 token' }] },
  { id: 'sampling', name: '采样', full: 'Temperature / Top-k / Top-p / Min-p', map: 'model', slot: 'output',
    question: 'Qwen3 的模型卡提醒：思考模式下用贪心解码，可能陷入无尽重复。每次都选概率最高的 token，为什么不一定得到更好的回答？', relations: [] },
  { id: 'mtp', name: 'MTP', full: 'Multi-Token Prediction', map: 'model', slot: 'output',
    question: 'DeepSeek-V3 推理时可以把 MTP 模块整个去掉，主模型照常工作。那训练时多预测一个 token 有什么用？', relations: [
      { to: 'speculative-decoding', type: 'pairs_with', why: 'MTP 头在推理时可以拿来起草 token' }] },
  { id: 'vit', name: 'ViT', full: 'Vision Transformer', map: 'model', slot: 'embed',
    question: '图片怎么变成一串 token，和文字一起送进模型？', relations: [
      { to: 'mrope', type: 'pairs_with', why: '图像 token 进了语言模型，用时间、行、列三个位置索引' },
      { to: 'embedding', type: 'pairs_with', why: '文字查表等于 one-hot 乘矩阵，图像块是像素向量乘矩阵，都是一次线性投影' }] },
  { id: 'kv-cache', name: 'KV cache', map: 'serving', slot: 'kv-store',
    question: '生成每个新词都要用到前文的 K、V，那 Q 为什么不用存？', relations: [
      { to: 'mla', type: 'pairs_with', why: '不存每个头的 K、V，只存一个小的压缩向量：DeepSeek-V3 每层每词从 MHA 的 32,768 个数降到 576 个，生成时直接拿压缩向量算' },
      { to: 'gqa', type: 'pairs_with', why: '几个 query 头共用一组 K、V，缓存按组数缩小' },
      { to: 'swa', type: 'pairs_with', why: '只看最近一段，缓存存满窗口就不再变大' },
      { to: 'gated-deltanet', type: 'alternative', why: '不存 K、V，把前文累加进一个固定大小的状态' },
      { to: 'radix-attention', type: 'pairs_with', recommended: true, why: '开头相同的请求共用同一段缓存' },
      { to: 'paged-attention', type: 'pairs_with', recommended: true, why: 'KV cache 在显存里怎么分配' },
      { to: 'hicache', type: 'pairs_with', recommended: true, why: '前缀缓存比显存大时，可以分层放到内存和外部存储。命中后还要算搬回来的代价。' },
      { to: 'quantization', type: 'pairs_with', why: 'K、V 用 FP8 或 FP4 存，比 16 位少一半或四分之三，另要存缩放等元数据' }] },
  { id: 'flash-attention', name: 'FlashAttention', map: 'serving', slot: 'kernel',
    question: '论文图 2 的注意力测试（A100，前向 + 反向）里，FlashAttention 反向要重算一遍，多算 13%，用时却从 41.7 ms 降到 7.3 ms。时间省在哪？', relations: [
      { to: 'attention', type: 'needs', recommended: true, why: '要知道 softmax 为什么需要整行数据', reverseWhy: '注意力的数学不变。把分数分块，并用在线 softmax，能少搬显存里的中间结果。' }] },
  { id: 'paged-attention', name: 'PagedAttention', map: 'serving', slot: 'kv-store',
    question: 'vLLM 论文测得，以前的推理系统只有 20%–38% 的 KV cache 显存真正存了 token。其余的浪费在哪？', relations: [
      { to: 'kv-cache', type: 'needs', why: '分配的对象就是 KV cache' }] },
  { id: 'radix-attention', name: 'RadixAttention', full: '前缀缓存（基数树）', map: 'serving', slot: 'prefix-cache',
    question: '很多 API 对重复的前缀收更低的价，服务端到底跳过了哪一步？', relations: [
      { to: 'paged-attention', type: 'pairs_with', why: '缓存按 token 分页，前缀之间共用同一个显存池，不要求连续' },
      { to: 'hicache', type: 'pairs_with', why: '显存放不下的前缀，挪到内存和外部存储' }] },
  { id: 'hicache', name: 'HiCache', full: '分层 KV cache', map: 'serving', slot: 'kv-store',
    question: 'KV cache 放不进显存时，挪到内存和磁盘还来得及吗？', relations: [
      { to: 'radix-attention', type: 'needs', why: '分层缓存管理的就是基数树上的节点' }] },
  { id: 'speculative-decoding', name: '投机解码', full: 'Speculative Decoding', map: 'serving', slot: 'decode-loop',
    question: '开了投机解码，温度还算数吗？小模型猜错的词会不会混进输出？', relations: [
      { to: 'mtp', type: 'pairs_with', why: '用模型自带的 MTP 头当草稿模型' },
      { to: 'sampling', type: 'needs', why: '温度、top-p 先作用在两个分布上，再套接受规则' }] },
  { id: 'continuous-batching', name: '连续批处理', full: 'Continuous Batching', map: 'serving', slot: 'schedule',
    question: '一批请求里，有的只回 10 个字，有的要回 2000 个，先答完的位置要陪着空等吗？', relations: [
      { to: 'paged-attention', type: 'pairs_with', why: '每一步都可能替换请求，显存要能按需分配' }] },
  { id: 'chunked-prefill', name: '分块预填充', full: 'Chunked Prefill', map: 'serving', slot: 'schedule',
    question: '一个 10 万 token 的长输入进来，同一批里正在一个字一个字输出的其他请求会卡住。把长输入切成小块，改变了什么？', relations: [
      { to: 'continuous-batching', type: 'needs', why: '每一步都可以替换请求，才能把预填充切开放进去' },
      { to: 'pd-disaggregation', type: 'alternative', recommended: true, why: '另一条路：预填充和生成干脆放到不同的卡上', reverseWhy: '如果两阶段继续共用同一批卡，可以把长提示切块，穿插到解码之间。' }] },
  { id: 'pd-disaggregation', name: 'PD 分离', full: 'Prefill–Decode Disaggregation', map: 'serving', slot: 'schedule',
    question: '把“读输入”和“逐词生成”放到两批不同的 GPU 上，为什么可能更快？中间要把 KV cache 搬过去，代价是什么？', relations: [
      { to: 'kv-cache', type: 'needs', recommended: true, why: '两边之间传的就是 KV cache', reverseWhy: '把读提示词和逐词生成拆到两批卡上，预填充算出的 KV cache 必须交给解码侧。' },
      { to: 'expert-parallel', type: 'pairs_with', why: 'DeepSeek-V3 预填充和解码两边的专家并行分法不同' }] },
  { id: 'expert-parallel', name: '专家并行', full: 'Expert Parallelism', map: 'serving', slot: 'schedule',
    question: 'DeepSeek-V3 解码时把专家摊到 320 张卡上，每张卡一个；共享专家也当路由专家，每个 token 要去 9 张卡。token 如何发过去，结果又如何收回来？', relations: [
      { to: 'moe', type: 'needs', why: '先知道路由器怎么给 token 选专家' }] },
  { id: 'quantization', name: '量化基础', full: 'Quantization', map: 'both', slot: 'precision',
    question: '权重从 16 位压到 4 位，每一组数只能落在十几个格点上。格点怎么定、数怎么取，这一层的输出才能尽量不变？', relations: [
      { to: 'gptq', type: 'pairs_with', why: '同样 4 位，不同的取整办法，效果差很多' },
      { to: 'qat', type: 'alternative', why: '不在训练后量化，而是让模型在训练时就适应量化' }] },
  { id: 'gptq', name: 'GPTQ', full: 'GPT Quantization', map: 'both', slot: 'precision',
    question: 'OPT-175B 量化到 3 位：每个权重各自取最近的格点，困惑度从 8.34 涨到约 7300；GPTQ 用同样的格点只涨到 8.68。它没换格点，靠的是什么？', relations: [
      { to: 'quantization', type: 'needs', why: '先知道格点、刻度和四舍五入的误差从哪来' },
      { to: 'awq', type: 'alternative', why: '另一种训练后量化：不补偿误差，而是先放大重要通道' }] },
  { id: 'awq', name: 'AWQ', full: 'Activation-aware Weight Quantization', map: 'both', slot: 'precision',
    question: '只保住 1% 的权重通道不量化，3 位 OPT-6.7B 的困惑度就从 23.54 回到 11.39。可混合精度不好算，AWQ 怎么在全部都量化的前提下保住它们？', relations: [
      { to: 'quantization', type: 'needs', why: '先知道每组权重共用一个刻度' },
      { to: 'smoothquant', type: 'pairs_with', why: '同样用逐通道缩放，但目的不同：一个保护权重，一个让激活好量化' }] },
  { id: 'smoothquant', name: 'SmoothQuant', full: 'Smooth Quantization', map: 'both', slot: 'precision',
    question: '权重好量化，激活不好量化：大模型的激活里有几个通道比其他大几十倍。把激活也压到 8 位，SmoothQuant 把难度挪到了哪？', relations: [
      { to: 'quantization', type: 'needs', why: '先知道离群值为什么让整组的刻度变粗' }] },
  { id: 'qat', name: 'QAT', full: 'Quantization-Aware Training', map: 'both', slot: 'precision',
    question: '四舍五入的导数几乎处处是 0，梯度传不过去。训练时就带着量化，模型怎么学？', relations: [
      { to: 'quantization', type: 'needs', why: '训练时前向用的就是量化以后的值' }] },
  { id: 'sft', name: '监督微调', full: 'Supervised Fine-Tuning', map: 'post', slot: 'post',
    question: '预训练模型只会接下一个词。给它几万条“问题—回答”，它怎么学会听指令，又为什么可能把训练集背下来？', relations: [
      { to: 'tokenizer', type: 'needs', why: '指令数据先要切成分词器认识的 token，损失只算回答那一段' }] },
  { id: 'dpo', name: 'DPO', full: 'Direct Preference Optimization', map: 'post', slot: 'post',
    question: 'RLHF 要先训一个奖励模型，再用强化学习调策略。DPO 说不用奖励模型也能做，凭的是什么？', relations: [
      { to: 'sft', type: 'needs', recommended: true, why: 'DPO 的参照点就是微调之后的模型' }] },
  { id: 'grpo', name: 'GRPO', full: 'Group Relative Policy Optimization', map: 'post', slot: 'post',
    question: 'PPO 要一个和策略一样大的价值模型来估基线。GRPO 让同一道题的几个回答互相比，省掉了什么、又付出了什么？', relations: [
      { to: 'dpo', type: 'alternative', why: '都在用偏好改策略：DPO 直接从偏好对学，GRPO 用可验证的奖励做强化学习' }] },
  { id: 'distillation', name: '蒸馏', full: 'Knowledge Distillation', map: 'post', slot: 'post',
    question: '学生模型只见过正确答案，没见过老师怎么分配概率。把老师的整个分布当监督，为什么比只学答案更有效？', relations: [
      { to: 'sft', type: 'pairs_with', why: '蒸馏的损失和微调一样算交叉熵，只是标签换成了老师的分布' }] },
];

export const partById = Object.fromEntries(parts.map((p) => [p.id, p]));
