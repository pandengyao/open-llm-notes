// Architecture archive. See model-config-evidence.json for pinned configs; the featured shortcuts
// are a separate editorial choice, not a ranking or an additional architecture.
// Every entry carries a configUrl; when editing, check against the original file.
// Which attention each layer uses is derived from config.json by scripts/fetch_layer_patterns.py and stored in layer-patterns.json.
// Components use parts.ts IDs or named variants from model-readings.ts. The model–component relation is written only once, here;
// the “采用的模型” (models that use it) list on component pages is generated in reverse at build time.

export interface Model {
  id: string;
  name: string;
  short?: string;           // name on the picker button, set only when the full name is too long; defaults to name
  // Optional display position shared by the sidebar and both pickers. Not a score.
  // Run `python3 -I scripts/check-new-models.py --json` first. Review evidence per release,
  // then update the rationale below. Never select by age, a fixed quota or one metric.
  featured?: number;
  blocksNote?: string;      // note shown below the parameter cells and layer strip when there are blocks beyond the layer count that don't process prior context
  cardLabel?: Record<string, string>; // used when the model-page card title differs from the component name (e.g. Mamba-2 borrows the Gated DeltaNet card)
  // Components the model does not use: it uses a similar mechanism and borrows the component page for comparison (Mamba-2 → Gated DeltaNet, DFly2 draft → MTP).
  // Components listed here do not count as “used”: the component page's “采用的模型” list omits this model. Do not repeat them in parts / extras.
  related?: string[];
  family: 'deepseek' | 'qwen' | 'kimi' | 'zhipu' | 'thinkingmachines' | 'openai' | 'google' | 'mistral' | 'nvidia' | 'minimax' | 'xiaomi' | 'stepfun' | 'tencent' | 'baidu' | 'amazon';
  // Group by how this model handles prior context, used by the overview page and the sidebar; derivable from layer-patterns, but written out here for easy checking
  arch: 'full' | 'window' | 'sparse' | 'linear';
  released: string; // YYYY-MM, from the Hugging Face repo creation date
  configUrl: string;
  layers: number;
  hidden: number;
  attention: {
    parts: string[];
    heads: number;
    kvHeads: number;
    headDim?: number;
    kvLoraRank?: number;
    ropeDim?: number;
    slidingWindow?: number;
    indexTopk?: number;    // individual positions or compressed entries, not a block count
    indexBudget?: number;  // positions in selected complete groups, excluding any unfinished tail
    indexBlocks?: number;  // block budget per index head
    indexDim?: number;      // key dimension the DSA / CSA indexer stores per token (config's index_head_dim)
  };
  ffn: {
    parts: string[];
    experts?: number;
    activeExperts?: number;
    sharedExperts?: number;
    denseLayers?: number;   // the first few layers are dense FFN, not MoE (config's first_k_dense_replace)
  };
  residual?: { streams: number; name: string }; // how many parallel streams the residual stream is widened into (mHC etc., config's hc_mult)
  loop?: { from: number; to: number; passes: number }; // looped layers: layers `from` through `to` (0-based, `to` exclusive) run `passes` times
  partNotes?: Record<string, string>; // where a component in this model differs from the generic drawing, shown on the model-page card
  ropeOnly?: string; // stated when RoPE applies to only some layers
  rope?: { theta: string; dims?: string }; // config's rope_theta, and how many dimensions rotate (qk_rope_head_dim or head_dim × partial_rotary_factor)
  position: string[];
  extras: string[];
  // A single, checkpoint-specific distinction for the illustrated directory.
  distinction: string;
  // Longer notes are reserved for the profile and selected model diagram.
  highlight: string;
}

const hf = (repo: string) => `https://huggingface.co/${repo}/blob/main/config.json`;

