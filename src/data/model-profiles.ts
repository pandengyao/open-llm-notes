// Profile-only editorial copy. Neither selection nor order comes from this map.
// Checkpoints and parameter scopes: model-evidence.ts. Implementation review:
// docs/review/model-mechanisms.md. The targets reuse the actual component map.
import type { Model } from './models';
import type { KvModel } from './kv';
import { pathOf } from './articles.ts';
import { modelPath } from './model-readings.ts';

interface Opening {
  parameterScope?: '主干' | '语言模型';
  intro: string;
  question: string;
  mechanism: string;
  anchor?: string;
  implementation?: string;
}

const transformers = 'https://github.com/huggingface/transformers/blob/1d95f4f02a6d2dbfbbe5373b8af2325449259d3a/src/transformers/models/';
const openings: Partial<Record<string, Opening>> = {
  'qwen4-35b-a3b': {
    parameterScope: '主干',
    intro: '40 层分成 10 组。每组前 3 层用固定大小的状态记录前文，第 4 层保留每个位置的 K、V，再按块选择这次要读的内容。',
    question: 'QSA 按块读取，为什么 KV 缓存还会增长？', mechanism: 'qsa',
  },
  'deepseek-v4.1-flash': {
    parameterScope: '主干',
    intro: '40 层各有局部窗口，却只有 4 层生成全局 KV。解码器的全局 KV 来自编码器末层的输出，后续各层可以重新选取位置，也可以沿用已有的选择。',
    question: '输入 16 个 token，第 3 层和第 21 层各生成几条全局记录？', mechanism: 'csa2',
  },
  'kimi-k3.1-pro': {
    intro: '93 层中，69 层把前文写入固定大小的状态，同一个头的不同维度可以按不同速度衰减。其余 24 层按内容选择要读的位置。',
    question: '同一个注意力头里，KDA 怎样兼顾远近信息？', mechanism: 'kda',
    implementation: 'https://github.com/sgl-project/sglang/blob/66935fd0a41d203f9d7ea9abff21d829782c4998/python/sglang/srt/models/kimi_k3.py#L2122',
  },
  'amazon-ergo': {
    intro: '64 层都用 GQA，每 8 个查询头共享一组 K、V。变的是可见范围：每 4 层中，前 3 层只看最近 512 个位置，第 4 层能看全部前文。',
    question: '叠加两层滑动窗口，可达范围为什么不是窗口宽度的两倍？', mechanism: 'swa', anchor: 'worked-example',
  },
  'inkling-2-mini': {
    intro: '24 层权重展开为 48 次计算，循环中复用权重，却要分别保存每一遍的 KV。窗口层和全局层都用相对距离调节注意力分数。',
    question: '相隔 1024 个位置时，距离偏置归零，为什么全局层仍能读到这个键？', mechanism: 'relative-bias',
    implementation: transformers + 'inkling2_loop/modeling_inkling2_loop.py#L698-L712',
  },
  'glm-5.3-flash': {
    intro: '34 层更新递推状态，另外 11 层通过索引查找前文。KPool 每 4 个位置合成一个索引键，主缓存仍按位置保留 512 维向量。',
    question: '追加第 8 个 token，为什么比追加第 9 个更占缓存？', mechanism: 'kpool',
  },
  'qwen3.8-27b': {
    parameterScope: '语言模型',
    intro: '每 4 层只有最后一层逐位置保存 K、V。前 3 层先衰减旧状态，再用预测误差更新它。',
    question: '写入新键时，为什么旧键的读数也会变？', mechanism: 'gated-deltanet', anchor: 'worked-example',
    implementation: transformers + 'qwen3_5/modeling_qwen3_5.py#L516-L546',
  },
  'minimax-m3.1-flash': {
    intro: '60 层都按 128 个位置分块。每个索引头先给可见的键逐个打分，再用块内的最高分代表整块。',
    question: '当前块被优先选中，还要占用一个名额吗？', mechanism: 'block-sparse',
  },
};

export function profileOpening(m: Model) {
  if (m.featured === undefined) return;
  const entry = openings[m.id];
  if (!entry) throw new Error(`Missing featured profile opening: ${m.id}`);
  return { ...entry, path: entry.anchor ? pathOf(entry.mechanism, entry.anchor) : modelPath(entry.mechanism) };
}

// Conditions of the default 128K logical payload, not a classification of savings.
// The calculator's explanatory text (including part.how) is never a data source.
export function cacheBasis(kv: KvModel) {
  const hasState = (kind: 'conv' | 'recurrent' | 'buffer', width: number) =>
    kv.parts.some(p => p.state === kind && (p.width ?? 2) === width);
  const basis = ['单条序列，主缓存按 BF16 估算'];
  if (kv.id === 'qwen4-35b-a3b') basis.push('索引键也按 BF16');
  if (hasState('recurrent', 4)) basis.push('固定大小的递推状态按 FP32');
  if (hasState('conv', 2)) basis.push('计入 BF16 卷积状态');
  if (hasState('conv', 4)) basis.push('卷积状态按 FP32');
  if (hasState('buffer', 4) && kv.id !== 'deepseek-v4.1-flash') basis.push('压缩器缓冲按 FP32');
  const conditions: Partial<Record<string, string>> = {
    'qwen4-35b-a3b': '每 4 个有效位置合成一个索引键，主 K、V 不合并。完整块最多读 2048 个位置，另读未满块，不计其索引缓冲。',
    'qwen3.8-27b': '逐位置 KV 只计 16 个 GQA 层。',
    'glm-5.3-flash': '按无填充序列计入完整块的 BF16 索引键，不含未满组缓冲、临时展开和分页。',
    'kimi-k3.1-pro': '按配置和权重形状推算，24 个稀疏层逐位置保存 576 维主记录和 128 维索引键，均按 BF16 计。',
    'inkling-2-mini': '按 Transformers 实现分遍缓存：20 个窗口层执行 40 次，4 个全局层执行 8 次。',
    'amazon-ergo': '两类层每个位置的 KV 大小相同，窗口层最多留 512 个位置，只有全局层的缓存继续增长。',
  };
  return `${basis.join('，')}。不含权重和激活。${conditions[kv.id] ?? kv.caveat ?? ''}`;
}
