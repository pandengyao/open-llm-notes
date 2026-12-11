// Architecture data for popular models. Every number comes from the config.json each model publishes on Hugging Face (fetched 2026-11-24 and 11-25);
// the model list is chosen by Hugging Face trending rank and downloads.
// Every entry carries a configUrl; when editing, check against the original file.
// Which attention each layer uses is derived from config.json by scripts/fetch_layer_patterns.py and stored in layer-patterns.json.
// Components (parts) use the ids from src/data/parts.ts. The model–component relation is written only once, here;
// the “哪些模型用了它” (which models use it) list on component pages is generated in reverse at build time.

export interface Model {
  id: string;
  name: string;
  short?: string;           // name on the picker button, set only when the full name is too long; defaults to name
  // The featured list shown outside the picker; the number is the display order. Only open-weight models (config.json downloadable from Hugging Face) qualify,
  // chosen on two criteria, “used a lot” and “tests well”, not by release date. The measurement basis and capture date of each are under “Rationale for the featured list” at the end of this file.
  // Before changing the lineup, run `python3 -I scripts/check-new-models.py` to check for missed new models, then edit here.
  // All others are in the “全部模型” (all models) panel, where each group is sorted by release date, newest first
  featured?: number;
  blocksNote?: string;      // note shown below the parameter cells and layer strip when there are blocks beyond the layer count that don't process prior context
  cardLabel?: Record<string, string>; // used when the model-page card title differs from the component name (e.g. Mamba-2 borrows the Gated DeltaNet card)
  // Components the model does not use: it uses a similar mechanism and borrows the component page for comparison (Mamba-2 → Gated DeltaNet, DFly2 draft → MTP).
  // Components listed here do not count as “used”: the component page's “哪些模型用了它” list omits this model. Do not repeat them in parts / extras.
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
    indexTopk?: number;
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
  // one sentence on the most noteworthy part of this model's architecture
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
    highlight: '128 个 query 头共用 1 条 512 维的压缩条目（K、V 是同一条，相当于 MQA）。每层都用 128 个 token 的滑动窗口看近处；远处 30 层每 4 个 token 压成 1 条再挑 1024 条（CSA），31 层每 128 个压成 1 条全看（HCA：前两层都是，之后和 CSA 交替）。按 V4 预览版技术报告，1M 上下文时单 token 计算量是 V3.2 的 27%，KV cache 是 10%。报告把原因归于压缩注意力和低精度存储。',
  },
  {
    id: 'deepseek-v4.1-flash',
    featured: 3,
    name: 'DeepSeek-V4.1-Flash',
    family: 'deepseek',
    arch: 'sparse',
    released: '2026-09',
    configUrl: hf('deepseek-ai/DeepSeek-V4.1-Flash'),
    layers: 40,
    hidden: 5120,
    attention: { parts: ['csa', 'swa', 'mqa', 'attention-sink'], heads: 64, kvHeads: 1, headDim: 512, ropeDim: 64, slidingWindow: 128, indexTopk: 512, indexDim: 128 },
    ffn: { parts: ['moe', 'ngram-embedding'], experts: 384, activeExperts: 6, sharedExperts: 1 },
    residual: { streams: 4, name: 'mHC' },
    partNotes: { 'attention-sink': '每个头有一个可学习的 sink', 'hyper-connections': '4 条残差流（Single-Pass mHC），混合方式按 README', 'ngram-embedding': 'Engram：196B 参数放在查找表里，放在第 2、15 层（config 的 engram_layer_ids = [1, 14]，从 0 数）', csa: 'CSA2：编码器 2 个 token 压成 1 条，解码器不压缩；第 3、9、15、21 层自己算 KV 和索引（Full），第 25、29、33、37 层借 KV、自己挑（Reindex），30 层都借（Reuse），第 1、2 层只有窗口。每个 query 挑 512 条', mqa: '64 个 q 头共用 1 条 512 维的条目，K 和 V 是同一条；每头另有 sink', mtp: '没有 V3 那种 MTP 模块，换成了 DSpark：读最后三层（第 38–40 层）的表示起草 token（据 config 和 README）。插图是 V3 的 MTP', vit: 'README 写明带视觉编码器', moe: '384 个专家选 6 个，另有 1 个共享专家。插图是 8 选 2 的示意', yarn: '原生 64K，用 YaRN 拉长 16 倍到 1M' },
    rope: { theta: '第 1、2 层（只有窗口）10,000，第 3–40 层 160,000（compress_rope_theta）', dims: '每头 512 维里的最后 64 维' },
    position: ['rope', 'yarn'],
    extras: ['residual', 'rmsnorm', 'mtp', 'vit', 'hyper-connections'],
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
    highlight: '稠密模型，滑动窗口和全局注意力 5:1，全局层的 K 和 V 共用一个投影。输入表和输出头共用一张（tie_word_embeddings）。',
  },
  {
    id: 'inkling-2-mini',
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
    partNotes: { 'attention-sink': '每层有门（权重 attn.gate_attn）和 sink（attn_sink_proj），据权重名推断', rmsnorm: '残差也有改动：config 里有 n_layers_per_attn_res_block = 6（Attention Residuals），这里没画', mtp: 'config 里有 3 层的 MTP（mtp_config）', vit: 'README 写明带视觉编码器', swa: '24 层里 20 层只看最近 1024 个 token', gqa: '第 6、12、18、24 层看全部前文，24 个 q 头配 8 组 KV', moe: '128 个专家选 8 个，没有共享专家。插图是 8 选 2 的示意' },
    position: [],
    extras: ['residual', 'rmsnorm', 'mtp', 'vit'],
    highlight: '只存 24 层权重，中间第 7 到 18 层要跑 3 遍，每个 token 算 48 层（README）：循环层只存一套权重，计算时仍会重复执行。总参数 26.4B，每个 token 用 3.4B；中间那 12 层跑 3 遍，按 README 等效激活参数是 5.4B。不用 RoPE，config 里只有相对位置的字段（d_rel、rel_extent）。2026-11-25 时 Hugging Face 趋势第 1。',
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
    attention: { parts: ['gated-deltanet', 'dsa', 'gqa', 'attention-sink'], heads: 16, kvHeads: 2, headDim: 256, ropeDim: 64, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe', 'ngram-embedding'], experts: 256, activeExperts: 8, sharedExperts: 1 },
    residual: { streams: 4, name: 'Gated Residual' },
    partNotes: {
      'gated-deltanet': '30 层线性注意力：16 个 key 头、32 个 value 头，每头 128 维，状态大小不随上下文变长',
      dsa: '10 层是 QSA（Qwen Sparse Attention）：索引器每 4 个 token 压成一块（indexer_compress_ratio），挑出 512 块共 2048 个 token（indexer_budget）。索引器自己是 MQA：4 个 query 头配 1 个 key 头，每头 128 维',
      gqa: 'QSA 层里仍是 GQA：16 个 q 头配 2 组 KV，每头 256 维',
      'attention-sink': 'QSA 层没有 sink，但输出要乘一个 sigmoid 门：q_proj 一次投出 2 倍宽度，一半当 query，一半当门（transformers 的 Qwen4MoeTextAttention）',
      'qk-norm': 'QSA 层对每个 q、k 头各做一次 RMSNorm；索引器的 q、k 也各做一次',
      moe: '每层 256 个专家选 8 个，另有 1 个共享专家，专家中间层只有 512 维。插图是 8 选 2 的示意',
      'ngram-embedding': '按模型卡，1000 万条二元和三元组的查表放在第 2 层（config 的 ple_layer_ids = [2]），约 20B 参数，不增加每个 token 的计算量',
      'hyper-connections': 'Gated Residual：4 条残差流，瓶颈秩 256（config 的 hc_count、hc_lowrank）',
      mtp: '1 层 MTP，约 2B 参数，按模型卡是多步训练出来的（2026-12-07 单独更新过这个模块，主干权重没动）',
      vit: 'config 有 vision_config：27 层、1152 维、块 16、相邻 2×2 合并成 1 个 token',
      rope: 'mRoPE：每头 256 维里只转 64 维（partial_rotary_factor 0.25），按 11 / 11 / 10 分给时间、高、宽，且交错排列（mrope_interleaved）',
    },
    ropeOnly: '仅 QSA 层，转 1/4 的维度',
    rope: { theta: '10,000,000', dims: '旋转的 64 维按 11 / 11 / 10 分给时间、高、宽（mRoPE）' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'mtp', 'hyper-connections', 'vit'],
    highlight: '和 Qwen3.8-Flash-Next 同一套架构，参数小了一个量级：每 4 层里 3 层 Gated DeltaNet、1 层 QSA，4 条门控残差流，256 选 8 的 MoE。按模型卡，主干 35B、每个 token 只用 3B，另有 20B 的 n-gram 查表和 2B 的 MTP，原生 1M 上下文。2026-12-10 时是 Hugging Face 趋势第 1。',
  },
  {
    id: 'qwen3.8-27b',
    featured: 5,
    name: 'Qwen3.8-27B',
    family: 'qwen',
    arch: 'linear',
    released: '2026-08',
    configUrl: hf('Qwen/Qwen3.8-27B'),
    layers: 64,
    hidden: 5120,
    attention: { parts: ['gated-deltanet', 'gqa', 'attention-sink'], heads: 24, kvHeads: 4, headDim: 256 },
    ffn: { parts: ['swiglu'] },
    partNotes: { vit: 'README 写明是带视觉编码器的模型（config 有 vision_config，27 层）', 'attention-sink': 'GQA 层的输出乘一个门（Gated Attention，config 的 attn_output_gate）', gqa: '64 层里只有 16 层是标准注意力，24 个 q 头配 4 组 KV；这些层的输出还要乘一个 sigmoid 门（config 的 attn_output_gate）', 'gated-deltanet': '48 层线性注意力：16 个 key 头、48 个 value 头，每头 128 维，状态大小不随上下文变长' },
    ropeOnly: '仅 GQA 层，转 1/4 的维度',
    rope: { theta: '10,000,000', dims: '旋转的维度按 11 / 11 / 10 分给时间、高、宽（mRoPE）' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'mtp', 'vit'],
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
    attention: { parts: ['gated-deltanet', 'dsa', 'gqa', 'attention-sink'], heads: 24, kvHeads: 2, headDim: 256 },
    ffn: { parts: ['moe', 'ngram-embedding'], experts: 512, activeExperts: 10, sharedExperts: 1 },
    residual: { streams: 4, name: 'Gated Residual' },
    partNotes: { vit: 'README 写明是带视觉编码器的模型（config 有 vision_config，27 层）', 'attention-sink': 'QSA 层的输出乘一个门（Gated Attention）', 'hyper-connections': 'Gated Residual：4 条残差流，没有混合矩阵，每条按自己的门读写（README）', 'ngram-embedding': '约 51B 参数的 n-gram 嵌入表，放在第 2 层（README；config 的 ple_layer_ids = [2]，从 1 数）', dsa: '12 层是 QSA（Qwen Sparse Attention）：每 4 个 token 一块打分，挑出 2048 个 token（README 的 Budget）', gqa: 'QSA 层里仍是 GQA：24 个 q 头配 2 组 KV', moe: '512 个专家选 10 个，另有 1 个共享专家。插图是 8 选 2 的示意' },
    ropeOnly: '仅 QSA 层，转 1/4 的维度',
    rope: { theta: '10,000,000', dims: '旋转的维度按 11 / 11 / 10 分给时间、高、宽（mRoPE）' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'mtp', 'hyper-connections', 'vit'],
    highlight: '和 Qwen3.8-27B 一样 3:1 混合线性注意力，但标准层换成了按块挑选的 QSA，残差流加宽成 4 路（Gated Residual），FFN 是 512 选 10 的 MoE。按 README，总参数 125B、每个 token 只用 6B，另有约 51B 放在 n-gram 嵌入表里查表。',
  },
  {
    id: 'glm-5.3-flash',
    featured: 4,
    name: 'GLM-5.3-Flash',
    family: 'zhipu',
    arch: 'linear',
    released: '2026-08',
    configUrl: hf('zai-org/GLM-5.3-Flash'),
    layers: 45,
    hidden: 4096,
    attention: { parts: ['kda', 'dsa', 'mla'], heads: 64, kvHeads: 64, kvLoraRank: 512, ropeDim: 0, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 288, activeExperts: 8, sharedExperts: 1, denseLayers: 3 },
    residual: { streams: 4, name: 'mHC' },
    partNotes: { vit: 'README 写明是原生多模态（config 有 vision_config，24 层）', 'hyper-connections': '残差流加宽成 4 条（README 写明用 mHC）', kda: '45 层里 34 层是线性注意力，结构同 Kimi 的 KDA（据 config：linear_attn_config.kda_layers）', dsa: '11 层是 MLA 上的 DSA，每 4 个 token 一组打分，共挑 2048 个', mla: '不加位置编码：config 里 qk_rope_head_dim = 0。每层主缓存是 512 维压缩向量，所在 DSA 层另存索引器的 key（本站按每 token 128 维算）', moe: '288 个专家选 8 个，另有 1 个共享专家；前 3 层是稠密 FFN。插图是 8 选 2 的示意' },
    position: ['nope'],
    extras: ['residual', 'rmsnorm', 'mtp', 'hyper-connections', 'vit'],
    highlight: 'GLM 系列第一次用混合注意力：每 4 层里 3 层 KDA、1 层 MLA + DSA，残差流加宽成 4 条（mHC）。MLA 层不带 RoPE，每层每 token 缓存 512 维压缩向量，另加 DSA 索引器的 128 维 key。',
  },
  {
    id: 'kimi-k3.1-pro',
    featured: 2,
    name: 'Kimi K3.1 Pro',
    family: 'kimi',
    arch: 'linear',
    released: '2026-11',
    configUrl: hf('moonshotai/Kimi-K3.1-Pro'),
    layers: 93,
    hidden: 7168,
    attention: { parts: ['kda', 'dsa', 'mla', 'attention-sink'], heads: 96, kvHeads: 96, kvLoraRank: 512, ropeDim: 64, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 896, activeExperts: 16, sharedExperts: 2, denseLayers: 1 },
    partNotes: { 'attention-sink': 'DSA 层的输出乘一个门（README 写 Gated DSA）', kda: '93 层里 69 层是 KDA，不存 KV，只存固定大小的状态', dsa: '24 层是建在 MLA 上的 DSA，每个 query 挑 2048 个；输出还乘一个门（README 写 Gated DSA）', mla: '缓存 512 维压缩向量 + 64 维单独的 k，这 64 维不旋转（config 的 mla_use_nope）', moe: '896 个专家选 16 个，另有 2 个共享专家；每个路由专家的输入从 7168 维降到 3584 维再算（README 的 Latent MoE，config 的 routed_expert_hidden_size），激活用 SiTU-GLU。插图是 8 选 2 的示意', vit: 'README 写明带视觉编码器', nope: 'KDA 按顺序一个词一个词更新状态，本身就带着先后，所以 MLA 层不再加位置编码', rmsnorm: '残差也有改动：config 里有 attn_res_block_size = 12（Attention Residuals），这里没画' },
    position: ['nope'],
    extras: ['residual', 'rmsnorm', 'vit'],
    highlight: '93 层里 69 层是线性注意力 KDA，不存 KV，只存固定大小的状态；另外 24 层是不加位置编码的 MLA，再用 DSA 每次只挑 2048 个前文来算。整个模型每个 token 只在这 24 层存 KV（每层 576 个数，另加 DSA 索引器的 128 维 key）。按 README 总参数 2.8T，每个 token 用 104B，原生 1M 上下文。',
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
    highlight: '108 个块里 48 个是 Mamba-2 状态空间层，12 个是注意力层，48 个只有 MoE。只有 12 个注意力层存 KV，每层只有 2 组；Mamba-2 层只存固定大小的状态，长度再长也不变。按名字，总参数 550B，每个 token 用 55B。',
  },
  {
    id: 'minimax-m3.1-flash',
    featured: 7,
    name: 'MiniMax-M3.1-Flash',
    family: 'minimax',
    arch: 'sparse',
    released: '2026-10',
    configUrl: hf('MiniMaxAI/MiniMax-M3.1-Flash'),
    layers: 60,
    hidden: 6144,
    attention: { parts: ['dsa', 'gqa'], heads: 64, kvHeads: 4, headDim: 128, indexTopk: 2048, indexDim: 128 },
    ffn: { parts: ['moe'], experts: 128, activeExperts: 4, sharedExperts: 1, denseLayers: 3 },
    partNotes: {
      dsa: '按块挑，不是 DSA 那样按 token 挑：前文每 128 个 token 一块（sparse_block_size），索引器给每块打分，每个 query 挑 16 块（sparse_topk_blocks），最多 2048 个 token。60 层都这样（sparse_attention_freq 全是 1）。config 另有 sparse_local_block = 1，推测是总带上最近的一块',
      gqa: '底下仍是 GQA：64 个 query 头共用 4 组 KV，每个头 128 维，只在挑中的块上算',
      moe: '128 个专家，每个 token 用 4 个，另有 1 个共享专家；前 3 层是稠密 FFN（moe_layer_freq 前 3 项是 0）。插图是 8 选 2 的示意',
      'qk-norm': '每个头单独做归一化（qk_norm_type = per_head）',
      vit: 'config 有 vision_config，32 层',
    },
    rope: { theta: '10,000,000', dims: '每头 128 维里转 64 维（rotary_dim）' },
    position: ['rope'],
    extras: ['residual', 'rmsnorm', 'qk-norm', 'vit'],
    highlight: '60 层都是 GQA，再按块稀疏：前文每 128 个 token 分一块，每个 query 只挑 16 块来算。和 DSA 按 token 挑不同，挑出来的是成块连续的前文。省的是计算，每层仍存全部前文的 K、V。按 README，总参数约 428B，每个 token 用 23B。',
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
    highlight: '37 个 HCA 层把远处每 128 个 token 压成一条 512 维向量，由 64 个 query 头共用。另有 6 个 MLA + DSA 层从压缩缓存中选取位置。模型使用 4 路残差流（mHC）和 DSpark 草稿。官方模型卡披露总参数 280B，每个 token 激活 14B。',
  },
  {
    id: 'amazon-ergo',
    featured: 6,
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
      swa: '64 层里 48 层只看最近 512 个 token（local_attention_window），每 4 层的第 4 层看全部前文',
      gqa: '64 个 q 头配 8 组 KV，每头 128 维；窗口层和全局层都是 GQA，没有 MLA、没有压缩',
      'qk-norm': '每个 q、k 头各做一次 RMSNorm（transformers 的 ErgoAttention：q_norm、k_norm）',
      rope: '只有窗口层转 RoPE，每头 128 维全部旋转',
      nope: '全局层不加位置编码：ErgoConfig 把 rope_parameters 的 full_attention 设成 None。位置信息全部来自窗口层',
      moe: '256 个专家选 8 个，另有 1 个共享专家（每个 token 都过，中间层 8192 维）；第 1 层是稠密 FFN，中间层 32768 维。每个专家只有升维、降维两个矩阵，激活是 ReLU²，没有 SwiGLU 那样的门。路由用 sigmoid 打分加一个偏置项挑选，不用辅助损失（ErgoTopkRouter 的 e_score_correction_bias，同 DeepSeek 的做法）。插图是 8 选 2 的示意',
      rmsnorm: '每个专家的输出再单独做一次 RMSNorm（config 的 moe_expert_output_rms_norm）',
    },
    ropeOnly: '仅窗口层',
    rope: { theta: '1,000,000', dims: '每头 128 维全部旋转' },
    position: ['rope', 'nope'],
    extras: ['residual', 'rmsnorm', 'qk-norm'],
    highlight: '结构上没有用新机制：GQA + 滑动窗口 3:1、256 选 8 的 MoE、aux-loss-free 路由，这些组件都是前几代就有的。三处不常见：全局层不加任何位置编码（位置只由窗口层提供）；专家的激活是不带门的 ReLU²，不是 SwiGLU；每个专家的输出单独做一次 RMSNorm。按模型卡，总参数 1.1T、每个 token 用 55B，原生 1M 上下文，放出的权重是 MXFP4，发布日 2026-12-01。',
  },
];

