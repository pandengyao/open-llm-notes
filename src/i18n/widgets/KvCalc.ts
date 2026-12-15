// Text for src/components/widgets/KvCalc.svelte (KV cache of one sequence per model and context length, against one
// 80 GB GPU). Model names, notes and how each part is counted come from src/data/kv.ts, not from here.
import { widgetText } from '../widget-text';
import type { Rich } from '../widget-text';

const zh = {
  model: '模型',
  length: '上下文长度',
  lengthValue: (n: number) => `${n} 个 token`,
  lengthUnit: '个 token',
  // A name, then a value: titles of bars and segments
  named: (name: string, value: string) => `${name}：${value}`,
  limit: {
    over: (model: string, max: string, note: string, ext: string | undefined) => `超过了 ${model} 的 ${max}（${note}）。${ext ? `${ext}；` : ''}斜线那段只是按公式外推，${ext ? '效果要另外验证' : '模型并不能真的读这么长'}。`,
    partial: (model: string, max: string) => `${model} 原生最长 ${max}，超过的部分滑块上画斜线。`,
    full: (model: string, max: string) => `${model} 原生支持到 ${max}，滑块上的长度都在范围内。`,
  },
  total: '总量',
  gpu: '80 GB 显卡',
  base: '对照组',
  keys: { base: '对照：每层都是 MHA', prev: (model: string) => `上一个：${model}` },
  share: '占比',
  fixed: { state: '固定大小', window: '已存满' },
  stats: {
    perTok: { k: '每多 1 个 token，缓存多多少', k2: (grouped: boolean | undefined) => `只算随长度增长的部分${grouped ? '；压缩条目按长期平均算' : ''}` },
    ratio: { unit: '倍', k: '对照组是它的几倍', k2: '同样层数、头数，每层都用 MHA' },
    fit: { none: '不足 1', unit: '条', k: '一张 80 GB 显卡放得下几条', k2: (fit: number) => (fit >= 1 ? '假设显卡只放 KV cache，不放权重' : `一条就要 ${Math.ceil(1 / fit)} 张卡的容量（只算 KV cache）`) },
  },
  grow: (times: string, fixedPct: string | null) => `长度再翻一倍，缓存变成现在的 ${times} 倍${fixedPct ? `：现在有 ${fixedPct}% 是不随长度增长的部分` : ''}。`,
  how: (model: string) => `${model} 是怎么算的`,
  colon: '：',
  fourBytes: '，每个数 4 字节',
  source: '查阅缓存实现',
  baseline: (how: string, n: string) => `：${how}，每个 token 共 ${n} 个数，随长度线性增长。这是一个假想的存储基线，不代表同样参数、同样效果的模型`,
  caption: ['只算 KV cache（线性注意力层算它的固定状态），不算模型权重和中间激活。K、V 按 BF16（每个数 2 字节）算，K、V 部分换成 FP8 就减半。总量条是对数刻度：一小格是翻一倍。缓存全部随长度增长时，长度滑块拖一格，条正好长一格；有固定大小部分的模型长不满一格。1 GiB = 2', { sup: '30' }, ' 字节，显卡的 80 GB 是 80 × 10', { sup: '9' }, ' 字节。每层每个 token 存多少个数取自各模型的 config.json，少数来自推理代码和权重形状，算法点开上面“是怎么算的”。'] as Rich,
};

export const kvCalcText = widgetText('KvCalc', { zh });
