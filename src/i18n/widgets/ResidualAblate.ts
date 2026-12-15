// Text for src/components/widgets/ResidualAblate.svelte (perplexity of Qwen3-0.6B-Base when one layer is skipped or
// its residual is cut). The measured numbers stay in residual-ablate.json.
import { widgetText } from '../widget-text';

const zh = {
  kinds: { skip: '跳过这一层', cut: '切断这一层的残差' },
  kindsLabel: '怎么删',
  // Log-axis tick labels for perplexity 10 … 1e9
  ticks: { 10: '10', 100: '100', 1e3: '1千', 1e4: '1万', 1e5: '10万', 1e6: '100万', 1e7: '1千万', 1e8: '1亿', 1e9: '10亿' } as Record<number, string>,
  chartLabel: '每次改一层时的困惑度',
  base: (ppl: string) => `原模型 ${ppl}`,
  layer: (n: number) => `第 ${n} 层`,
  xLabel: '改的是第几层（从 1 数）',
  ppl: (n: number) => `第 ${n} 层：困惑度（越低越好）`,
  vsBase: '和原模型比',
  notes: {
    skipEarly: (n: number, ppl: string, from: number, to: number) => `第 ${n} 层不能跳：困惑度 ${ppl}。前 3 层在第 0 个 token 上写出了一个很大的激活（主干均方根从 ${from} 涨到第 4 层输入时的 ${to}，其余 token 只有 0.4 左右），这和注意力 sink 有关，是一个可能的原因，这里没有单独验证。`,
    skipLast: (ppl: string) => `最后一层直接连着输出层，跳过它困惑度到 ${ppl}，比中间层影响大，但模型还能用。`,
    skip: (n: number, base: string, ppl: string) => `跳过第 ${n} 层，困惑度从 ${base} 变成 ${ppl}。后面的层读的主干上，只少了这一层的改动量，别的都还在。`,
    cutFirst: (rms: number, ppl: string) => `第 1 层比较特殊：词向量本身很小（均方根约 ${rms}），第一个注意力写进来的东西比它大 7 倍，丢掉主干损失相对少，但困惑度也到了 ${ppl}。`,
    cut: (n: number, ppl: string) => `切断第 ${n} 层的残差，困惑度 ${ppl}。子层的输出只是一个改动量，单独拿出来不是完整的表示，后面的层读不懂它。`,
  },
  caption: (base: string) => `Qwen3-0.6B-Base 实测：每次只改一层（注意力和 FFN 两个子层），其余层不动，不再训练；WikiText-2 测试集前 4 × 1024 个 token，float32。纵轴是困惑度的对数刻度，柱子从原模型的 ${base} 画起，红框是比原模型差一倍以上。点柱子或用方向键看每一层。脚本在 scripts/residual/qwen_skip_cut.py。`,
};

export const residualAblateText = widgetText('ResidualAblate', { zh });
