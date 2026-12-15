// Text for src/components/widgets/AwqScale.svelte (AWQ: scale the weight of a salient input channel by s before
// quantizing, divide its activation by s). The weights, magnitudes and errors stay in the component.
import { widgetText } from '../widget-text';
import type { Rich } from '../widget-text';

const zh = {
  // The sentence under the figure: no scaling (RTN), scaling that leaves the step alone, scaling that grows the step
  notes: {
    rtn: (half: string, share: number) => `不缩放就是 RTN。第 1 个权重 0.12 不到半个步长（${half}），被取成 0；它乘的输入是 16，这一点误差被放大 16 倍，占了输出误差的 ${share}%。`,
    grown: (s1: number, scaled: string, from: string, to: string, err: string) => `0.12 × ${s1} = ${scaled}，超过了原来最大的 |−1.00|，组内最大的数换了人，步长从 ${from} 涨到 ${to}。第 1 个通道几乎没有误差了，可其余 7 个通道的格点都变粗了一倍，输出误差回升到 ${err}。`,
    kept: (s1: number, scaled: string, eff: string, q: string) => `第 1 个通道乘 ${s1}，变成 ${scaled}；组内最大的仍是 |−1.00|，步长不变，其余 7 个通道一点没受影响。第 1 个通道的有效格点间距缩小到 Δ/${s1} = ${eff}，0.12 被取到 ${q}。`,
  },
  plotLabel: (s1: number, step: string, err: string) => `8 个权重量化后的有效值；第 1 个通道乘 ${s1}，组内步长 ${step}，输出误差 ${err}`,
  input: (m: number) => `输入 ×${m}`,
  // Row headers on the left of the narrow drawing
  rows: { w: '权重 w', input: '输入 ×', s: '缩放 s', share: '误差占比' },
  alphaLabel: '缩放强度 α',
  legend: { o: '原来的权重', q: '实际起作用的 Q(w·s)/s', t: '这个通道自己的有效格点（间距 Δ/s）', l: '被取成了 0' },
  stats: {
    step: { k: '组内步长 Δ = max|w·s| ÷ 3', k2: (step0: string) => `不缩放时 ${step0}，由 |w₄| = 1.00 决定` },
    eff: { k: '第 1 个通道的有效步长 Δ ÷ s', k2: '它乘的输入是 16，这个间距越细越好' },
    err: { k: '这一层的输出误差 ‖Ŷ − Y‖', k2: (err0: string) => `8 条校准输入上；RTN 是 ${err0}` },
  },
  caption: ['示意数据（不是模型实测）：一行 8 个权重共用一个步长，3 位对称格点（编码 −3…3）。第 1 个输入通道在 8 条校准输入上的幅度都是 16，其余是 1。AWQ 给第 j 个输入通道乘 s', { sub: 'j' }, ' = (平均 |x', { sub: 'j' }, '|)', { sup: 'α' }, '，这里只有第 1 个通道的 s 不是 1；激活那边除以同一个 s，所以不量化时计算完全不变。每一列画的是这个通道自己能取到的值（编码 × Δ ÷ s）。“误差占比”是这个通道对输出平方误差的贡献。脚本 scripts/awq/eight_weights.py。'] as Rich,
};

export const awqScaleText = widgetText('AwqScale', { zh });
