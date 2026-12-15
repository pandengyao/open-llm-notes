// Text for src/components/widgets/HcGain.svelte (products of 4×4 stream-mixing matrices under three constraints, as in
// mHC). The matrices and the measured paper numbers stay in the component and its data.
import { widgetText } from '../widget-text';

const zh = {
  modes: { free: '不加约束', rowcol: '只要求每行每列和为 1', ds: '双随机（mHC）' },
  modesLabel: '混合矩阵的约束',
  layers: '穿过几个子层',
  layersValue: (l: number) => `${l} 个子层`,
  single: { title: (l: number) => `第 ${l} 个子层自己的矩阵`, sub: '每行加起来是这条流读到的总权重' },
  prod: { title: (l: number) => `前 ${l} 个连乘`, sub: '信号从第 1 个子层走到这里，乘上的是它' },
  chartTitle: '连乘的谱范数，随子层数',
  chartLabel: '三种约束下连乘的谱范数随子层数的变化',
  chartNote: '实色是当前选的约束，淡色是另外两种',
  stats: {
    rowSum: { k: '连乘后行和绝对值的最大值', k2: 'mHC 论文用的放大倍数（前向）' },
    spectral: { k: '连乘后的谱范数', k2: '任意一个输入最多被放大几倍' },
    minEl: { k: '这一层矩阵里最小的数', k2: '双随机要求它不小于 0' },
  },
  states: {
    free: '每一层的矩阵都离单位阵不远，行和在 1 到 1.3 之间，看不出问题。往右拖，看连乘起来会怎样。',
    freeBlown: (l: number, sp: string) => `每层只多放大一点，但方向一致，${l} 层连乘以后放大到 ${sp} 倍。两个读数一起涨，行和也离开了 1。`,
    rowcol: '每行每列都加起来是 1，行和读数一直是 1。但矩阵里有负数，再往右拖看谱范数。',
    rowcolBlown: (sp: string) => `行和读数一直是 1，看起来很安全；可谱范数到了 ${sp}：“各条流之差”这个方向每层放大一点，连乘后照样爆炸。行和为 1 只管住了“四条流加起来”这一个方向。`,
    ds: '每个数都不小于 0、每行每列加起来是 1：每条流读到的是四条流的加权平均。精确的双随机矩阵连乘多少层谱范数都不超过 1；这里是 20 次 Sinkhorn 的近似，读数贴着 1。这组矩阵连乘后慢慢趋向所有格都是 0.25。',
  },
  caption: '示意：每种约束是一组固定的 60 个 4×4 矩阵，不是论文里学到的矩阵；60 对应 mHC 论文 27B 模型的 30 层（注意力和 FFN 各算一个子层）。格子颜色越浓数越大，虚线框是负数，红框是连乘后绝对值超过 1.5 的数。论文在 27B 模型上实测：不加约束时行和读数的峰值约 3000（图 3b），mHC 约 1.6（图 7b）。脚本在 scripts/hyper-connections/hc_widget_data.py。',
};

export const hcGainText = widgetText('HcGain', { zh });