export const modelById = Object.fromEntries(models.map((m) => [m.id, m]));

// Grouped by how prior context is handled: the overview page, the sidebar and the home-page model buttons all use this order
export const archGroups: { id: Model['arch']; title: string; note: string }[] = [
  { id: 'full', title: '全注意力', note: '每层每个词都看全部前文。MLA 压的是每个词存多少数，看的仍是全部前文' },
  { id: 'window', title: '滑动窗口 + 全局', note: '大部分层只看最近一段，少数层看全部' },
  { id: 'sparse', title: '稀疏或压缩', note: '远处的前文只挑一部分来算（DSA），或者几个词压成一条再看（CSA、HCA）' },
  { id: 'linear', title: '线性注意力混合', note: '大部分层把前文累加进一个固定大小的状态，不存 KV，计算量随长度线性增长；少数层仍存 KV' },
];

export const familyName: Record<Model['family'], string> = {
  deepseek: 'DeepSeek', qwen: 'Qwen', kimi: 'Kimi', zhipu: '智谱', thinkingmachines: 'Thinking Machines', openai: 'OpenAI', google: 'Google',
  mistral: 'Mistral', nvidia: 'NVIDIA', minimax: 'MiniMax', xiaomi: '小米', stepfun: '阶跃星辰', tencent: '腾讯', baidu: '百度', amazon: 'Amazon',
};

