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
  type: 'alternative' | 'needs' | 'pairs_with' | 'evolves_from' | 'part_of' | 'optimizes';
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
    question: '同一个 token 在一句话里出现两次，反向传播时，嵌入矩阵的同一行会收到几次梯度？', relations: [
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
    question: '相同的输入为什么投影成 Q、K、V 三组向量？屏蔽未来位置后，一行注意力究竟取回什么？', relations: [
      { to: 'attention-scaling', type: 'pairs_with', recommended: true, why: '算分数时为什么要除以 √d' },
      { to: 'mha', type: 'pairs_with', why: '一个头里每个词只有一套权重，多个头可以各分一套' },
      { to: 'gqa', type: 'pairs_with', recommended: true, why: '仍按 query 打分和加权取值，但一组 query 头共用同一组 K、V，少存一些。', reverseWhy: '先看一个 query 怎样用 K 打分，再对 V 加权。共享发生在提供给各个头的 K、V 上。' },
      { to: 'mla', type: 'pairs_with', recommended: true, why: '保留按权重取值的注意力计算，把每个 token 需要缓存的表示压小。', reverseWhy: '先弄清注意力权重从哪里来、输出由什么决定，再看 MLA 如何分解其中的矩阵。' }] },
  { id: 'attention-scaling', name: '缩放点积', full: 'Scaled Dot-Product Attention', map: 'model', slot: 'attention',
    question: '为什么按头维度的平方根缩放点积？减去最大值也能让数字变小，两者能否互相替代？', relations: [
      { to: 'attention', type: 'needs', why: '先知道分数和 softmax 在哪一步' },
      { to: 'kv-cache', type: 'pairs_with', why: '缓存里存的 k 就是这一步拿来和 q 打分的那个；K、V 怎么存都不影响这一步的缩放' }] },
  { id: 'attention-sink', name: '门控与 Attention Sink', full: 'Attention Sink / Gating', map: 'model', slot: 'attention',
    question: '保留开头几个 token、增加一个虚拟分数、给输出加门控，三种做法改变的是同一个量吗？', relations: [
      { to: 'attention-scaling', type: 'pairs_with', why: 'softmax 的权重必须加起来等于 1，没东西可看时，多出来的权重总得放在某处' },
      { to: 'swa', type: 'pairs_with', why: 'gpt-oss、DeepSeek-V4 都给滑动窗口配了 sink，窗口滑走了也有地方放多余的权重' }] },
  { id: 'mha', name: 'MHA', full: 'Multi-Head Attention', map: 'model', slot: 'attention',
    question: '为什么一个宽头不能直接替代多个窄头？固定总宽度后，哪些计算成本仍会随头数变化？', relations: [
      { to: 'attention', type: 'needs', why: '先看懂一个头是怎么算的' },
      { to: 'mqa', type: 'alternative', why: '每个头各存一组 K、V，缓存随 h·d_h 增长，MQA 让所有头共用一组' }] },
  { id: 'mqa', name: 'MQA', full: 'Multi-Query Attention', map: 'model', slot: 'attention',
    question: 'GQA 论文里，T5-XXL 从 MHA 改成所有头共用一组 K、V 并补训 5%，推理快了约 6 倍，平均分只掉 0.6。为什么后来多数模型选了 GQA？', relations: [
      { to: 'mha', type: 'evolves_from', why: '从每个头各有一组 K、V，减到所有头只有一组' },
      { to: 'gqa', type: 'alternative', why: '一组太少、每头一组太多，GQA 取中间' },
      { to: 'kv-cache', type: 'pairs_with', why: '省下来的是推理时 KV cache 的显存' }] },
  { id: 'gqa', name: 'GQA', full: 'Grouped-Query Attention', map: 'model', slot: 'attention',
    question: 'gpt-oss-120b 的 64 个 query 头只配 8 组 K、V，KV cache 只有每头一组的 1/8。共用会丢掉什么？', relations: [
      { to: 'mqa', type: 'evolves_from', why: 'MQA 只保留一组 K、V。GQA 允许把查询头分成多组，在缓存容量和独立表示之间取舍。' },
      { to: 'mla', type: 'alternative', why: '同样为了省 KV cache，GQA 让头共用 KV，MLA 把 KV 压成一个小向量' },
      { to: 'kv-cache', type: 'pairs_with', why: '省下来的是推理时 KV cache 的显存' }] },
  { id: 'mla', name: 'MLA', full: 'Multi-head Latent Attention', map: 'model', slot: 'attention',
    question: 'DeepSeek-V3 每层只给每个 token 存 576 个数，128 个头的 K、V 从哪里来？', relations: [
      { to: 'gqa', type: 'alternative', why: '另一条省 KV cache 的路：让多个头共用 KV，不做压缩' },
      { to: 'rope', type: 'needs', why: 'MLA 要单独处理 RoPE，先知道 RoPE 是怎么转的' },
      { to: 'kv-cache', type: 'pairs_with', why: 'MLA 省的就是这块显存' }] },
  { id: 'swa', name: 'SWA', full: 'Sliding Window Attention', map: 'model', slot: 'attention',
    question: '每层只能读最近几个 token，叠加多层后，最远能读到哪个位置的信息？', relations: [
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
    question: '门控分支怎样逐通道改变输出？多一次投影后，中间维度为什么常缩到原来的三分之二？', relations: [
      { to: 'moe', type: 'pairs_with', why: 'MoE 管用哪几个 FFN，SwiGLU 管每个 FFN 内部怎么算，两者独立' }] },
  { id: 'moe', name: 'MoE', full: 'Mixture of Experts', map: 'model', slot: 'ffn',
    question: 'DeepSeek-V3 每个 token 只激活部分参数。未被选中的专家为什么仍会占用存储？', relations: [
      { to: 'swiglu', type: 'pairs_with', why: '每个专家通常是一套 FFN，DeepSeek-V3 等模型里用 SwiGLU，也可以是别的激活结构' },
      { to: 'moe-routing', type: 'pairs_with', recommended: true, why: '路由器怎么挑专家、怎么不让 token 全挤到少数几个专家上' },
      { to: 'expert-parallel', type: 'pairs_with', recommended: true, why: '专家分在不同的卡上，token 要跨卡发送' }] },
  { id: 'moe-routing', name: 'MoE 路由', full: 'Router & Load Balancing', map: 'model', slot: 'ffn',
    question: '用偏置平衡专家负载时，为什么选专家的分数和加权输出的系数要分开计算？', relations: [
      { to: 'moe', type: 'needs', why: '先知道专家和稀疏激活是什么' },
      { to: 'expert-parallel', type: 'pairs_with', why: '专家忙闲不均，在多卡上就成了有的卡排队、有的卡空着' }] },
  { id: 'ngram-embedding', name: 'N-gram 查表', full: 'Engram / N-gram Embedding', map: 'model', slot: 'ffn',
    question: '相邻 token 的组合数远大于可用表行数。不同短语命中同一行时，多路哈希能保留哪些区别？', relations: [
      { to: 'moe', type: 'pairs_with', why: '两者都把参数做大、每个 token 只用一小部分；Engram 论文发现把 20%～25% 的稀疏参数从专家挪到查表最好' },
      { to: 'embedding', type: 'pairs_with', why: '同样是查表，但查的是几个 token 连在一起的组合，而且放在第一层之后（第二层的输入处），先有一点上下文' }] },
  { id: 'residual', name: '残差连接', full: 'Residual Connection', map: 'model', slot: 'norm',
    question: '给子层输出加回输入，为什么能改变深层网络的梯度传播，却不能保证梯度始终稳定？', relations: [
      { to: 'rmsnorm', type: 'pairs_with', why: 'Pre-Norm：每个子层先归一化输入，再把结果加回残差流' }] },
  { id: 'rmsnorm', name: 'RMSNorm', full: 'Root Mean Square Layer Normalization', map: 'model', slot: 'norm',
    question: '去掉 LayerNorm 的中心化步骤后，向量的均值、方向和尺度分别怎样变化？', relations: [
      { to: 'residual', type: 'needs', why: '归一化放在残差分支上，主干本身不归一化' },
      { to: 'qk-norm', type: 'pairs_with', why: '同样的归一化，用在 q、k 上' }] },
  { id: 'hyper-connections', name: '残差流加宽', full: 'Hyper-Connections / mHC', map: 'model', slot: 'norm',
    question: '多条残差流反复混合，为什么只控制每行之和还不够？mHC 的列约束限制了什么？', relations: [
      { to: 'residual', type: 'evolves_from', why: '普通残差是 1 条残差流，这里拓宽成 n 条，每层仍然只读写 1 条的宽度' }] },
  { id: 'qk-norm', name: 'QK-Norm', full: 'Query-Key Normalization', map: 'model', slot: 'norm',
    question: '已经按头维度缩放了点积，为什么还要归一化查询和键？归一化后点积是否只由夹角决定？', relations: [
      { to: 'attention-scaling', type: 'pairs_with', why: '同样是在控制注意力分数的大小' },
      { to: 'mla', type: 'alternative', why: 'MLA 推理时不展开每个头的 K，没法做 QK-Norm；Kimi K2 改用 QK-Clip，直接缩小 q、k 的投影权重' }] },
  { id: 'lm-head', name: '输出层', full: 'LM Head / Output Projection', map: 'model', slot: 'output',
    question: '从隐藏状态到词表分数需要多少参数？让输出层与嵌入层共享权重，省掉了哪些存储和计算？', relations: [
      { to: 'sampling', type: 'pairs_with', why: '打完分以后，从这些分数里挑下一个 token' }] },
  { id: 'sampling', name: '采样', full: 'Temperature / Top-k / Top-p / Min-p', map: 'model', slot: 'output',
    question: '先调温度再做 top-p 截断，与先截断再调温度，可能得到不同的候选集合吗？', relations: [] },
  { id: 'mtp', name: 'MTP', full: 'Multi-Token Prediction', map: 'model', slot: 'output',
    question: '未来 token 在训练时已经给出，为什么 MTP 不会泄露预测目标？推理时又如何得到同一位置的输入？', relations: [
      { to: 'speculative-decoding', type: 'pairs_with', why: 'MTP 头在推理时可以拿来起草 token' }] },
  { id: 'vit', name: 'ViT', full: 'Vision Transformer', map: 'model', slot: 'embed',
    question: '把图像的高和宽各放大一倍，分块大小不变，视觉序列和注意力分数矩阵各增大多少？', relations: [
      { to: 'vlm', type: 'part_of', recommended: true, why: '在所比较的 Qwen 视觉语言模型中，ViT 给连接器提供图像特征，合并后才进入语言主干。', reverseWhy: '先算编码器的图像块数，再看连接器如何减少语言主干的位置数。' },
      { to: 'mrope', type: 'pairs_with', why: '图像 token 进了语言模型，用时间、行、列三个位置索引' },
      { to: 'embedding', type: 'pairs_with', why: '文字查表等于 one-hot 乘矩阵，图像块是像素向量乘矩阵，都是一次线性投影' }] },
  { id: 'kv-cache', name: 'KV cache', map: 'serving', slot: 'kv-store',
    question: '生成下一个 token 时，为什么只缓存前文的 K、V 而不缓存 Q？一次追加究竟需要多少字节？', relations: [
      { to: 'mla', type: 'pairs_with', why: '不存每个头的 K、V，只存一个小的压缩向量：DeepSeek-V3 每层每词从 MHA 的 32,768 个数降到 576 个，生成时直接拿压缩向量算' },
      { to: 'gqa', type: 'pairs_with', why: '几个 query 头共用一组 K、V，缓存按组数缩小' },
      { to: 'swa', type: 'pairs_with', why: '只看最近一段，缓存存满窗口就不再变大' },
      { to: 'gated-deltanet', type: 'alternative', why: '不存 K、V，把前文累加进一个固定大小的状态' },
      { to: 'radix-attention', type: 'pairs_with', recommended: true, why: '开头相同的请求共用同一段缓存' },
      { to: 'paged-attention', type: 'pairs_with', recommended: true, why: 'KV cache 在显存里怎么分配' },
      { to: 'hicache', type: 'pairs_with', recommended: true, why: '前缀缓存比显存大时，可以分层放到内存和外部存储。命中后还要算搬回来的代价。' },
      { to: 'quantization', type: 'pairs_with', why: 'K、V 用 FP8 或 FP4 存，比 16 位少一半或四分之三，另要存缩放等元数据' }] },
  { id: 'flash-attention', name: 'FlashAttention', map: 'serving', slot: 'kernel',
    question: '不把整张注意力矩阵写回显存，如何跨块得到同一行的精确归一化结果？', relations: [
      { to: 'attention-scaling', type: 'optimizes', why: '在线归一化按块更新最大值与分母，不必将完整的缩放分数矩阵写回显存。', reverseWhy: '缩放后的分数无法一次放入片上内存时，按块更新最大值与分母。' },
      { to: 'attention', type: 'needs', recommended: true, why: '要知道 softmax 为什么需要整行数据', reverseWhy: '注意力的数学不变。把分数分块，并用在线 softmax，能少搬显存里的中间结果。' }] },
  { id: 'paged-attention', name: 'PagedAttention', map: 'serving', slot: 'kv-store',
    question: 'KV cache 不连续存放时，注意力如何定位某个 token？分页之后还剩哪些浪费？', relations: [
      { to: 'kv-cache', type: 'optimizes', why: '按需分配物理页能减少预留的空位，不改变单个有效位置的 K、V 宽度。', reverseWhy: '分页针对预留浪费，不压缩有效的 K、V。' }] },
  { id: 'radix-attention', name: 'RadixAttention', full: '前缀缓存（基数树）', map: 'serving', slot: 'prefix-cache',
    question: '两条请求首尾相同、只在中间差一个 token，为什么分叉之后的 KV cache 不能直接复用？', relations: [
      { to: 'paged-attention', type: 'pairs_with', why: '缓存按 token 分页，前缀之间共用同一个显存池，不要求连续' },
      { to: 'hicache', type: 'pairs_with', why: '显存放不下的前缀，挪到内存和外部存储' }] },
  { id: 'hicache', name: 'HiCache', full: '分层 KV cache', map: 'serving', slot: 'kv-store',
    question: '命中了主机内存或外部存储中的前缀缓存，什么时候取回它反而比重新预填充更慢？', relations: [
      { to: 'radix-attention', type: 'needs', why: '分层缓存管理的就是基数树上的节点' }] },
  { id: 'speculative-decoding', name: '投机解码', full: 'Speculative Decoding', map: 'serving', slot: 'decode-loop',
    question: '草稿模型与目标模型给出的概率不同，怎样验证和重采样，才能保持目标分布？', relations: [
      { to: 'mtp', type: 'pairs_with', why: '用模型自带的 MTP 头当草稿模型' },
      { to: 'sampling', type: 'needs', why: '温度、top-p 先作用在两个分布上，再套接受规则' }] },
  { id: 'continuous-batching', name: '连续批处理', full: 'Continuous Batching', map: 'serving', slot: 'schedule',
    question: '同批请求的生成长度不同，何时能让新请求占用刚释放的槽位？', relations: [
      { to: 'paged-attention', type: 'pairs_with', why: '每一步都可能替换请求，显存要能按需分配' }] },
  { id: 'chunked-prefill', name: '分块预填充', full: 'Chunked Prefill', map: 'serving', slot: 'schedule',
    question: '长提示词与解码请求共用一次迭代时，怎样分配预算，才能减少生成停顿？', relations: [
      { to: 'continuous-batching', type: 'needs', why: '每一步都可以替换请求，才能把预填充切开放进去' },
      { to: 'pd-disaggregation', type: 'alternative', recommended: true, why: '另一条路：预填充和生成干脆放到不同的卡上', reverseWhy: '如果两阶段继续共用同一批卡，可以把长提示切块，穿插到解码之间。' }] },
  { id: 'pd-disaggregation', name: 'PD 分离', full: 'Prefill–Decode Disaggregation', map: 'serving', slot: 'schedule',
    question: '将预填充与解码分开部署，节省的排队时间能否抵消 KV cache 跨设备传输的开销？', relations: [
      { to: 'kv-cache', type: 'needs', recommended: true, why: '两边之间传的就是 KV cache', reverseWhy: '把读提示词和逐词生成拆到两批卡上，预填充算出的 KV cache 必须交给解码侧。' },
      { to: 'expert-parallel', type: 'pairs_with', why: 'DeepSeek-V3 预填充和解码两边的专家并行分法不同' }] },
  { id: 'expert-parallel', name: '专家并行', full: 'Expert Parallelism', map: 'serving', slot: 'schedule',
    question: '每个 token 选两个专家，就一定要跨设备发送两份隐藏向量吗？', relations: [
      { to: 'moe', type: 'needs', why: '先知道路由器怎么给 token 选专家' }] },
  { id: 'quantization', name: '量化基础', full: 'Quantization', map: 'both', slot: 'precision',
    question: '同一组权重里混入一个离群值，为什么连没有变化的小权重也会量化失真？', relations: [
      { to: 'gptq', type: 'pairs_with', why: '同样 4 位，不同的取整办法，效果差很多' },
      { to: 'qat', type: 'alternative', why: '不在训练后量化，而是让模型在训练时就适应量化' }] },
  { id: 'gptq', name: 'GPTQ', full: 'GPT Quantization', map: 'both', slot: 'precision',
    question: '权重逐个舍入最接近原值，为什么线性层的输出反而可能偏得更远？', relations: [
      { to: 'quantization', type: 'needs', why: '先知道格点、刻度和四舍五入的误差从哪来' },
      { to: 'awq', type: 'alternative', why: '另一种训练后量化：不补偿误差，而是先放大重要通道' }] },
  { id: 'awq', name: 'AWQ', full: 'Activation-aware Weight Quantization', map: 'both', slot: 'precision',
    question: '同样位宽下，放大一个输入通道对应的权重，为什么有时能降低整层误差，有时却不能？', relations: [
      { to: 'quantization', type: 'needs', why: '先知道每组权重共用一个刻度' },
      { to: 'smoothquant', type: 'pairs_with', why: '同样用逐通道缩放，但目的不同：一个保护权重，一个让激活好量化' }] },
  { id: 'smoothquant', name: 'SmoothQuant', full: 'Smooth Quantization', map: 'both', slot: 'precision',
    question: '激活和权重沿同一通道反向缩放，为什么浮点输出不变，量化误差却会变化？', relations: [
      { to: 'quantization', type: 'needs', why: '先知道离群值为什么让整组的刻度变粗' }] },
  { id: 'qat', name: 'QAT', full: 'Quantization-Aware Training', map: 'both', slot: 'precision',
    question: '舍入几乎处处没有梯度，量化感知训练怎样更新权重，又为什么要保留浮点副本？', relations: [
      { to: 'quantization', type: 'needs', why: '训练时前向用的就是量化以后的值' }] },
  { id: 'sft', name: '监督微调', full: 'Supervised Fine-Tuning', map: 'post', slot: 'post',
    question: '提示词不计入损失，模型为什么仍然能学会按指令作答？', relations: [
      { to: 'tokenizer', type: 'needs', why: '对话模板和分词确定回答的 token 边界，按回答监督时要据此构造损失掩码' }] },
  { id: 'dpo', name: 'DPO', full: 'Direct Preference Optimization', map: 'post', slot: 'post',
    question: '两个回答的概率都下降时，偏好损失也可能下降吗？', relations: [
      { to: 'sft', type: 'needs', recommended: true, why: 'DPO 常以监督微调后的策略作为冻结的参考策略' }] },
  { id: 'grpo', name: 'GRPO', full: 'Group Relative Policy Optimization', map: 'post', slot: 'post',
    question: '同一提示生成多份回答后，如何把奖励变成训练信号？如果整组都答对，还能学到什么？', relations: [
      { to: 'dpo', type: 'alternative', why: 'DPO 直接使用偏好对，GRPO 可以用可验证的奖励比较同一提示下的多份回答' }] },
  { id: 'distillation', name: '蒸馏', full: 'Knowledge Distillation', map: 'post', slot: 'post',
    question: '教师和学生的首选 token 相同，学生还需要学习哪些信息？', relations: [
      { to: 'sft', type: 'pairs_with', why: '逐 token 分布蒸馏和监督微调都可以写成交叉熵，前者用教师分布作为软目标' }] },
  { id: 'vlm', name: 'VLM', full: 'Vision-Language Model', map: 'model', slot: 'embed',
    question: '一张图在对话模板里只占一个标记，为什么进入语言主干后却要占几十个位置？', relations: [
      { to: 'kv-cache', type: 'pairs_with', recommended: true, why: '图像特征进入自注意力序列后也占历史位置。相同的行数能否保证相同的缓存开销？', reverseWhy: '图像的合并倍率会改变预填充长度；相同的占位 ID 不保证视觉特征相同。' },
      { to: 'vit', type: 'needs', why: '从像素到图像块，每个特征在合并前对应哪个网格位置？' },
      { to: 'mrope', type: 'pairs_with', why: '空间坐标如何进入查询与键的旋转角度？' }] },
  { id: 'omni', name: 'Omni', full: 'Omni-modal Model', map: 'model', slot: 'embed',
    question: '同一秒的视频和音频会产生不同数量的向量，模型怎样知道它们发生在同一时刻？', relations: [
      { to: 'vlm', type: 'needs', why: '先区分图像标记、视觉特征和语言模型位置。' },
      { to: 'kv-cache', type: 'pairs_with', why: '音视频位置也要占用语言主干的键值缓存。' }] },
  { id: 'serving-metrics', name: '推理性能指标', full: 'TTFT · TPOT · Goodput · Roofline', map: 'serving', slot: 'schedule',
    question: '每秒输出的 token 更多，为什么达标的请求反而可能更少？', relations: [
      { to: 'kv-cache', type: 'needs', why: '估计每轮解码需要读取多少键值。' },
      { to: 'pd-disaggregation', type: 'pairs_with', why: '分离资源池会同时改变排队和传输开销。' }] },
  { id: 'parallelism', name: '分布式并行', full: 'Data · Tensor · Pipeline Parallelism', map: 'serving', slot: 'kernel',
    question: '同样是两张卡，何时拼接输出，何时必须先把部分结果相加？', relations: [
      { to: 'swiglu', type: 'needs', why: 'FFN 的两次投影可以用互补的切分方式。' },
      { to: 'expert-parallel', type: 'pairs_with', why: '稀疏专家还需要按路由把 token 分发到不同设备。' }] },
  { id: 'training-memory', name: 'ZeRO', full: 'Zero Redundancy Optimizer', map: 'serving', slot: 'kernel',
    question: '模型状态分到四张卡上，为什么每张卡的峰值显存不会直接降到四分之一？', relations: [
      { to: 'parallelism', type: 'needs', why: '先区分样本副本和层内切片。' },
      { to: 'sft', type: 'pairs_with', why: '只训练适配器会改变需要梯度和优化器状态的参数集合。' }] },
  { id: 'reward-model', name: '奖励建模', full: 'Reward Modeling · Bradley–Terry', map: 'post', slot: 'post',
    question: '比较数据能确定两个回答相差多少，能否确定其中一个回答值几分？', relations: [
      { to: 'sft', type: 'needs', why: '相同的回答边界是比较候选的前提。' },
      { to: 'dpo', type: 'pairs_with', why: 'DPO 将独立打分器换成相对参考策略的概率比。' }] },
  { id: 'ppo-gae', name: 'PPO 与 GAE', full: 'Proximal Policy Optimization · Generalized Advantage Estimation', map: 'post', slot: 'post',
    question: '最后一个动作才得到奖励，前面每一步的更新强度如何确定？', relations: [
      { to: 'reward-model', type: 'needs', why: '标量偏好分怎样成为末端奖励？' },
      { to: 'grpo', type: 'pairs_with', why: '比较逐状态的价值基线和同题采样的组基线。' }] },
  { id: 'rloo', name: 'RLOO', full: 'REINFORCE Leave-One-Out', map: 'post', slot: 'post',
    question: '用同一提示的其他回答估计基线时，为什么要剔除正在评分的回答？', relations: [
      { to: 'ppo-gae', type: 'needs', why: '比较逐步价值估计和整条序列的回报。' },
      { to: 'grpo', type: 'pairs_with', why: '留一和组内标准化如何改变梯度尺度？' }] },
  { id: 'rlvr-prm', name: 'RLVR 与 PRM', full: 'Reinforcement Learning with Verifiable Rewards · Process Reward Model', map: 'post', slot: 'post',
    question: '最终答案通过验证，能否断定每一步推理都成立？', relations: [
      { to: 'agent-rl', type: 'pairs_with', why: '多轮任务中，环境返回的观察、验证器的分数和可训练的策略动作属于不同位置。' },
      { to: 'reward-model', type: 'needs', why: '步骤评分和回答级偏好分的标签不同。' },
      { to: 'grpo', type: 'pairs_with', why: '同一组的所有答案都通过时，结果奖励的相对信号会消失。' }] },
  { id: 'agent-rl', name: 'Agentic RL', full: 'Agentic Reinforcement Learning', map: 'post', slot: 'post',
    question: '工具返回的内容改变了后续决策，为什么不能把这些 token 也当作策略动作训练？', relations: [
      { to: 'ppo-gae', type: 'needs', why: '截断轨迹需要区分自举与跨回合递推。' },
      { to: 'sft', type: 'pairs_with', why: '回答掩码与多轮动作掩码在哪里相同？' }] },
  { id: 'on-policy-distillation', name: '在策略蒸馏', full: 'On-Policy Distillation · Reasoning Distillation', map: 'post', slot: 'post',
    question: '教师示范里从未出现的错误前缀，学生如何获得纠错信号？', relations: [
      { to: 'distillation', type: 'needs', why: '比较相同前缀上的教师和学生分布。' },
      { to: 'rlvr-prm', type: 'pairs_with', why: '筛选推理轨迹时要区分最终答案与中间步骤。' }] },
];

export const partById = Object.fromEntries(parts.map((p) => [p.id, p]));
