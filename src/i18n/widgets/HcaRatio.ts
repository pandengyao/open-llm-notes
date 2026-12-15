// Text for src/components/widgets/HcaRatio.svelte (1M tokens of context, all compressed entries attended, only the
// compression ratio m′ changes). The formulas, symbols and dimensions stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  // Large counts in Chinese units (万, 亿)
  count: (n: number) => (n >= 1e8 ? `${(n / 1e8).toFixed(n >= 1e10 ? 0 : 1)} 亿` : `${(n / 1e4).toFixed(0)} 万`),
  barLabel: (m: number, entries: number) => `前文 1M 个 token，每 ${m} 个压成 1 条，每层要看 ${entries} 条`,
  perEntry: (m: string) => `每条 ${m} 个 token`,
  entries: (n: string) => `${n} 条`,
  window: '窗口 128',
  ratio: '压缩比', // followed by the symbol m′ in the component
  ratioValue: (m: number) => `每 ${m} 个 token 压成 1 条`,
  tickNone: '1（不压）',
  tickV4: '（V4）',
  none: '不压',
  barTitle: '前文 1M 个 token = 每条合成几个 × 一共几条（对数轴）',
  zoomTitle: '放大最后 512 个 token：同一块合成同一条，最右边 128 个由窗口原样看',
  zoomCap: (m: number, z: number, n: string) => (m === 1 ? '每个 token 自己一条（示意每格 8 个）' : m >= z ? `这 512 个都在同一条里（一条合成 ${n} 个）` : `每格一条，合成 ${m} 个 token`),
  stats: {
    entries: { k: '一层生成一步要看的条目', k2: (m: number, n: string) => (m === 1 ? '不压缩，前文每个 token 都看' : `${n} 条压缩条目全部参与，加窗口里的 128 个 token`) },
    step: { k: (pct: string) => `这一步的乘加，占全看的 ${pct}%`, k2: '128 个头，每条打分 512 维、取回 512 维' },
    cache: { k: '这一层的缓存（BF16）', k2: '每条 512 个数，K、V 是同一条' },
  },
  states: {
    none: (step: string) => `不压缩：每一步要和 1M 个 token 全部算一遍，这就是普通的全注意力，一层一步约 ${step} 次乘加。`,
    light: (m: number, n: string) => `每 ${m} 个压 1 条、全部都看：还剩 ${n} 条，计算只降到全看的 1/${m}。压得这么轻，就得像 CSA 那样再挑一部分。`,
    v4: (n: string) => `V4 的选择：${n} 条压缩条目加 128 个窗口 token，一步要看的条目和 8K 上下文的全注意力差不多。代价是远处每条都是 128 个 token 的摘要。`,
    heavy: (n: string, m: string) => `只剩 ${n} 条，计算几乎可以忽略；可一条要代表 ${m} 个 token，远处每一段只剩一个很粗的摘要。V4 用的是 128。`,
  },
  caption: '前文固定 1M 个 token（V4-Pro 的 max_position_embeddings 是 1,048,576）。维度取 DeepSeek-V4-Pro：128 头，K、V 是同一条 512 维条目，每层另有最近 128 个 token 的窗口（config 的 sliding_window）。只改压缩比，其余不变；V4 实际只用 4（CSA，要再挑）和 128（HCA）两种，其余几档是假设。乘加只数一层生成一步里和前文长度有关的部分，缓存按 BF16、一条序列、一层。脚本是 scripts/hca/hca_cost.py。',
};

export const hcaRatioText = widgetText('HcaRatio', { zh });
