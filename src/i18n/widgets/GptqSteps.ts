// Text for src/components/widgets/GptqSteps.svelte (two weights, two calibration inputs: rounding each weight on its own
// versus GPTQ's compensation). The weights and grid stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  // Each step: button label and the sentence under the figure
  steps: {
    rtn: [
      { label: '原来的权重', note: '两个权重都是 0.4，输出就是原来的 [0.8, 0.4]，误差 0。格点只有 0 和 1（步长 1），0.4 落在中间偏 0 的地方。' },
      { label: '量化第 1 个', note: '第 1 个权重取最近的格点 0。它只在样本 1 上有输入，所以样本 1 的输出少了 0.4，样本 2 不受影响。' },
      { label: '（不补偿）', note: '各自取整不看输入，第 2 个权重原样不动，误差还是 0.40。' },
      { label: '量化第 2 个', note: '第 2 个也取最近的格点 0。两条样本的输出都成了 0，误差 0.89。每个权重各自的误差都已经最小，输出误差却没有最小：GPTQ 走完是 0.63。' },
    ],
    gptq: [
      { label: '原来的权重', note: '两个权重都是 0.4，输出就是原来的 [0.8, 0.4]，误差 0。格点只有 0 和 1（步长 1），0.4 落在中间偏 0 的地方。' },
      { label: '量化第 1 个', note: '和各自取整一样：第 1 个权重取最近的格点 0，样本 1 的输出少了 0.4，误差 0.40。' },
      { label: '补偿第 2 个', note: '还没量化的第 2 个权重加 0.2，变成 0.6：在第 1 个已经是 0 的前提下，这是让两条样本平方误差之和最小的值。误差从 0.40 降到 0.28。' },
      { label: '量化第 2 个', note: '0.6 离 1 更近，取 1。最后误差 0.63，比各自取整的 0.89 小，但不是 0：补偿只能减小误差，不能保证消掉。' },
    ],
  },
  plotLabel: (w1: number, w2: number, y1: string, y2: string) => `两个权重分别是 ${w1} 和 ${w2}，两条样本的输出是 ${y1} 和 ${y2}，原来是 0.8 和 0.4`,
  weights: '权重和格点',
  output: '这一层的输出',
  sample: (n: number) => `样本 ${n}`,
  refLine: '虚线 = 原输出',
  modesLabel: '做法',
  modes: { rtn: '各自取整（RTN）', gptq: 'GPTQ：量化一个，补偿后面的' },
  stepsLabel: '步骤',
  next: (last: boolean) => (last ? '从头再来' : '下一步'),
  stats: {
    err: { k: '输出误差 ‖ŵX − wX‖', k2: '两条样本输出差的平方和再开方' },
    final: { vs: (x: string) => `对比 ${x}`, k: '这种做法走完三步的误差', k2: '后面的小字是另一种做法走完的误差' },
  },
  caption: '示意数据（不是模型实测）：一行两个权重，两条校准输入。通道 1 只在样本 1 上有输入，通道 2 两条样本都有，所以样本 1 的输出是 w₁ + w₂，样本 2 是 w₂。格点固定在整数上（步长 1）。补偿量按 GPTQ 的公式算：δw₂ = −e₁ · [H⁻¹]₁₂ / [H⁻¹]₁₁ = −0.4 × (−0.5) / 1 = 0.2，其中 H = 2XXᵀ。脚本 scripts/gptq/two_columns.py。',
};

export const gptqStepsText = widgetText('GptqSteps', { zh });
