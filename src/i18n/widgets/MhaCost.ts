// Text for src/components/widgets/MhaCost.svelte (what changes with the number of heads, at fixed total width or fixed
// per-head width). Formulas such as h·d_h and 2 × h × d_h stay in the component.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  fixLabel: '固定哪个量',
  fixTotal: '固定总宽度', // followed by h·d_h = 512
  fixWidth: '固定每头宽度', // followed by d_h = 64
  heads: '头数', // followed by h
  headsValue: (h: number) => `${h} 个头`,
  aria: (h: number, dh: number, total: number) => `${h} 个头，每头 ${dh} 维，总宽度 ${total} 维`,
  baseline: '虚线框：基准 8 × 64 = 512 维',
  current: (h: number, dh: number, total: number) => `当前：${h} × ${dh} = ${total} 维`,
  // Follows a formula: the separator, then how the value compares with the 8 × 64 baseline
  ratio: (x: number, base: number) => '；' + (x === base ? '和基准一样' : x > base ? `基准的 ${x / base} 倍` : `基准的 1/${base / x}`),
  stats: {
    kv: 'KV 缓存：每个词每层存几个数',
    params: '四个投影矩阵的参数',
    macs: '每对词的打分和取值乘加次数',
    mats: '各自独立的分数矩阵',
  },
  matsUnit: '个',
  matsFormula: ['每个头一个 ', { i: 'n' }, '×', { i: 'n' }] as Rich,
  headsChanged: (h: number) => `头数变成 ${h}，`,
  states: {
    total: (changed: string, dh: number, h: number) => `总宽度固定：${changed}每头只有 ${dh} 维去打分。缓存、投影参数、乘加这三个数都不变，变的是同一个词能同时有几套权重（${h} 套），以及分数矩阵的个数（${h} 个，softmax 要算的项数也和头数成正比）。`,
    width: (changed: string, h: number, total: number) => `每头宽度固定：${changed}总宽度变成 ${h} × 64 = ${total}，缓存、投影参数、乘加三个数一起随头数成比例变化。头多了变贵，是因为总宽度变宽，不是头数本身。`,
  },
  caption: ['按张量形状直接数出来的，没有实测。设置取自 Vaswani 等 2017（arXiv 1706.03762）基础模型：', { i: 'd' }, { sub: 'model' }, ' = 512，8 个头，每头 64 维（§3.2.2）。这里假设每个 query 头有自己的 K、V（MHA）；忽略偏置、softmax 和其余层。论文原话：每头维度缩小以后，总计算量和全维度的单头差不多。'] as Rich,
};

export const mhaCostText = widgetText('MhaCost', { zh });
