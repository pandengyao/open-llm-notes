// Text for src/components/widgets/FlashOnlineSoftmax.svelte (one row of 8 scores merged block by block with online
// softmax). The scores, values and formulas stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  countsLabel: '这批分数切成几块',
  counts: (n: number) => `一行 ${n} 个分数，切成`,
  blocks: (c: number) => `${c} 块`,
  cellsLabel: (k: number) => `一行 8 个分数，按 ${k} 块处理，灰色带表示每一块的范围`,
  stripNote: '第一行是分数（已乘过 1/√d），第二行是这一块自己的 e^(s−m)，第三行是这个位置的 v；灰底是一块的范围。',
  tableLabel: '各分数块的累积结果',
  cols: ['块', 'm', '旧 Õ、ℓ 乘', 'Õ（未归一化）', 'ℓ', '目前的 O = Õ/ℓ'],
  unchanged: '1（不变）',
  oneShot: '一次性算完整行',
  planeLabel: '输出向量的两个分量画成平面上的点，每一步的位置逐渐逼近最终答案',
  answer: '最终答案',
  trace: '每块之后的中间结果',
  stats: {
    out: { k: '最后一块算完的 O', k2: (diff: number) => (diff === 0 ? '和一次性算的结果逐位相同（float64）' : `和一次性算差 ${diff.toExponential(0)}，是 float64 的舍入`) },
    held: { k: '同时要放下的分数（个）', k2: (n: number) => `这一行一次只看 ${n} 个，另记 m、ℓ 两个数；真实内核的块是一批行 × 一批列` },
  },
  states: {
    one: (n: number, size: number) => `只有一块，最大值一次就到手，旧结果不用换算，算完就是答案。标准实现要在显存里放下整张 ${n}×${n} 的分数表，分块以后一次只碰 ${size} 个。`,
    rescaled: (k: number, times: number, min: string, same: number) => `${k} 块里有 ${times} 次出现了更大的分数，旧的 Õ 和 ℓ 要先乘 e^(m 旧 − m 新)（最小一次 ${min}）再累加${same ? `；另外 ${same} 次最大值没变，不用乘` : ''}。最后除以 ℓ，落在同一个点上。`,
    never: (k: number) => `${k} 块里最大值一次都没有变大，旧结果不用换算；最后除以 ℓ，落在同一个点上。`,
  },
  // The script path sits between the two parts, set as code in the component
  caption: ['示意数据，手工构造，不是模型实测：一行 8 个分数，每个位置的 v 取二维（分数条第三行），所以输出 o = Σ pᵢvᵢ 是平面上的一个点。表里被换算系数乘的是未归一化的累积 Õ 和 ℓ；“目前的 O”是 Õ/ℓ，即已经看过的这些 token 的归一化输出，平面图画的也是它。四种切法最后落在同一点：分块只是改变计算顺序，不改数学结果。差别在于每一步同时要放下多少个分数、中间结果要乘几次换算系数。数值见 ', '。'],
};

export const flashOnlineSoftmaxText = widgetText('FlashOnlineSoftmax', { zh });