export const models: Model[] = [
  {
    id: 'qwen3-0.6b',
    name: 'Qwen3-0.6B',
    arch: 'full',
    family: 'qwen',
    released: '2025-04',
    configUrl: hf('Qwen/Qwen3-0.6B-Base'),
    layers: 28,
    hidden: 1024,
    attention: { parts: ['gqa'], heads: 16, kvHeads: 8, headDim: 128 },
    ffn: { parts: ['swiglu'] },
    rope: { theta: '1,000,000', dims: '每头 128 维全部旋转' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'qk-norm'],
    distinction: '每层的 16 个查询头分成 8 组，每组共享一对 K、V 头。',
    highlight: '每层都是 GQA + SwiGLU + RMSNorm + QK-Norm。光 Embedding 表（151,936 × 1024）就有约 1.56 亿参数，占全部 0.6B 的四分之一多，所以输入表和输出头共用一张。',
  },
  {
    id: 'deepseek-v3',
    name: 'DeepSeek-V3',
    arch: 'full',
    family: 'deepseek',
    released: '2024-12',
    configUrl: hf('deepseek-ai/DeepSeek-V3'),
    layers: 61,
    hidden: 7168,
    attention: { parts: ['mla'], heads: 128, kvHeads: 128, kvLoraRank: 512, ropeDim: 64 },
    ffn: { parts: ['moe'], experts: 256, activeExperts: 8, sharedExperts: 1, denseLayers: 3 },
    rope: { theta: '10,000', dims: '单独的 64 维（qk_rope_head_dim）' },
    position: ['rope', 'yarn'],
    extras: ['residual', 'rmsnorm', 'mtp'],
    distinction: 'MLA 把各头的键值信息压进同一个 512 维潜向量，位置键另存。',
    highlight: 'MLA 每层每 token 只存 576 个数（512 维压缩向量 + 64 维 RoPE），一条 128K 序列约 8.6 GiB（BF16，只算 KV），是 128 头、每头 K、V 各 128 维的 MHA 的约 1/57。',
  },
  {
    id: 'deepseek-v3.2',
    name: 'DeepSeek-V3.2',
    arch: 'sparse',
    family: 'deepseek',
    released: '2025-12',
    configUrl: hf('deepseek-ai/DeepSeek-V3.2'),
    layers: 61,
    hidden: 7168,
    attention: { parts: ['dsa', 'mla'], heads: 128, kvHeads: 128, kvLoraRank: 512, ropeDim: 64, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 256, activeExperts: 8, sharedExperts: 1, denseLayers: 3 },
    rope: { theta: '10,000', dims: '单独的 64 维（qk_rope_head_dim）' },
    position: ['rope', 'yarn'],
    extras: ['residual', 'rmsnorm', 'mtp'],
    distinction: '在 MLA 上增加索引器，按位置打分，每次至多选取 2048 个可见位置。',
    highlight: '在 V3 的 MLA 上加了 DSA：轻量索引器给前文每个 token 打分，每个 query 只和得分最高的 2048 个算注意力。长上下文时主注意力从随长度平方增长变成线性增长；KV cache 没有变小，索引器还要给每个 token 多存一份 128 维的 key。',
  },
  {
    id: 'deepseek-v4-pro',
    name: 'DeepSeek-V4-Pro',
    // Data from the DeepSeek-V4-Pro-0813 config and inference code
    arch: 'sparse',
    family: 'deepseek',
    released: '2026-08',
    configUrl: hf('deepseek-ai/DeepSeek-V4-Pro-0813'),
    layers: 61,
    hidden: 7168,
    // The first 61 entries of config's compress_ratios: 4 (CSA, with indexer) for 30 layers, 128 (HCA, no selection) for 31 layers; the last 3 belong to MTP.
    // Every layer also has a 128-token sliding window (inference/model.py: kv_cache_size = window_size + max_seq_len // ratio).
    attention: {
      parts: ['csa', 'hca', 'swa', 'mqa', 'attention-sink'], heads: 128, kvHeads: 1, headDim: 512, ropeDim: 64, slidingWindow: 128, indexTopk: 1024, indexDim: 128,
    },
    ffn: { parts: ['moe'], experts: 384, activeExperts: 6, sharedExperts: 1 },
    residual: { streams: 4, name: 'mHC' },
    partNotes: { 'attention-sink': '每个头有一个可学习的 sink（推理代码的 attn_sink）', 'hyper-connections': '残差流加宽成 4 条（hc_mult = 4），混合矩阵用 Sinkhorn 约束成双随机矩阵（数都不小于 0，每行每列加起来等于 1）', mqa: '128 个 query 头共用 1 条 512 维的压缩条目，K 和 V 是同一条（插图是通用 MQA）', mtp: '据推理代码，这一版没有用 V3 那种 MTP 模块，在同一位置换成了 DSpark：读最后三层（第 59–61 层）的表示，一次起草一段 token。插图是 V3 的 MTP', rmsnorm: '残差流从每个词 1 条加宽成 4 条（mHC），子层前后在 4 条之间混合；每个子层前仍是 RMSNorm', 'qk-norm': '对 128 个 query 头和那 1 条 KV 条目各做一次 RMSNorm，之后仍除以 √512', yarn: '原生 64K，用 YaRN 把 RoPE 拉长 16 倍到 1M', rope: '每个头 512 维里只转最后 64 维。K、V 是同一条，V 的这 64 维也被转过，所以注意力的输出要把它们反着转回来', moe: '384 个专家，每个 token 用 6 个，另有 1 个共享专家；前 3 层按 token ID 固定选专家。插图是 8 选 2 的示意' },
    rope: { theta: '160,000（compress_rope_theta；config 的 rope_theta 10,000 只用于 DSpark 草稿层）', dims: '每头 512 维里的最后 64 维' },
    position: ['rope', 'yarn'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'mtp', 'hyper-connections'],
    distinction: 'CSA 每 4 个位置压成一条再筛选，HCA 每 128 个位置压成一条后全部读取。',
    highlight: '128 个 query 头共用 1 条 512 维的压缩条目（K、V 是同一条，相当于 MQA）。每层都用 128 个 token 的滑动窗口看近处；远处 30 层每 4 个 token 压成 1 条再挑 1024 条（CSA），31 层每 128 个压成 1 条全看（HCA：前两层都是，之后和 CSA 交替）。按 V4 预览版技术报告，1M 上下文时单 token 计算量是 V3.2 的 27%，KV cache 是 10%。报告把原因归于压缩注意力和低精度存储。',
  },
  {
    id: 'deepseek-v4.1-flash',
    featured: 2,
    name: 'DeepSeek-V4.1-Flash',
    family: 'deepseek',
    arch: 'sparse',
    released: '2026-09',
    configUrl: hf('deepseek-ai/DeepSeek-V4.1-Flash'),
    layers: 40,
    hidden: 5120,
    attention: { parts: ['csa2', 'swa', 'mqa', 'attention-sink'], heads: 64, kvHeads: 1, headDim: 512, ropeDim: 64, slidingWindow: 128, indexTopk: 512, indexDim: 128 },
    ffn: { parts: ['moe', 'ngram-embedding'], experts: 384, activeExperts: 6, sharedExperts: 1 },
    residual: { streams: 4, name: 'mHC' },
    related: ['mtp'],
    cardLabel: { mtp: 'DSpark 草稿', 'attention-sink': 'Attention Sink' },
    rope: { theta: '第 1、2 层（只有窗口）10,000，第 3–40 层 160,000（compress_rope_theta）', dims: '每头 512 维里的最后 64 维' },
    position: ['rope', 'yarn'],
    extras: ['residual', 'rmsnorm', 'vit', 'hyper-connections'],
    partNotes: {
      'csa2': '编码器全局分支每 2 个位置合成 1 条，解码器逐位置投影。4 层 Full、4 层 Reindex 独立选取，每次至多 512 条；30 层 Reuse 沿用结果，前 2 层只有窗口。',
      'swa': '40 层都有至多 128 个位置的局部窗口。只有第 1、2 层不读全局分支。',
      'mqa': '64 个查询头共用一份 512 维条目，同一条目兼作 K 和 V。通用 MQA 算例只对照跨头共享，不表示这里要存两份。',
      'attention-sink': '每个查询头有一个可学习的虚拟分数 attn_sink，不是保留一个额外的真实 token。',
      'moe': '主干每层 384 个路由专家选 6 个，另有 1 个共享专家。DSpark 草稿不计入本组。',
      'ngram-embedding': 'Engram 在第 2、15 层，查二元、三元和四元组，每种长度 8 个头，每行 256 维。',
      'rope': '每头只旋转 64 维；前两层基数 10,000，后 38 层基数 160,000。',
      'yarn': '配置的原始长度为 65,536，缩放因子为 16。参考代码在前两层纯窗口注意力中关闭 YaRN。',
      'residual': '主干走 4 条残差流，图只说明保留旁路的作用；实际读写见 Single-Pass mHC。',
      'rmsnorm': '主干与全局压缩分支都用 RMSNorm。压缩条目和索引键的归一化维度不同。',
      'mtp': 'DSpark 读取第 38–40 层表示来起草。与顺序式 MTP 的共性是预测后续 token，不能用 V3 的训练图推断它的结构。',
      'vit': '视觉编码器 32 层、宽 1024，空间图像块边长 14 像素；不计入 40 层语言主干。',
      'hyper-connections': '4 条流，官方模型卡称为 Single-Pass mHC。通用图说明混合约束，不是实际内核的执行图。',
    },
    distinction: '因果编码器和解码器各 20 层，解码器的全局 KV 由编码器末层输出投影得到。',
    highlight: '40 层分成 20 层因果编码器和 20 层解码器，解码器的全局 KV 从编码器最后的表示投影出来。按 README，加上 FP4 存 KV，每个 token 的全局 KV cache 只有 890 字节，约为上一代 V4-Flash（本站未收录）的 1/4；每个 token 预填充时用 8B 参数、解码时用 16B。',
  },
  {
    id: 'gpt-oss-120b',
    name: 'gpt-oss-120b',
    family: 'openai',
    arch: 'window',
    released: '2025-08',
    configUrl: hf('openai/gpt-oss-120b'),
    layers: 36,
    hidden: 2880,
    attention: { parts: ['swa', 'gqa', 'attention-sink'], heads: 64, kvHeads: 8, headDim: 64, slidingWindow: 128 },
    ffn: { parts: ['moe'], experts: 128, activeExperts: 4, sharedExperts: 0 },
    partNotes: { 'attention-sink': '每个头有一个可学习的 sink 分数，放在 softmax 的分母里（权重 self_attn.sinks），不占 KV cache', swa: '一半的层只看最近 128 个 token，和全局层一层一层交替；每个头还有一个可学习的 sink', gqa: '64 个 q 头配 8 组 KV，每头只有 64 维', moe: '128 个专家选 4 个，没有共享专家。插图是 8 选 2 的示意', yarn: '原生 4K，用 YaRN 拉长 32 倍到 128K' },
    rope: { theta: '150,000', dims: '每头 64 维全部旋转' },
    position: ['rope', 'yarn'],
    extras: ['residual', 'rmsnorm'],
    distinction: '窗口层与全局层交替，窗口大小为 128 个位置。',
    highlight: '滑动窗口和全局注意力一层一层交替，128 选 4 的 MoE。每层每个头多一个可学习的 sink 分数（权重里的 self_attn.sinks，全局层和窗口层都有），没东西可看时，多出来的权重可以放在那里。',
  },
  {
    id: 'gemma-4-31b',
    name: 'Gemma 4 31B',
    family: 'google',
    arch: 'window',
    released: '2026-03',
    configUrl: hf('google/gemma-4-31B'),
    layers: 60,
    hidden: 5376,
    attention: { parts: ['swa', 'gqa'], heads: 32, kvHeads: 16, headDim: 256, slidingWindow: 1024 },
    ffn: { parts: ['swiglu'] },
    partNotes: { swiglu: '门控用 GELU（GeGLU，config 的 hidden_activation），不是 Swish', vit: 'README 写明带视觉编码器', swa: '60 层里 50 层只看最近 1024 个 token，每 6 层有 1 层全局', gqa: '全局层只有 4 组 KV，每头 512 维，K 和 V 共用一个投影（config 的 attention_k_eq_v），之后分别做归一化，K 还要转 RoPE' },
    ropeOnly: '每层都有；全局层只转 1/4 的维度',
    rope: { theta: '窗口层 10,000，全局层 1,000,000' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'vit'],
    distinction: '每 5 层滑动窗口后接一层全局注意力，窗口大小为 1024 个位置。',
    highlight: '稠密模型，滑动窗口和全局注意力 5:1，全局层的 K 和 V 共用一个投影。输入表和输出头共用一张（tie_word_embeddings）。',
  },
  {
    id: 'inkling-2-mini',
    featured: 5,
    name: 'Inkling 2 Mini',
    family: 'thinkingmachines',
    arch: 'window',
    released: '2026-11',
    configUrl: hf('thinkingmachines/Inkling-2-Mini'),
    layers: 24,
    hidden: 2304,
    attention: { parts: ['swa', 'gqa', 'attention-sink'], heads: 24, kvHeads: 8, headDim: 128, slidingWindow: 1024 },
    ffn: { parts: ['moe'], experts: 128, activeExperts: 8, sharedExperts: 0 },
    loop: { from: 6, to: 18, passes: 3 },
    position: ['relative-bias'],
    extras: ['residual', 'rmsnorm', 'mtp', 'vit'],
    partNotes: {
      'swa': '20 个物理窗口层，窗口至多 1024 个位置。计入循环后执行 40 次，不能把缓存也按 20 份估算。',
      'gqa': '全局层为第 6、12、18、24 层，每层 24 个查询头、8 组 KV。中间两个各跑 3 遍，共 8 次全局计算。',
      'attention-sink': 'sink_proj 按当前隐藏状态生成各头的虚拟分数，不是每头固定标量。输出门另行作用。',
      'moe': '每层 128 个路由专家选 8 个，无共享专家。中间 12 层重复执行时复用专家权重。',
      'relative-bias': '根据查询和相对距离向注意力分数加偏置。距离达到 1024 时该项归零，不意味着全局层看不到更远的键。',
      'residual': '单路旁路仅作对照。实际使用分块 Attention Residuals，权重层数与执行次数不同。',
      'rmsnorm': '每个解码层使用 RMSNorm；注意力残差的跨层聚合不在本图中展开。',
      'mtp': 'mtp_config 中有 3 层。这里说的是预测分支，不是主干中间 12 层的 3 次循环。',
      'vit': '视觉编码器有 23 层、宽 1024；主干的循环范围不适用于视觉层。',
    },
    distinction: '第 7 至 18 层执行三遍，每一遍都复用这 12 层的权重。',
    highlight: '只存 24 层权重，中间第 7 到 18 层要跑 3 遍，每个 token 算 48 层（README）：循环层只存一套权重，计算时仍会重复执行。总参数 26.4B，每个 token 用 3.4B；中间那 12 层跑 3 遍，按 README 等效激活参数是 5.4B。位置分数使用相对距离偏置，不是 NoPE。2026-11-25 时 Hugging Face 趋势第 1。',
  },
  {
    id: 'qwen4-35b-a3b',
    featured: 1,
    name: 'Qwen4-35B-A3B',
    family: 'qwen',
    arch: 'linear',
    released: '2026-12',
    configUrl: hf('Qwen/Qwen4-35B-A3B'),
    layers: 40,
    hidden: 2048,
    // The model card's Hidden Layout: 10 × (3 × (Gated DeltaNet → MoE) → 1 × (Qwen Sparse Attention → MoE)).
    // The 40 entries of config's layer_types agree: the 4th of every 4 layers is full_attention, which actually has an indexer, i.e. block-selecting QSA.
    attention: { parts: ['gated-deltanet', 'qsa', 'gqa', 'output-gate'], heads: 16, kvHeads: 2, headDim: 256, ropeDim: 64, indexBudget: 2048, indexDim: 128 },
    ffn: { parts: ['moe', 'ngram-embedding'], experts: 256, activeExperts: 8, sharedExperts: 1 },
    residual: { streams: 4, name: 'Gated Residual' },
    ropeOnly: '仅 QSA 层，转 1/4 的维度',
    rope: { theta: '10,000,000', dims: '旋转的 32 对维度按 11 / 11 / 10 分给时间、高、宽（mRoPE）' },
    position: ['mrope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'mtp', 'gated-residual', 'vit'],
    partNotes: {
      'gated-deltanet': '30 层：16 个键头、32 个值头，每头 128 维。递推状态不随序列长度增长。',
      'qsa': '10 层 Qwen Sparse Attention。每 4 个有效位置合成一个索引键，2048 个位置的预算最多选 512 个完整块。此版 Transformers 默认另纳入 0–3 个尾部位置，不压缩主 K、V。',
      'gqa': 'QSA 层的 16 个查询头共享 2 组 KV，每头 256 维。索引器另有 4 个查询头和 1 个键头，每头 128 维。',
      'output-gate': 'QSA 的查询投影同时产生门值。注意力聚合后逐维乘 sigmoid 门，再做输出投影，不是给 Softmax 增加一个 sink。',
      'moe': '每层从 256 个路由专家中选 8 个，另有 1 个共享专家。路由专家的中间维度为 512。',
      'ngram-embedding': '第 2 层的 PLE 查二元和三元组，模型卡另计约 20B 参数。查表后仍要做投影、门控与短卷积；原理页的 Engram 不是这套实现。',
      'mrope': 'QSA 主注意力每头 256 维，只旋转其中 64 维。时间、高、宽分配的是 11、11、10 对维度，不是 32 个标量。',
      'residual': '保留原流并注入子层输出；实际是四路门控残差，不是图中的单路相加。',
      'rmsnorm': '主干使用 RMSNorm；门控残差还要对各条流分别归一化。',
      'qk-norm': '主注意力和索引器各有自己的 Q、K 归一化。索引键先按块求均值，再归一化和旋转。',
      'mtp': '配置有 1 层 MTP。模型卡将 2026 年 12 月 7 日的更新限定在 MTP 权重；不能据此推断推理时一定启用。',
      'gated-residual': '4 条流，读门的低秩瓶颈为 256。按门聚合后送进子层，写回权重另算，不要求双随机矩阵。',
      'vit': '视觉编码器 27 层、宽 1152，空间图像块边长 16 像素；相邻 2 × 2 块合并。',
    },
    distinction: '每 3 层 Gated DeltaNet 后接 1 层 QSA，按块选择要读取的前文。',
    highlight: '和 Qwen3.8-Flash-Next 同一套架构，参数小了一个量级：每 4 层里 3 层 Gated DeltaNet、1 层 QSA，4 条门控残差流，256 选 8 的 MoE。按模型卡，主干 35B、每个 token 只用 3B，另有 20B 的 n-gram 查表和 2B 的 MTP，原生 1M 上下文。2026-12-10 时是 Hugging Face 趋势第 1。',
  },
  {
    id: 'qwen3.8-27b',
    featured: 7,
    name: 'Qwen3.8-27B',
    family: 'qwen',
    arch: 'linear',
    released: '2026-08',
    configUrl: hf('Qwen/Qwen3.8-27B'),
    layers: 64,
    hidden: 5120,
    attention: { parts: ['gated-deltanet', 'gqa', 'output-gate'], heads: 24, kvHeads: 4, headDim: 256 },
    ffn: { parts: ['swiglu'] },
    ropeOnly: '仅 GQA 层，转 1/4 的维度',
    rope: { theta: '10,000,000', dims: '旋转的 32 对维度按 11 / 11 / 10 分给时间、高、宽（mRoPE）' },
    position: ['mrope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'mtp', 'vit'],
    partNotes: {
      'gated-deltanet': '48 个线性层：16 个键头、48 个值头，每头 128 维；状态大小不随上下文增长。',
      'gqa': '另有 16 个 GQA 层，24 个查询头共享 4 组 KV，每头 256 维。',
      'output-gate': '此版 Transformers 的 Qwen3_5Attention 对聚合结果乘 sigmoid 门。不要从其他子层的激活函数推断这个门。',
      'swiglu': '稠密 FFN 用 SiLU 门与值分支逐维相乘，中间宽度 17,408，不是 MoE 路由。',
      'mrope': 'GQA 层每头 256 维中旋转 64 维；时间、高、宽分别分到 11、11、10 对维度。',
      'residual': '子层输出加回旁路。图省略层内归一化和注意力输出门。',
      'rmsnorm': '主干使用 RMSNorm。对隐藏状态归一化和对每个头的 Q、K 归一化，操作轴不同。',
      'qk-norm': 'GQA 层先对各头的 Q、K 做 RMSNorm，再施加部分旋转。',
      'mtp': 'mtp_num_hidden_layers 为 1。不据此推断草稿长度或接受率。',
      'vit': '视觉编码器 27 层、宽 1152，空间图像块边长 16 像素，相邻 2 × 2 块合并。',
    },
    distinction: '每 4 层中只有 1 层用 GQA 保留逐位置的 KV，其余用 Gated DeltaNet 更新状态。',
    highlight: '稠密模型，每 4 层里 3 层是线性注意力（Gated DeltaNet），只有 1 层是标准注意力，所以 KV cache 只随 16 层增长。原生 262K 上下文。2026-11-25 时是 Hugging Face 上点赞最多的图文模型。',
  },
  {
    id: 'qwen3.8-flash-next',
    name: 'Qwen3.8-Flash-Next',
    family: 'qwen',
    arch: 'linear',
    released: '2026-08',
    configUrl: hf('Qwen/Qwen3.8-Flash-Next'),
    layers: 48,
    hidden: 2560,
    attention: { parts: ['gated-deltanet', 'qsa-next', 'gqa', 'output-gate'], heads: 24, kvHeads: 2, headDim: 256, indexBudget: 2048, indexDim: 128 },
    ffn: { parts: ['moe', 'ngram-embedding'], experts: 512, activeExperts: 10, sharedExperts: 1 },
    residual: { streams: 4, name: 'Gated Residual' },
    partNotes: { vit: 'README 写明是带视觉编码器的模型（config 有 vision_config，27 层）', 'output-gate': 'QSA 层的输出乘一个门（Gated Attention）', 'gated-residual': 'Gated Residual：4 条残差流，没有混合矩阵，每条按自己的门读写（README）', 'ngram-embedding': '约 51B 参数的 n-gram 嵌入表，放在第 2 层（README；config 的 ple_layer_ids = [2]，从 1 数）', mrope: '主注意力仅旋转每头的 64 维，频率按三轴交错排列。', 'qsa-next': '12 层是 QSA（Qwen Sparse Attention）：每 4 个 token 一块打分，完整块的位置预算为 2048，非固定选中数', gqa: 'QSA 层里仍是 GQA：24 个 q 头配 2 组 KV', moe: '512 个专家选 10 个，另有 1 个共享专家。插图是 8 选 2 的示意' },
    ropeOnly: '仅 QSA 层，转 1/4 的维度',
    rope: { theta: '10,000,000', dims: '旋转的 32 对维度按 11 / 11 / 10 分给时间、高、宽（mRoPE）' },
    position: ['mrope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'mtp', 'gated-residual', 'vit'],
    distinction: 'QSA 按块选择前文，残差流分为 4 路，读写由门控控制。',
    highlight: '和 Qwen3.8-27B 一样 3:1 混合线性注意力，但标准层换成了按块挑选的 QSA，残差流加宽成 4 路（Gated Residual），FFN 是 512 选 10 的 MoE。按 README，总参数 125B、每个 token 只用 6B，另有约 51B 放在 n-gram 嵌入表里查表。',
  },
  {
    id: 'glm-5.3-flash',
    featured: 6,
    name: 'GLM-5.3-Flash',
    family: 'zhipu',
    arch: 'linear',
    released: '2026-08',
    configUrl: hf('zai-org/GLM-5.3-Flash'),
    layers: 45,
    hidden: 4096,
    attention: { parts: ['kda', 'kpool', 'mla'], heads: 64, kvHeads: 64, kvLoraRank: 512, ropeDim: 0, indexBudget: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 288, activeExperts: 8, sharedExperts: 1, denseLayers: 3 },
    residual: { streams: 4, name: 'mHC' },
    position: ['nope'],
    extras: ['residual', 'rmsnorm', 'mtp', 'hyper-connections', 'vit'],
    partNotes: {
      'kda': '45 层中 34 层用 KDA，64 个头各维护一个 128 × 128 的状态；图示仅取一次更新。',
      'kpool': '11 层稀疏注意力。每 4 个有效位置按门权汇成一个索引键，完整块至多选 512 个，另含未满块的尾部。与 Qwen4 的均值池化不同。',
      'mla': '每个位置的 512 维主缓存与块级索引分开计算。qk_rope_head_dim 为 0，没有额外的 64 维键。',
      'moe': '前 3 层是稠密 FFN，之后从 288 个路由专家中选 8 个，另有 1 个共享专家。',
      'nope': '仅指 MLA 层不旋转 Q、K，不表示 KDA 的递推与输入顺序无关。',
      'residual': '单路旁路只作原理对照。该模型的残差路径实际为 4 路 mHC。',
      'rmsnorm': '主干使用 RMSNorm。KPool 的门权归一化则是沿块内位置做 Softmax。',
      'mtp': 'num_nextn_predict_layers 为 1，表示配置的预测层数，不代表每步接受一个草稿。',
      'hyper-connections': 'hc_mult 为 4；图表示混合矩阵的约束目标，不保证有限步迭代后严格满足等式。',
      'vit': '视觉编码器 24 层、宽 1024，空间图像块边长 14 像素，合并尺寸为 2 × 2。',
    },
    distinction: 'KDA 与稀疏注意力混用，KPool 每 4 个位置汇聚一个索引键，不合并主缓存。',
    highlight: 'GLM 系列第一次用混合注意力：34 层 KDA、11 层 MLA + KPool DSA，残差流加宽成 4 条（mHC）。MLA 层不带 RoPE，每层每 token 缓存 512 维压缩向量，另为每个完整的四位置块保存一个 128 维索引键。',
  },
  {
    id: 'kimi-k3.1-pro',
    featured: 3,
    name: 'Kimi K3.1 Pro',
    family: 'kimi',
    arch: 'linear',
    released: '2026-11',
    configUrl: hf('moonshotai/Kimi-K3.1-Pro'),
    layers: 93,
    hidden: 7168,
    attention: { parts: ['kda', 'dsa', 'mla', 'output-gate'], heads: 96, kvHeads: 96, kvLoraRank: 512, ropeDim: 64, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 896, activeExperts: 16, sharedExperts: 2, denseLayers: 1 },
    position: ['nope'],
    extras: ['residual', 'rmsnorm', 'vit'],
    partNotes: {
      'kda': '93 层中有 69 层 KDA，维护递推和卷积状态，不逐位置追加主 KV。',
      'dsa': '24 层在 MLA 上使用稀疏索引，每个查询至多选 2048 个可见位置。原理页以 DeepSeek-V3.2 为例，不代表 Kimi 的门控实现。',
      'mla': '主缓存是 512 维压缩向量加 64 维独立键。mla_use_nope 为真，后者保留但不旋转；另计索引键。',
      'output-gate': 'mla_use_output_gate 开启。SGLang 在输出投影前对注意力结果施门，不是给 Softmax 加虚拟分数。',
      'moe': '首层为稠密 FFN。路由专家从 896 个选 16 个，另有 2 个共享专家；路由分支先把 7168 维投影到 3584 维。',
      'nope': 'MLA 不旋转不等于删除独立键。KDA 仍按顺序更新状态。',
      'residual': '单路示意只作旁路对照。模型使用 Attention Residuals，attn_res_block_size 为 12。',
      'rmsnorm': 'RMSNorm 是归一化操作；跨层读写由 Attention Residuals 负责，二者不是同一个机制。',
      'vit': '视觉分支有 27 层，空间图像块边长为 14 像素；图中块数不代表模型的实际输入长度。',
    },
    distinction: '69 层 KDA 更新固定大小的状态，另 24 层用 DSA 选择要读取的位置。',
    highlight: '93 层里 69 层是线性注意力 KDA，不存 KV，只存固定大小的状态；另外 24 层是不加位置编码的 MLA，再用 DSA 每次至多选 2048 个可见位置。整个模型每个 token 只在这 24 层存 KV（每层 576 个数，另加 DSA 索引器的 128 维 key）。按 README 总参数 2.8T，每个 token 用 104B，原生 1M 上下文。',
  },
  // The following 8 entries come from config.json files downloaded on 2026-11-26
  {
    id: 'mistral-large-4',
    name: 'Mistral Large 4',
    family: 'mistral',
    arch: 'sparse',
    released: '2026-09',
    configUrl: hf('mistralai/Mistral-Large-4-1T-A52B'),
    layers: 72,
    hidden: 6144,
    attention: { parts: ['dsa', 'mla'], heads: 64, kvHeads: 64, kvLoraRank: 512, ropeDim: 64, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 128, activeExperts: 4, sharedExperts: 1, denseLayers: 1 },
    partNotes: {
      dsa: '72 层都是 MLA 上的 DSA（layer_types 是 indexed_attention），每个 query 挑 2048 个。indexer_types 里 44 层自己算索引（full），28 层用别层挑好的结果（shared）',
      mla: '每层缓存 512 维压缩向量 + 64 维 RoPE 的 k。kv_source_layers 让第 40、44、48……72 层（共 9 层）不存自己的 KV，借用第 36 层的；这 10 层都是不加位置编码的层',
      moe: '128 个专家，每个 token 用 4 个，另有 1 个共享专家；第 1 层是稠密 FFN。插图是 8 选 2 的示意',
      yarn: 'YaRN 的 factor 是 2048，从 original_max_position_embeddings 512 拉长到 1,048,576',
      vit: 'config 有 vision_config（pixtral，30 层）',
    },
    ropeOnly: '72 层里 54 层用；每 4 层的第 4 层不加位置编码（no_rope_layers 里是 0 的 18 层）',
    rope: { theta: '10,000', dims: '单独的 64 维（qk_rope_head_dim）' },
    position: ['rope', 'yarn'],
    extras: ['residual', 'rmsnorm', 'vit'],
    distinction: '28 层复用其他层选出的索引，另有跨层共享 KV 的设计。',
    highlight: '72 层都是 MLA + DSA，每个 query 只挑 2048 个前文。另有两处层间共用：28 层不自己算索引，借别层挑好的结果；9 层不存自己的 KV，借第 36 层的。每 4 层有 1 层不加位置编码。',
  },
  {
    id: 'nemotron-3-ultra',
    name: 'Nemotron 3 Ultra',
    related: ['rope'],
    blocksNote: '另有 48 个只含 MoE 的块，不处理前文，层条不画',
    cardLabel: { rope: 'RoPE？' },
    family: 'nvidia',
    // 108 blocks (layers_block_type): 48 mamba, 12 attention, 48 MoE-only. The layer strip and the layer count here cover only the 60 blocks that process prior context;
    // the MoE blocks count separately as FFN. Mostly Mamba-2 layers, so it is classed as “线性注意力混合” (linear-attention hybrid).
    arch: 'linear',
    released: '2026-06',
    configUrl: hf('nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B-BF16'),
    layers: 60,
    hidden: 8192,
    attention: { parts: ['mamba', 'gqa'], heads: 64, kvHeads: 2, headDim: 128 },
    ffn: { parts: ['moe'], experts: 512, activeExperts: 22, sharedExperts: 1 },
    partNotes: {
      mamba: '48 层是 Mamba-2 状态空间层：把前文按顺序累加进固定大小的状态（每层 256 个头 × 64 维 × 128 维的 ssm_state_size），不存 KV。和 Gated DeltaNet 同属“固定大小状态、不存 KV”这一类，更新规则不同',
      gqa: '12 层是标准注意力，64 个 query 头只共用 2 组 KV，每个头 128 维',
      moe: '48 个 MoE 块单独排在 Mamba 和注意力块之间：512 个专家，每个 token 用 22 个，另有 1 个共享专家。路由专家先把 8192 维降到 2048 维再算（LatentMoE，moe_latent_size），激活是 relu2。插图是 8 选 2 的示意',
      rope: 'config 里有 rope_theta 10,000、partial_rotary_factor 1.0，但没写明注意力层是否真的旋转 q、k',
      mtp: 'config 有 1 个 MTP 模块（num_nextn_predict_layers），由一个注意力块和一个 MoE 块组成（mtp_layers_block_type）',
    },
    position: [],
    extras: ['residual', 'rmsnorm', 'mtp'],
    distinction: 'Mamba-2 更新递推状态，只有 12 个注意力块需要保存逐位置的 KV。',
    highlight: '108 个块里 48 个是 Mamba-2 状态空间层，12 个是注意力层，48 个只有 MoE。只有 12 个注意力层存 KV，每层只有 2 组；Mamba-2 层只存固定大小的状态，长度再长也不变。按名字，总参数 550B，每个 token 用 55B。',
  },
  {
    id: 'minimax-m3.1-flash',
    featured: 8,
    name: 'MiniMax-M3.1-Flash',
    family: 'minimax',
    arch: 'sparse',
    released: '2026-10',
    configUrl: hf('MiniMaxAI/MiniMax-M3.1-Flash'),
    layers: 60,
    hidden: 6144,
    attention: { parts: ['block-sparse', 'gqa'], heads: 64, kvHeads: 4, headDim: 128, indexBlocks: 16, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 128, activeExperts: 4, sharedExperts: 1, denseLayers: 3 },
    rope: { theta: '10,000,000', dims: '每头 128 维里转 64 维（rotary_dim）' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'vit'],
    partNotes: {
      'block-sparse': '60 层均按块选择。固定版 Transformers 中，4 个索引头分别逐键打分，每 128 个物理位置取最大值。每头至多选 16 块；有效当前块优先，占用一个名额。',
      'gqa': '64 个查询头共享 4 组 KV，每头 128 维。各索引头的分块选择不能解释成全模型共用一份位置清单。',
      'moe': '前 3 层用稠密 FFN，之后每层 128 个路由专家选 4 个，另有 1 个共享专家。激活采用带截断的 swigluoai 变体。',
      'rope': '每头 128 维中的 64 维参与旋转，旋转基数为 10,000,000。',
      'residual': '主干保留残差旁路。图只说明相加关系，不展开归一化。',
      'rmsnorm': '配置启用 Gemma 风格归一化，比例参数的表示方式与普通 RMSNorm 有别。',
      'qk-norm': '主注意力按头归一化 Q、K；索引器的 Q、K 另行投影、归一化和旋转。',
      'vit': '视觉编码器 32 层、宽 1280，空间图像块边长 14 像素。',
    },
    distinction: '按 128 个位置分块，每个索引头至多选 16 块，局部块也计入预算。',
    highlight: '60 层都是 GQA，再按块稀疏：前文每 128 个 token 分一块，每个索引头至多选 16 个有效块。和 DSA 按 token 挑不同，挑出来的是成块连续的前文。省的是计算，每层仍存全部前文的 K、V。按 README，总参数约 428B，每个 token 用 23B。',
  },
  {
    id: 'mimo-v2.6-pro',
    name: 'MiMo-V2.6-Pro',
    family: 'xiaomi',
    arch: 'window',
    released: '2026-09',
    configUrl: hf('XiaomiMiMo/MiMo-V2.6-Pro-RL'),
    layers: 70,
    hidden: 6144,
    attention: { parts: ['swa', 'gqa', 'attention-sink'], heads: 128, kvHeads: 8, headDim: 192, slidingWindow: 128 },
    ffn: { parts: ['moe'], experts: 384, activeExperts: 8, sharedExperts: 0, denseLayers: 1 },
    partNotes: {
      swa: '70 层里 60 层只看最近 128 个 token（hybrid_layer_pattern 里是 1 的层），另 10 层看全部前文，间隔是 7 或 8 层',
      gqa: '128 个 query 头共用 8 组 KV；每头 q、k 192 维，v 128 维（v_head_dim）。窗口层和全局层头数一样',
      'attention-sink': '只有窗口层带 sink（add_swa_attention_sink_bias），全局层没有',
      moe: '384 个专家，每个 token 用 8 个，没有共享专家；第 1 层是稠密 FFN。插图是 8 选 2 的示意',
      vit: 'config 有 vision_config（28 层），另有音频编码器（audio_config）',
    },
    rope: { theta: '全局层 10,000,000，窗口层 10,000（swa_rope_theta）', dims: '每头 192 维里转约 1/3（partial_rotary_factor 0.334）；config 只有这一个比例' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'vit'],
    distinction: '60 层只看最近 128 个位置，另有 10 层读取全局上下文。',
    highlight: '窗口只有 128 个 token，窗口层和全局层 6:1，sink 只加在窗口层。70 层里只有 10 个全局层的 KV 随长度增长。和 gpt-oss（窗口 128，1:1）、Gemma 4（窗口 1024，5:1）放在一起，能看出窗口长短和全局层比例怎么取舍。',
  },
  {
    id: 'glm-5.3',
    name: 'GLM-5.3',
    family: 'zhipu',
    arch: 'sparse',
    released: '2026-08',
    configUrl: hf('zai-org/GLM-5.3'),
    layers: 78,
    hidden: 6144,
    attention: { parts: ['dsa', 'mla'], heads: 64, kvHeads: 64, kvLoraRank: 512, ropeDim: 64, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 256, activeExperts: 8, sharedExperts: 1, denseLayers: 3 },
    partNotes: {
      dsa: '78 层都是 MLA 上的 DSA，每个 query 挑 2048 个。indexer_types 里 21 层自己算索引，57 层用别层挑好的结果；前 3 层都自己算，之后每 4 层 1 层',
      mla: '每层缓存 512 维压缩向量 + 64 维 RoPE 的 k；每头 q、k 256 维，v 256 维',
      mtp: 'config 有 1 个 MTP 模块（num_nextn_predict_layers）',
    },
    rope: { theta: '8,000,000', dims: '单独的 64 维（qk_rope_head_dim）' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'mtp'],
    distinction: '全部采用稀疏注意力，其中 21 层独立选取索引，57 层复用选择结果。',
    highlight: '和 GLM-5.3-Flash 结构完全不同：没有线性注意力，78 层都是 MLA + DSA。57 层不自己算索引，借别层挑好的 2048 个位置，省掉大部分索引器的计算。',
  },
  {
    id: 'step-5-preview',
    name: 'Step-5-Preview',
    family: 'stepfun',
    // Classed as 'window': 69 of the 92 layers see only the most recent 512 tokens and stop growing once full; compressed sparse attention is added only to the 23 global layers,
    // which per the config still store full GQA KV, so the saving is in compute. Judged by how prior context is handled, the core is window + global.
    arch: 'window',
    released: '2026-09',
    configUrl: hf('stepfun-ai/Step-5-Preview'),
    layers: 92,
    hidden: 4096,
    attention: { parts: ['swa', 'csa', 'gqa', 'attention-sink'], heads: 64, kvHeads: 4, headDim: 192, slidingWindow: 512, indexTopk: 512 },
    ffn: { parts: ['moe'], experts: 352, activeExperts: 8, sharedExperts: 1, denseLayers: 3 },
    partNotes: {
      csa: '23 个全局层上加了压缩稀疏（sparse_config：compression_method = csa_block_compress，attention_impl = sparse_gqa，topk 512）。索引器有 16 个 query 头、1 个 key 头。压缩怎么分块、topk 数的是条目还是 token，config 没写清，这里不展开',
      gqa: '64 个 query 头共用 4 组 KV（num_attention_groups），每个头 192 维；窗口层和全局层一样',
      'attention-sink': '每个头的输出乘一个门（use_head_wise_attn_gate）',
      moe: '352 个专家，每个 token 用 8 个，另有共享专家（share_expert_dim 1536）；moe_layer_list 是第 3–90 层（从 0 数），所以前 3 层和最后 1 层是稠密 FFN。插图是 8 选 2 的示意',
      mtp: 'config 有 3 个 MTP 模块（num_nextn_predict_layers），layer_types 的最后 3 项就是它们',
      vit: 'config 有 vision_config，47 层',
    },
    rope: { theta: '窗口层 10,000，全局层 10,000,000', dims: '窗口层整头 192 维都转；全局层转 1/3（partial_rotary_factors）' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'mtp', 'vit'],
    distinction: '每 3 层滑动窗口后接 1 层压缩稀疏 GQA，后者从压缩条目中筛选。',
    highlight: '每 4 层里 3 层只看最近 512 个 token，1 层看全部前文；全局层上再做压缩稀疏，每个 query 只挑一部分来算。没有用 MLA，每个头 192 维，64 个 query 头共用 4 组 KV。',
  },
  {
    id: 'hy4',
    name: 'Hy4',
    family: 'tencent',
    arch: 'sparse',
    released: '2026-10',
    configUrl: hf('tencent/Hy4'),
    layers: 78,
    hidden: 6144,
    attention: { parts: ['dsa', 'mla', 'attention-sink'], heads: 64, kvHeads: 8, kvLoraRank: 512, ropeDim: 64, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 256, activeExperts: 8, sharedExperts: 1, denseLayers: 1 },
    residual: { streams: 4, name: 'Hyper-Connections' },
    partNotes: {
      dsa: '78 层都是 MLA 上的 DSA（layer_types 是 deepseek_sparse_attention），每个 query 挑 2048 个；21 层自己算索引，57 层用别层的结果',
      mla: '每层缓存 512 维压缩向量 + 64 维 RoPE 的 k；每头 q、k 256 维。config 另写了 num_key_value_heads = 8，在 MLA 里怎么用，config 没写明',
      'attention-sink': 'MLA 的输出逐元素乘一个门（gated_mla，gating_type = elementwise），另有可学习的 sink（learnable_sink）',
      'hyper-connections': '残差流加宽成 4 条（hc_mult = 4）；config 还有 enable_ihc，具体做法 config 没写明',
      mtp: '没有 MTP 模块（num_nextn_predict_layers = 0），换成 5 层的 DFly2 草稿模型（dfly_num_hidden_layers），读第 62、66、70、74、78 层（dfly_target_kv_layers）。插图是 V3 的 MTP',
      moe: '256 个专家，每个 token 用 8 个，另有 1 个共享专家；第 1 层是稠密 FFN。插图是 8 选 2 的示意',
      vit: 'config 有 vision_config，40 层',
    },
    rope: { theta: '10,000,000', dims: '单独的 64 维，按 mrope_section [12, 10, 10] 分给时间、高、宽（mRoPE）' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'hyper-connections', 'vit'],
    related: ['mtp'],
    cardLabel: { mtp: 'DFly2 草稿模型' },
    distinction: '稀疏注意力在 MLA 输出端逐元素门控，残差流分为 4 路。',
    highlight: '组件都是站里已有的：MLA + DSA、输出门、sink、4 路残差流、mRoPE。78 层、6144 维、21 层自己算索引 57 层共用，这几个数和 GLM-5.3 一样。按 README，总参数 770B，每个 token 用 49B。',
  },
  {
    id: 'ernie-5.5-flash-preview',
    name: 'ERNIE 5.5 Flash Preview',
    short: 'ERNIE 5.5 Flash',
    family: 'baidu',
    arch: 'sparse',
    released: '2026-11',
    configUrl: hf('baidu/ERNIE-5.5-Flash-Preview'),
    layers: 43,
    hidden: 4096,
    attention: { parts: ['hca', 'dsa', 'mla', 'swa', 'mqa', 'attention-sink'], heads: 64, kvHeads: 1, headDim: 512, ropeDim: 64, slidingWindow: 128, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 512, activeExperts: 10, sharedExperts: 1, denseLayers: 1 },
    residual: { streams: 4, name: 'mHC' },
    partNotes: {
      hca: '37 层远处每 128 个 token 压成 1 条，全部参与计算（compress_ratios = 128），和 DeepSeek V4 的 HCA 一样',
      dsa: '每 7 层有 1 层（共 6 层）compress_ratios 是 -2。百度的推理实现走 MLA + DSA：每个 query 选 2048 个位置，再合并近处窗口',
      mla: '6 个 DSA 层用 MLA：512 维压缩向量（hybrid_mla_kv_lora_rank）+ 64 维 RoPE 的 k',
      swa: '两种层都看最近 128 个 token。HCA 有单独的窗口缓存，MLA + DSA 把近处位置合并进索引，再从同一份 MLA 缓存读取',
      mqa: '压缩层 64 个 query 头共用 1 条 512 维的条目（num_key_value_heads 1，head_dim 512），同 DeepSeek V4',
      'attention-sink': '有 sink（add_full_attention_sink_bias），输出乘 sigmoid 门（use_gated_attn）',
      'hyper-connections': '残差流加宽成 4 条（hc_mult = 4），混合矩阵用 Sinkhorn 约束（hc_sinkhorn_iters 20），即 mHC',
      mtp: '没有 MTP 模块（num_nextn_predict_layers = 0），换成 DSpark 草稿：读第 41–43 层（dspark_target_layer_ids，从 0 数是 40–42）。插图是 V3 的 MTP',
      moe: '512 个专家，每个 token 用 10 个，另有 1 个共享专家；路由专家先把 4096 维降到 2048 维再算（LatentMoE，moe_latent_size），激活是 SiTU。插图是 8 选 2 的示意',
      yarn: '官方模型卡：基础模型的训练上下文最高 128K，Preview 在中期训练中扩展到 1M。config 的 YaRN 写 original_max_position_embeddings 65536、factor 16，这是 RoPE 缩放的参考长度，不等于预训练上下文',
      'qk-norm': '每个头单独做归一化（qk_norm_type = per_head）',
    },
    rope: { theta: '8,000,000（rope_theta）；压缩层 160,000（compress_rope_theta）', dims: '64 维（qk_rope_head_dim）' },
    position: ['rope', 'yarn'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'hyper-connections'],
    related: ['mtp'],
    cardLabel: { mtp: 'DSpark 草稿' },
    distinction: '37 层 HCA 每 128 个位置压成一条，其余 6 层使用稀疏选择。',
    highlight: '37 个 HCA 层把远处每 128 个 token 压成一条 512 维向量，由 64 个 query 头共用。另有 6 个 MLA + DSA 层从压缩缓存中选取位置。模型使用 4 路残差流（mHC）和 DSpark 草稿。官方模型卡披露总参数 280B，每个 token 激活 14B。',
  },
  {
    id: 'amazon-ergo',
    featured: 4,
    name: 'Amazon Ergo',
    short: 'Ergo',
    family: 'amazon',
    arch: 'window',
    released: '2026-11',
    configUrl: hf('Amazon-FMR/Ergo'),
    layers: 64,
    hidden: 8192,
    // The config has no layer_types. transformers' ErgoConfig derives them from (layer index + 1) % global_attention_every_n_layers:
    // a nonzero remainder means a 512-token window layer (48 layers), zero means a global layer (16 layers).
    attention: { parts: ['swa', 'gqa'], heads: 64, kvHeads: 8, headDim: 128, slidingWindow: 512 },
    ffn: { parts: ['moe'], experts: 256, activeExperts: 8, sharedExperts: 1, denseLayers: 1 },
    partNotes: {
      residual: 'ErgoResidualGate 对子层输出和旁路逐维加权，并非图中的恒等旁路。两个系数也不是简单的互补概率。',
      swa: '64 层里 48 层只看最近 512 个 token（local_attention_window），每 4 层的第 4 层看全部前文',
      gqa: '64 个 q 头配 8 组 KV，每头 128 维；窗口层和全局层都是 GQA，没有 MLA、没有压缩',
      'qk-norm': '每个 q、k 头各做一次 RMSNorm（transformers 的 ErgoAttention：q_norm、k_norm）',
      rope: '只有窗口层转 RoPE，每头 128 维全部旋转',
      nope: '全局层不加位置编码：ErgoConfig 把 rope_parameters 的 full_attention 设成 None。全局层仍能读到窗口层写入的位置信息',
      moe: '256 个专家选 8 个，另有 1 个共享专家（每个 token 都过，中间层 8192 维）；第 1 层是稠密 FFN，中间层 32768 维。每个专家只有升维、降维两个矩阵，激活是 ReLU²，没有 SwiGLU 那样的门。路由用 sigmoid 打分加一个偏置项挑选，不用辅助损失（ErgoTopkRouter 的 e_score_correction_bias，同 DeepSeek 的做法）',
      rmsnorm: '每个专家的输出再单独做一次 RMSNorm（config 的 moe_expert_output_rms_norm）',
    },
    ropeOnly: '仅窗口层',
    rope: { theta: '1,000,000', dims: '每头 128 维全部旋转' },
    position: ['rope', 'nope'],
    extras: ['residual', 'rmsnorm', 'qk-norm'],
    distinction: '64 层都用 GQA。每 4 层中，前 3 层只看最近 512 个位置，第 4 层看全部前文。',
    highlight: 'GQA + 滑动窗口 3:1、256 选 8 的 MoE、aux-loss-free 路由，这些组件都是前几代就有的。三处不常见：全局层不加任何位置编码（位置只由窗口层提供）；专家的激活是不带门的 ReLU²，不是 SwiGLU；每个专家的输出单独做一次 RMSNorm。按模型卡，总参数 1.1T、每个 token 用 55B，原生 1M 上下文，放出的权重是 MXFP4，发布日 2026-12-01。',
  },
];

export const modelById = Object.fromEntries(models.map((m) => [m.id, m]));

// Grouped by how prior context is handled: the overview page, the sidebar and the home-page model search results all use this order
export const archGroups: { id: Model['arch']; title: string; note: string }[] = [
  { id: 'full', title: '全注意力', note: '每层每个词都看全部前文。MLA 压的是每个词存多少数，看的仍是全部前文' },
  { id: 'window', title: '滑动窗口 + 全局', note: '局部窗口与全局注意力分层使用' },
  { id: 'sparse', title: '稀疏或压缩', note: '选择部分位置或块，或将多处前文压成一条再读取' },
  { id: 'linear', title: '线性注意力混合', note: '大部分层把前文累加进一个固定大小的状态，不存 KV，计算量随长度线性增长；少数层仍存 KV' },
];

export const familyName: Record<Model['family'], string> = {
  deepseek: 'DeepSeek', qwen: 'Qwen', kimi: 'Kimi', zhipu: '智谱', thinkingmachines: 'Thinking Machines', openai: 'OpenAI', google: 'Google',
  mistral: 'Mistral', nvidia: 'NVIDIA', minimax: 'MiniMax', xiaomi: '小米', stepfun: '阶跃星辰', tencent: '腾讯', baidu: '百度', amazon: 'Amazon',
};

// Filtering before sorting keeps the archive and the previous/next sequence untouched.
export function featuredModels(pool: readonly Model[] = models): Model[] {
  const seen = new Set<number>();
  return pool.filter((m): m is Model & { featured: number } => {
    if (m.featured === undefined) return false;
    if (!Number.isSafeInteger(m.featured) || m.featured <= 0 || seen.has(m.featured))
      throw new Error(`Invalid or duplicate featured position for ${m.id}: ${m.featured}`);
    seen.add(m.featured);
    return true;
  }).sort((a, b) => a.featured - b.featured);
}

// Rationale for the featured list · 2026-12-16 · local editorial proposal, not release approval.
// One official HF repo per row (30-day downloads / likes / trendingScore); AA Intelligence Index,
// open weights only, rounded as displayed, mode where applicable. A dash is missing, not zero.
// Dates, revisions, implementation checks, usage reports and candidates: docs/review/model-selection.md.
// Order is a reading aid, not a weighted score. Dates contextualize a change; they do not force rotation.
// Was→now  Archive name            DL/30d   Likes  Trend   AA / mode     Editorial reason
//  1→1     Qwen4-35B-A3B           331870    9991   1730   25 Xhigh     Active use; block selection alongside recurrent layers.
//  3→2     DeepSeek-V4.1-Flash     441533    5054     62    —            Contrast selecting blocks with sharing KV and reindexing. Original repo only.
//  2→3     Kimi K3.1 Pro           168382    2285    109   47           Strong evaluation; compare gated sparse attention and latent experts.
//  6→4     Amazon Ergo              58692    3278    186   38           Window/global baseline before the next model's repeated layers.
//  +→5     Inkling 2 Mini          499565    4522    203   20           Reused weights, separate per-pass caches; not a size variant of Small.
//  4→6     GLM-5.3-Flash          4282729    3324     44   28 Max       Widely downloaded hybrid; contrast KDA and unrotated MLA.
//  5→7     Qwen3.8-27B            3544406   21552     71    —            Dense control for Qwen4, not another MoE size.
//  7→8     MiniMax-M3.1-Flash      137445     595     11   29           Block selection in every layer; different granularity from Qwen4.
// No removals. Separate candidates, not aliases or new archive pages:
//          V4.1-Flash-1017        489715    6010    129    —            Do not carry forward a historical AA score.
//          V4.1-Flash-1214         22018    2952   2545   41 Max       Same config and reference model.py, different release.
//
// Historical rationale, superseded. In particular the 2026-12-10 DeepSeek row used 1017
// metrics, NOT the original model linked by the archive. Never transfer them to that entry.
//
// Two measurement bases, both captured on 2026-12-10:
//   Used a lot: downloads over the last 30 days, likes and trending score of the official Hugging Face repos (api/models?sort=trendingScore).
//               Third-party GGUF, quantized and abliterated repos are for reference only and do not count toward the ranking.
//   Tests well: the Artificial Analysis Intelligence Index (https://artificialanalysis.ai/leaderboards/models),
//               open-weight tier. Higher scorers on the leaderboard, MiniMax-M4 (47), Qwen4-Max (43), GLM-5.4 (42) and Step 5 (40),
//               are API-only with no weights on Hugging Face, so this site leaves them out. The newest language model among MiniMaxAI's 24 repos is M3.1-Flash;
//               the newest under zai-org is GLM-5.3 from 2026-08-25 (GLM-5.4 appears only in z.ai's API docs, model code glm-5.4, with no mention of weights).
//
//  # Model               Downloads/30d   Likes  Trending  AA score   Why it is on the list
//  1 Qwen4-35B-A3B             185,717   7,561     6,242        25   #1 trending, far ahead of #2 (third-party GGUFs add about 19.66 million more downloads)
//  2 Kimi K3.1 Pro             147,459   1,993         —        47   highest AA score among open-weight models
//  3 DeepSeek-V4.1-Flash       523,386   5,650         —        32   near the top in both downloads and likes; downloads and score are for the 1017 release
//  4 GLM-5.3-Flash           5,443,556   3,248         —        28   most downloads on the list
//  5 Qwen3.8-27B             4,257,099  21,294         —         —   most likes on the list; AA has no entry for this model
//  6 Amazon Ergo                35,188   2,892       739        38   #2 AA score among open-weight models; released 2026-12-01
//  7 MiniMax-M3.1-Flash        134,546     580         —        29   MiniMax's newest open-weight model; scores above #1 and #4
//
// Rotated out this round (all still in the “全部模型” panel):
//   gpt-oss-120b (1,908,307 downloads, but AA only 4), DeepSeek-V4-Pro (AA 23, 202,202 downloads),
//   GLM-5.3 (615,856 downloads, fewer than the Flash of the same generation), Gemma 4 31B (AA 4, released 2026-03).
// High enough score but little used, so left out: Tencent Hy4 (AA 35, #3 among open-weight models, 9,740 downloads).
// Next candidates (not yet on the site): Ling-3.2-flash (AA 33), Inkling 2 Small (AA 31, 217,692 downloads).

// Where this model departs from the generic drawing of a given component. Used by model-page cards, the home-page architecture diagram's hover text and the component page's “采用的模型” list.
// Hand-written partNotes come first; otherwise a sentence is assembled from config numbers. If none can be assembled, return undefined and the caller shows the component's generic question.
export function partNote(m: Model, partId: string, layers: string[] = []): string | undefined {
  const n = m.partNotes?.[partId];
  if (n) return n;
  const a = m.attention, kv = a.kvHeads, usesRope = m.position.includes('rope');
  const count = (k: string) => layers.filter((l) => l === k).length;
  const mixed = new Set(layers).size > 1;
  switch (partId) {
    case 'gqa': return `${a.heads} 个 query 头共用 ${kv} 组 KV${a.headDim ? `，每个头 ${a.headDim} 维` : ''}${mixed ? `，${count('gqa')} 层` : ''}`;
    case 'mqa': return `${a.heads} 个 query 头共用 1 组 KV`;
    case 'mla': return `KV 压成 ${a.kvLoraRank} 维${usesRope ? `，另留 ${a.ropeDim} 维给 RoPE` : '，这些层不加位置编码'}${mixed ? `，${count('mla') || count('dsa')} 层` : ''}`;
    case 'dsa': return `索引器给每个历史 token 打分，每个 query 至多选 ${a.indexTopk} 个可见位置${a.indexDim ? `；索引器每个 token 另存一个 ${a.indexDim} 维的 key` : ''}`;
    case 'csa': return `远处每 4 个 token 存 1 条（每条由相邻 8 个 token 合成，前后重叠一半），再从可见条目中至多选 ${a.indexTopk} 条，${count('csa')} 层`;
    case 'hca': return `远处每 128 个 token 压成 1 条，全部参与计算，${count('hca')} 层`;
    case 'swa': return m.arch === 'sparse' ? `每层都有 ${a.slidingWindow} 个 token 的窗口看近处${count('swa') > 0 ? `；其中 ${count('swa')} 层只有窗口` : ''}` : `${count('swa')} 层只看最近 ${a.slidingWindow} 个 token`;
    case 'gated-deltanet': case 'kda': return `${count(partId)} 层，不存 KV，只存固定大小的状态`;
    case 'moe': return `${m.ffn.experts} 个专家，每个 token 用 ${m.ffn.activeExperts} 个${m.ffn.sharedExperts ? `，另有 ${m.ffn.sharedExperts} 个共享专家` : ''}${m.ffn.denseLayers ? `；前 ${m.ffn.denseLayers} 层是稠密 FFN` : ''}。插图是 8 选 2 的示意`;
    case 'nope': return m.position.length === 0 ? '不旋转 q、k；config 里只有 d_rel、rel_extent 这类相对位置字段，按两个词相隔多远给分数加偏置' : 'MLA 层不加位置编码，位置信息由 KDA 层负责';
    case 'rope': return m.rope ? `${m.ropeOnly ? `${m.ropeOnly}；` : ''}rope_theta ${m.rope.theta}${m.rope.dims ? `，${m.rope.dims}` : ''}` : m.ropeOnly ? `RoPE ${m.ropeOnly}` : undefined;
  }
  return undefined;
}
