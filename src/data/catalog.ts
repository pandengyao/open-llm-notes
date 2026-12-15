// Component catalog: one row per “family”. Different solutions to the same problem share a row, ordered left to right roughly by when they appeared.
// The home page, section pages and the sidebar all take their grouping from here; pages never define their own.

export type Family = {
  id: string;
  title: string;
  icon: string;          // lucide icon name
  question: string;      // the question the whole family answers
  items: string[];       // component ids; this order is the display order
  // subsections within the row, titled on the section pages (the sidebar lists the row's items without them); start is the subsection's
  // first component: component ids, not indices, so inserting components earlier in the list later won't shift the subsections
  sub?: { id: string; label: string; start: string }[];
};

// Model structure: the parts a token passes through, in order, from input to output
export const structureFamilies: Family[] = [
  { id: 'input', title: '输入', icon: 'TextCursor', question: '文本怎样变成一串向量',
    items: ['tokenizer', 'embedding'] },
  { id: 'attention', title: '注意力', icon: 'Grid3x3', question: '查询如何给前文分配权重',
    items: ['attention', 'attention-scaling', 'attention-sink', 'mha'] },
  { id: 'position', title: '位置编码', icon: 'Compass', question: '绝对位置如何变成相对相位',
    items: ['rope', 'yarn', 'mrope', 'nope'] },
  { id: 'efficient-attention', title: '注意力的存储与计算', icon: 'Grid3x3', question: '用多少状态表示历史，每一步读取哪些位置',
    items: ['mqa', 'gqa', 'mla', 'swa', 'dsa', 'csa', 'hca', 'mamba', 'gated-deltanet', 'kda'],
    sub: [
      { id: 'kv-sharing', label: 'KV 共享与潜表示压缩', start: 'mqa' },
      { id: 'sparse', label: '局部窗口、稀疏选择与压缩注意力', start: 'swa' },
      { id: 'linear', label: '线性注意力与状态空间：固定容量的递推状态', start: 'mamba' },
    ] },
  { id: 'ffn', title: 'FFN', icon: 'Boxes', question: '每个位置上的加工：哪些要现算，哪些可以直接查表',
    items: ['swiglu', 'moe', 'moe-routing', 'ngram-embedding'] },
  { id: 'norm', title: '残差与归一化', icon: 'Layers', question: '几十层叠起来，为什么还训得动',
    items: ['residual', 'rmsnorm', 'hyper-connections', 'qk-norm'] },
  { id: 'output', title: '输出', icon: 'ChartNoAxesColumn', question: '最后一层的向量怎么变成下一个词',
    items: ['lm-head', 'sampling', 'mtp'] },
  { id: 'multimodal', title: '多模态', icon: 'Layers', question: '像素、声音与文本如何共享语言主干',
    items: ['vit', 'vlm', 'omni'] },
];

// Engineering: the parts a request passes through, in order, from arrival to result
export const systemsFamilies: Family[] = [
  { id: 'kv', title: 'KV cache 管理', icon: 'Database', question: '从连续序列到物理地址与跨请求复用',
    items: ['kv-cache', 'paged-attention', 'radix-attention', 'hicache'] },
  { id: 'schedule', title: '性能与调度', icon: 'Workflow', question: '怎样在首 token 等待时间与后续生成间隔之间分配预算',
    items: ['serving-metrics', 'continuous-batching', 'chunked-prefill', 'pd-disaggregation'] },
  { id: 'distributed', title: '并行与训练显存', icon: 'Layers', question: '设备之间切分哪些张量，又要交换哪些数据',
    items: ['parallelism', 'expert-parallel', 'training-memory'] },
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
  if (!sub?.length) return [{ id: 'all', label: '', items }];
  const idx = sub.map((x) => items.findIndex((it) => it.id === x.start || !!it.parts?.includes(x.start)));
  idx.forEach((v, i) => { if (v < 0 || (i > 0 && v <= idx[i - 1])) throw new Error(`catalog: subsection ${sub[i].id} of ${familyId} has an invalid start`); });
  if (idx[0] !== 0) throw new Error(`catalog: the first subsection of ${familyId} must start at its first component`);
  return sub.map((x, i) => ({ id: x.id, label: x.label, items: items.slice(idx[i], idx[i + 1] ?? items.length) }));
}

// Post-training: after pretraining, keep tuning the model with instructions, preferences and rewards
export const postTrainingFamilies: Family[] = [
  { id: 'sft', title: '监督微调', icon: 'MessageSquare', question: '哪些位置提供监督，哪些参数参与更新', items: ['sft'] },
  { id: 'preference', title: '偏好对齐', icon: 'HeartHandshake', question: '比较回答时，拟合奖励还是直接更新策略', items: ['reward-model', 'dpo'] },
  { id: 'rl', title: '策略优化', icon: 'TrendingUp', question: '如何从轨迹或一组回答估计优势', items: ['ppo-gae', 'rloo', 'grpo'] },
  { id: 'feedback', title: '验证与多轮决策', icon: 'Workflow', question: '信号来自哪一步，又应该分给谁', items: ['rlvr-prm', 'agent-rl'] },
  { id: 'distill', title: '知识与推理蒸馏', icon: 'Copy', question: '谁生成前缀，谁提供监督', items: ['distillation', 'on-policy-distillation'] },
];
