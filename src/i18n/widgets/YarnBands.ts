// Text for src/components/widgets/YarnBands.svelte (how many turns each RoPE pair makes at the extended length under
// no change, PI, NTK-aware scaling and YaRN, at DeepSeek-V3's RoPE settings). Lengths such as 128K come from the component.
import { widgetText } from '../widget-text';

const zh = {
  methods: { none: '什么都不改', pi: 'PI：全部放慢', ntk: 'NTK-aware：改 base', yarn: 'YaRN：分频段' },
  gridLabel: (v: number) => (v >= 1e4 ? `${v / 1e4} 万` : String(v)),
  aria: (len: string, nOod: number) => `32 对维度在 ${len} 长度里转了几圈；训练里没转满一圈的 9 对中，${nOod} 对超出了训练时的角度范围`,
  yTitle: '圈数（对数刻度）',
  // YaRN's three bands: the narrow drawing puts each name on two lines above the plot
  bandsNarrow: { fast: ['训练里转 32 圈以上', '不动'], ramp: '过渡', slow: ['不满 1 圈', '放慢 s 倍'] },
  bands: { fast: '训练里转 32 圈以上：不动', ramp: '过渡', slow: '不满 1 圈：放慢 s 倍' },
  first: '第 0 对（转得最快）',
  last: '第 31 对（转得最慢）',
  legendTrain: '训练长度 4K 里转的圈数',
  legendTarget: (len: string) => `${len} 里转的圈数`,
  modesLabel: '拉长上下文时怎么改 RoPE',
  factor: '扩展倍数', // followed by s
  factorValue: (s: number, len: string) => `${s} 倍，${len}`,
  pairs: (n: number) => `${n} 对`,
  times: (x: string) => `${x} 倍`,
  unchanged: '不变',
  stats: {
    ood: { k: '低频 9 对里，越过原角度范围的', k2: (n: number, over: number) => (n > 0 ? `即训练里没转满一圈的那些；最远转到训练时最大角度的 ${over < 10 ? over.toFixed(1) : Math.round(over)} 倍` : '训练里没转满一圈的这 9 对，角度都没超出训练时的范围') },
    fast: { k: '最快一对的转速，相对原来', k2: '相邻两个词靠它分辨，变慢就挤在一起' },
    temp: { k: '注意力分数整体乘多少', k2: 'YaRN 的温度：(0.1 ln s + 1)²' },
  },
  states: {
    one: '倍数是 1：没有拉长，四种做法都和原来一样。往右拖。',
    none: (len: string, s: number) => `直接读 ${len}：慢的 9 对在训练里连一圈都没转完，现在转过的角度是训练时最大角度的 ${s} 倍，模型没见过。`,
    pi: (s: number, gap: string) => `所有位置索引除以 ${s}：没有一对转出训练范围，但最快那一对也慢了 ${s} 倍，相邻两个词只差 ${gap} 弧度，近处挤在一起。`,
    ntk: (s: number, nOod: number, over: string) => `把 base 调大：快的维度几乎不动，最慢一对正好放慢 ${s} 倍，不越界；可没转满一圈的其余 ${nOod} 对放慢得不到 ${s} 倍，仍然转出了训练范围，最远到训练时最大角度的 ${over} 倍。`,
    yarn: (s: number, temp: string) => `转得快的不动，不满一圈的放慢 ${s} 倍，中间逐渐放慢：这 9 对低频维度都没超出原来的角度范围，最快的那些维度保持原速。另外分数乘 ${temp}，补偿变长后注意力变平。`,
  },
  caption: '设置取自 DeepSeek-V3 的 config.json：RoPE 部分每头 64 维（32 对），rope_theta 10,000，训练长度 4096（original_max_position_embeddings）。YaRN 的分界取 α = 1、β = 32（DeepSeek-V3 技术报告 §4.3 和 config 的 beta_slow、beta_fast），过渡段照 DeepSeek-V3 的参考实现（modeling_deepseek.py）：由两个圈数反求维度下标的边界并取整，在维度下标上线性过渡；YaRN 论文 §3.2 式 11 写的是按圈数线性过渡，过渡段的转速和这里不同。“超出原角度范围”只检查训练里没转满一圈的 9 对：目标长度里转过的角度是否超过训练时的最大角度。它不检查各维度角度的组合、也不代表模型在这个长度上的实测效果。',
};

export const yarnBandsText = widgetText('YarnBands', { zh });
