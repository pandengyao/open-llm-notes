// Text for src/components/widgets/KdaDecay.svelte (per-dimension decay in KDA against one gate per head in Gated
// DeltaNet). The model names, α, Δ and the numbers stay in the component.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  picks: ['最快的两维', '中间两维', '最慢的两维'],
  aria: (model: string, pick: string, half: string, at32: string) => `${model}，q、k 落在${pick}：半衰距离 ${half} 步，32 步以前剩 ${at32}%`,
  // Heatmap heading. The narrow drawing splits it over two lines and names the rate α on the second.
  heatHead: 'Δ 步以前写入的内容，这一维还剩多少（每步乘一次保留率）',
  heatHeadNarrow: ['Δ 步以前写入的内容，这一维还剩多少', ['（每步乘一次保留率 ', '）']] as [string, [string, string]], // α goes between
  dimRow: (j: number, alpha: string) => `第 ${j} 维 · ${alpha}`,
  curveHead: 'q、k 只落在所选两维时，给 Δ 步以前的 token 的权重（距离 0 时是 1）',
  curveHeadNarrow: ['q、k 只落在所选两维时，给 Δ 步以前的', 'token 的权重（距离 0 时是 1）'],
  half: '一半',
  distance: '距离 Δ（步）', // followed by the last distance, 63
  modesLabel: '门的形状',
  modes: { gdn: 'Gated DeltaNet：整头一个门', kda: 'KDA：每维一个门' },
  picksLabel: 'q、k 落在哪两维',
  picksLead: 'q、k 落在',
  stepsUnit: '步',
  kindsUnit: '种',
  stats: {
    half: { k: '半衰距离', k2: '权重降到一半时离当前词多远' },
    at32: { k: '32 步以前的 token 剩多少权重', k2: ['所选两维的 α', { sup: '32' }, ' 取平均'] as Rich },
    kinds: { k: '这个头里有几种衰减速度', k2: { gdn: '每步一个数，所有维度一起乘', kda: '每维一种，q、k 在各维的乘积给它们加权' } },
  },
  states: {
    gdn: 'Gated DeltaNet 的一个头只有一个门：8 维每步都保留 0.9，热图 8 行一模一样。不管 q、k 落在哪几维，权重都按同一条曲线随距离下降，三条曲线叠成了一条。这个头只有一种“记性”。',
    kda: [
      'KDA 的每一维有自己的门。q、k 只落在忘得最快的两维（每步保留 0.5、0.7）时，1.4 步以外的前文权重就降到一半：这次读取只看紧挨着的几个词。',
      '落在中间两维（0.9、0.95）时，半衰距离约 9 步：看最近一小段。同一个头，换几维用，看的远近就不同。',
      '落在最慢的两维（0.993、0.999）时，63 步以前还剩约 79%：这次读取几乎不在乎距离。三条曲线分得很开，一个头里就有快慢不同的几种记性，query 用哪几维，就选了哪种。',
    ],
  },
  caption: '示意：8 个 key 维度，门取常数、不随词变；只画衰减，不画 delta 规则的改写。真实模型里一个头有 128 维，α 由当前词算出来（KDA 每个词每个头 128 个数，Gated DeltaNet 1 个数），所以“剩多少”取决于中间经过了哪些词。权重假设 q、k 的乘积只落在所选两维、各占一半。',
};

export const kdaDecayText = widgetText('KdaDecay', { zh });
