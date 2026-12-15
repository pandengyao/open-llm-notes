// Text for src/components/widgets/DeltaWrite.svelte (writing into a 4 × 4 state under plain accumulation and the delta
// rule). In `states`, k_A, v_C, S and similar are formula notation: the component renders them as italic letters with
// subscripts, so write them the same way in every locale.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  modesLabel: '写入规则',
  modes: { sum: '直接累加（线性注意力）', delta: 'delta 规则' },
  ruleName: { sum: '直接累加', delta: 'delta 规则' },
  stepsLabel: '写到哪一步',
  steps: ['写入 A', '写入 B', '写入 C', '改写 A'],
  // errors: one per key A, B, C; a percentage such as "12%", or null if that key has not been written yet
  aria: (rule: string, step: number, errors: (string | null)[]) => `${rule}，第 ${step} 步：用 A、B、C 读回的误差分别是 ${errors.map((e) => e ?? '未写入').join('、')}`,
  keysNote: 'A 与 B 正交；A 与 C 的余弦是 0.6',
  matrixHead: '状态 S（v 维 × k 维）',
  column: '列',
  changedLegend: '这一步改动过的格子',
  readHead: '用 key 读回 S k',
  error: (pct: string) => `差 ${pct}%`,
  notYet: '还没写',
  readLegend: ['读出的 S k', '该对应的 v'],
  statLabel: (key: string): Rich => ['用 ', { i: 'k' }, { sub: key }, ' 读回来差多少'],
  statExact: '读出的正是该对应的 v',
  statUnwritten: '这个 key 还没写入',
  states: {
    sum: [
      'S 从全 0 开始。写入就是把 v_A k_Aᵀ 加进去：k_A 只有第 1 维是 1，v_A 整个落进第 1 列。用 k_A 读，S k_A 取出的正是第 1 列。',
      'k_B 和 k_A 正交，v_B 落进第 2 列，和第 1 列互不相干，A、B 都读得准。',
      'k_C 和 k_A 的余弦是 0.6，v_C k_Cᵀ 有一部分落进第 1 列：用 k_A 读会多出 0.6 × v_C。反过来用 k_C 读，也混进了 0.6 × v_A。',
      '同一个 key 再写一次，累加只会把新值叠在旧值上：用 k_A 读出的是旧值 + 新值 + 0.6 × v_C。累加没有“改写”这个动作。',
    ],
    delta: [
      'S 从全 0 开始，用 k_A 读出的预测是 0，预测错的部分就是整个 v_A，写进第 1 列。第一次写入和累加完全一样。',
      'k_B 下的预测也是 0（第 2 列是空的），写入整个 v_B。正交的 key 互不干扰。',
      '先用 k_C 读出 S 的预测（0.6 × v_A），只写入 v_C − 0.6 × v_A。写完用 k_C 读正好是 v_C；但改动沿着 k_C 也落进了第 1 列，A 被拉偏 0.6 ×（v_C − 0.6 × v_A）。',
      '再写 A：预测是被 C 拉偏过的第 1 列，只写入新值和它的差。这里 k_A 只有第 1 维非零、β = 1，所以第 1 列整列换成新值，A 读回来是准的；一般的 key 会同时改动好几列。这次改动又拉偏了和 k_A 不正交的 C。',
    ],
  },
  next: '下一步 →',
  restart: '从头再来',
  caption: '示意：手工取的 4 维 key 和 value，key 都是单位向量。delta 规则取 β = 1、不衰减（α = 1）；真实模型的 β 在 0 到 1 之间，由当前词算出来，key 也是 128 维。“差多少”是读出值和该对应的 value 之差的长度，除以 value 的长度；100% 相当于什么都没读出来。两种规则的数都在浏览器里按公式现算。',
};

export const deltaWriteText = widgetText('DeltaWrite', { zh });
