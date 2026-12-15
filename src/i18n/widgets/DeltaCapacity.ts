// Text for src/components/widgets/DeltaCapacity.svelte (read-back error after writing n pairs into a 128 × 128 state).
// The update rules (S ← S + v kᵀ …) and the error formula stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  aria: (n: number, sum: string, delta: string, recent: string) => `写入 ${n} 对以后，直接累加平均差 ${sum}%，delta 规则平均差 ${delta}%，最近写入的八分之一平均差 ${recent}%`,
  rows: ['直接累加', 'delta 规则'],
  earliest: '← 最早写入的',
  latest: '最近写入的 →',
  barNote: '每根柱子 = 一段写入的平均读回误差',
  pickLabel: '写入多少对',
  pickLead: '依次写入',
  pairs: (n: number) => `${n} 对`,
  stats: {
    sum: { k: '直接累加：平均差多少', k2: '新旧一视同仁，所有记录一起变糊' },
    delta: { k: 'delta 规则：平均差多少', k2: (oldest: string) => `最早写入的那段差 ${oldest}%` },
    recent: { k: 'delta 规则：最近 1/8 差多少', k2: '最后一对为 0%，因为这里 key 是单位向量、β = 1' },
  },
  // The sentence under the readout; n is the number of pairs, recent the mean error of the most recent eighth
  state: (n: number, recent: string) =>
    n <= 16
      ? '只写 16 对，远少于 128 维。累加时每条读回来都混着其余 15 条的残影；delta 规则写每一对之前先扣掉旧内容的“预测”，越晚写的越准。'
      : n < 128
        ? `写 ${n} 对。累加的误差在所有位置一样高；delta 规则的误差从左往右下降：每次写入都会把和新 key 不正交的旧记录改掉一点，越早写的被改的次数越多。`
        : n === 128
          ? `写满 128 对，正好等于维度。累加已经接近 100%，读回来的东西和什么都没读差不多；delta 规则最近写入的八分之一平均差 ${recent}%，比早期的低得多，最早写入的已经被覆盖。`
          : `写 ${n} 对，超过了维度。累加的残影比信号还大（超过 110% 的画成红色，比什么都不读还差）；delta 规则最近写入的那些误差仍然最低（最近八分之一平均差 ${recent}%），早先的被新的顶掉。它自动变成“新的优先”，但只能存约 128 对。`,
  caption: 'd = 128；key 是随机单位向量，value 的各分量独立、均值 0、方差 1；delta 规则取 β = 1、不衰减（α = 1）。每一种写入条数用 16 个随机种子取平均，差多少 = ‖S k − v‖ ÷ ‖v‖，100% 相当于什么都没读出来，超过 110% 的柱子画成红色。真实模型里 key、value 和 β 是学出来的，不是随机数，这里只看两种写法本身的差别。脚本：scripts/gated-deltanet/delta_widgets.py。',
};

export const deltaCapacityText = widgetText('DeltaCapacity', { zh });
