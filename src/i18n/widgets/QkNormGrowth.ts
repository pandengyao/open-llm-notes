// Text for src/components/widgets/QkNormGrowth.svelte (what happens to attention when W_Q and W_K grow, with and without
// QK-Norm, starting from a real Qwen3-0.6B-Base head). Strings containing √d are rendered with lib/rich.ts.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  // “我昨天在书店买了一本小说” as Qwen3 splits it; the last token is the current one
  words: ['我', '昨天', '在', '书店', '买', '了一', '本', '小说'],
  modesLabel: '打分前要不要归一化',
  modes: { raw: '不归一化，只除以 √d', norm: 'QK-Norm，再除以 √d' },
  scale: ['W', { sub: 'Q' }, '、W', { sub: 'K' }, ' 各放大'] as Rich,
  scaleValue: (g: number) => `${g} 倍`,
  aria: (pct: string) => `“小说”对 8 个 token 的注意力权重，最大的是 ${pct}%`,
  stats: {
    mult: { k: '分数被放大的倍数', k2: (norm: boolean, g: number) => (norm ? 'RMSNorm 把 q、k 的尺度拉回去，和权重大小无关' : `q、k 各 ×${g}，点积 ×${g}² `) },
    max: { k: '最大的权重', k2: (gap: string) => `最高分和最低分差 ${gap}` },
    sens: { k: '权重对分数的敏感度', k2: '定义同缩放点积那一页；10% 以下算饱和' },
  },
  states: {
    start: '这是 Qwen3-0.6B 一个头的真实分数，权重分散在几个词上。往右拖：训练中投影权重变大时会怎样。',
    peaked: (g: number, mult: number, pct: string, top: string, collapsed: boolean) => `权重只放大了 ${g} 倍，分数就放大了 ${mult} 倍，${pct}% 的注意力给了“${top}”，${collapsed ? 'softmax 已经饱和' : 'softmax 接近饱和'}。除以 √d 是固定的常数，挡不住这种增长。`,
    growing: (from: string, to: string, top: string) => `分数随权重的平方变大，差距从 ${from} 拉到 ${to}，权重开始集中到“${top}”上。`,
    norm: (g: number) => `权重放大了 ${g} 倍，分数一点没变：RMSNorm 只看 q、k 各分量的相对大小。分数的尺度改由逐维的 γ 决定。`,
  },
  caption: ['放大前（×1）的分数是 Qwen3-0.6B-Base 第 7 层第 15 个头里，“小说”对这句话 8 个 token 的真实分数（QK-Norm、RoPE 之后，已除以 ', { sqrt: '128' }, '）。拖动时假设只有 W', { sub: 'Q' }, '、W', { sub: 'K' }, ' 整体变大，方向不变，这是示意；两种做法在 ×1 时取相同的分数，只为对比放大以后的差别。'] as Rich,
};

export const qkNormGrowthText = widgetText('QkNormGrowth', { zh });
