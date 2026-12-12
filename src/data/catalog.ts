// Component catalog: one row per “family”. Different solutions to the same problem share a row, ordered left to right roughly by when they appeared.
// The home page, section pages and the sidebar all take their grouping from here; pages never define their own.

export type Family = {
  id: string;
  title: string;
  icon: string;          // lucide icon name
  question: string;      // the question the whole family answers
  items: string[];       // component ids; this order is the display order
  // subsections within the row: id is stable (the sidebar saves its collapsed state under it); start is the subsection's first component.
  // component ids, not indices, so inserting components earlier in the list later won't shift the subsections
  sub?: { id: string; label: string; short?: string; start: string }[];
};

// Model structure: the parts a token passes through, in order, from input to output
export const structureFamilies: Family[] = [
  { id: 'input', title: '输入', icon: 'TextCursor', question: '文字和图片怎么变成模型能算的向量',
    items: ['tokenizer', 'embedding', 'vit'] },
  { id: 'position', title: '位置', icon: 'Compass', question: '模型怎么知道词的先后和相隔多远',
    items: ['rope', 'yarn', 'mrope', 'nope'] },
  { id: 'attention', title: '注意力', icon: 'Grid3x3', question: '每个词怎么从前文里取信息，又怎么让这一步更省',
    // 6 columns in two rows: row 1 is “基础 + KV 共享与压缩” (basics + KV sharing and compression), row 2 is “局部与稀疏注意力 + 线性注意力” (local and sparse attention + linear attention)
    items: ['attention', 'attention-scaling', 'attention-sink', 'mha', 'mqa', 'gqa', 'mla', 'swa', 'dsa', 'csa', 'hca', 'gated-deltanet', 'kda', 'mamba'],
    // Subsection labels: before the colon is the technical name (the sidebar shows only this half); after it is a plain-language phrase (catalog subsection titles show the full text)
    sub: [
      { id: 'basics', label: '基础', start: 'attention' },
      { id: 'kv-sharing', label: 'KV 共享与压缩：少存 K、V', short: 'KV 压缩', start: 'mqa' },
      { id: 'sparse', label: '局部、稀疏与压缩注意力：让参与计算的条目变少', short: '稀疏注意力', start: 'swa' },
      { id: 'linear', label: '线性注意力与状态空间：用固定大小的状态代替 KV cache', short: '线性注意力', start: 'gated-deltanet' },
    ] },
  { id: 'ffn', title: 'FFN', icon: 'Boxes', question: '每个位置上的加工：哪些要现算，哪些可以直接查表',
    items: ['swiglu', 'moe', 'moe-routing', 'ngram-embedding'] },
  { id: 'norm', title: '残差与归一化', icon: 'Layers', question: '几十层叠起来，为什么还训得动',
    items: ['residual', 'rmsnorm', 'hyper-connections', 'qk-norm'] },
  { id: 'output', title: '输出', icon: 'ChartNoAxesColumn', question: '最后一层的向量怎么变成下一个词',
    items: ['lm-head', 'sampling', 'mtp'] },
];

// Engineering: the parts a request passes through, in order, from arrival to result
export const systemsFamilies: Family[] = [
  { id: 'schedule', title: '调度', icon: 'Workflow', question: '很多请求同时来，怎么排、怎么分到卡上',
    items: ['continuous-batching', 'chunked-prefill', 'pd-disaggregation', 'expert-parallel'] },
  { id: 'kv', title: 'KV cache 管理', icon: 'Database', question: '算过的 K、V 存在哪，怎么少存、怎么复用',
    items: ['kv-cache', 'paged-attention', 'radix-attention', 'hicache'] },
  { id: 'kernel', title: '算子', icon: 'Cpu', question: '同样的计算，怎么在 GPU 上跑得更快',
    items: ['flash-attention'] },
  { id: 'decode', title: '解码', icon: 'FastForward', question: '一次只出一个词太慢，能不能一次出几个',
    items: ['speculative-decoding'] },
  { id: 'precision', title: '量化', icon: 'Binary', question: '用更少的位数存权重和激活，效果还能保住吗',
    items: ['quantization', 'gptq', 'awq', 'smoothquant', 'qat'],
    sub: [
      { id: 'basics', label: '基础', start: 'quantization' },
      { id: 'ptq', label: '训练后量化（PTQ）：不重新训练，只用少量校准数据', start: 'gptq' },
      { id: 'qat', label: '量化感知训练（QAT）：训练时就带着量化', start: 'qat' },
    ] },
];

// Split a family into subsections by sub. Each start must be a component of this family, in the same order as items; otherwise the build fails
// Items may be pages that cover several components (merged articles, see articles.ts): a subsection starts at the item that covers its start component
export function segmentsOf<T extends { id: string; parts?: string[] }>(familyId: string, items: T[], sub?: Family['sub']) {
  if (!sub?.length) return [{ id: 'all', label: '', short: undefined, items }];
  const idx = sub.map((x) => items.findIndex((it) => it.id === x.start || !!it.parts?.includes(x.start)));
  idx.forEach((v, i) => { if (v < 0 || (i > 0 && v <= idx[i - 1])) throw new Error(`catalog: subsection ${sub[i].id} of ${familyId} has an invalid start`); });
  if (idx[0] !== 0) throw new Error(`catalog: the first subsection of ${familyId} must start at its first component`);
  return sub.map((x, i) => ({ id: x.id, label: x.label, short: x.short, items: items.slice(idx[i], idx[i + 1] ?? items.length) }));
}

// Post-training: after pretraining, keep tuning the model with instructions, preferences and rewards
export const postTrainingFamilies: Family[] = [
  { id: 'sft', title: '监督微调', icon: 'MessageSquare', question: '怎么让只会接下一个词的模型学会按指令回答',
    items: ['sft'] },
  { id: 'preference', title: '偏好对齐', icon: 'HeartHandshake', question: '没有唯一答案时，怎么告诉模型哪种回答更好',
    items: ['dpo'] },
  { id: 'rl', title: '强化学习', icon: 'TrendingUp', question: '用可验证的奖励把策略往好的方向推',
    items: ['grpo'] },
  { id: 'distill', title: '蒸馏', icon: 'Copy', question: '怎么把大模型的行为搬到小模型上',
    items: ['distillation'] },
];