// Rationale for the featured list (the seven featured models)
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

// Where this model departs from the generic drawing of a given component. Used by model-page cards, the home-page architecture diagram's hover text and the component page's “哪些模型用了它” list.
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
    case 'dsa': return `索引器给每个历史 token 打分，每个 query 只看得分最高的 ${a.indexTopk} 个${a.indexDim ? `；索引器每个 token 另存一个 ${a.indexDim} 维的 key` : ''}`;
    case 'csa': return `远处每 4 个 token 存 1 条（每条由相邻 8 个 token 合成，前后重叠一半），再挑得分最高的 ${a.indexTopk} 条，${count('csa')} 层`;
    case 'hca': return `远处每 128 个 token 压成 1 条，全部参与计算，${count('hca')} 层`;
    case 'swa': return m.arch === 'sparse' ? `每层都有 ${a.slidingWindow} 个 token 的窗口看近处${count('swa') > 0 ? `；另有 ${count('swa')} 层只有窗口` : ''}` : `${count('swa')} 层只看最近 ${a.slidingWindow} 个 token`;
    case 'gated-deltanet': case 'kda': return `${count(partId)} 层，不存 KV，只存固定大小的状态`;
    case 'moe': return `${m.ffn.experts} 个专家，每个 token 用 ${m.ffn.activeExperts} 个${m.ffn.sharedExperts ? `，另有 ${m.ffn.sharedExperts} 个共享专家` : ''}${m.ffn.denseLayers ? `；前 ${m.ffn.denseLayers} 层是稠密 FFN` : ''}。插图是 8 选 2 的示意`;
    case 'nope': return m.position.length === 0 ? '不旋转 q、k；config 里只有 d_rel、rel_extent 这类相对位置字段，按两个词相隔多远给分数加偏置' : 'MLA 层不加位置编码，位置信息由 KDA 层负责';
    case 'rope': return m.rope ? `${m.ropeOnly ? `${m.ropeOnly}；` : ''}rope_theta ${m.rope.theta}${m.rope.dims ? `，${m.rope.dims}` : ''}` : m.ropeOnly ? `RoPE ${m.ropeOnly}` : undefined;
  }
  return undefined;
}
