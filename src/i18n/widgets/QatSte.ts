// Text for src/components/widgets/QatSte.svelte (QAT on the two-weight GPTQ example: the true derivative of round
// is 0, the straight-through estimator treats it as 1). The training path and errors stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  // The sentence under the figure: true derivative (start, later), STE (start, early, middle, end)
  notes: {
    real0: '前向用的是 q(w) = [0, 0]，误差 0.89。round 在每个格子里是平的，导数是 0，反向传回来的梯度也是 0。',
    real: (step: number) => `走了 ${step} 步，浮点权重还是 [0.40, 0.40]：每一步的梯度都是 0，权重一步也没动。用真实导数训练，量化后的模型什么也学不到。`,
    ste0: '起点和 RTN 一样：浮点权重 [0.4, 0.4]，前向取到格点 [0, 0]，误差 0.89。STE 把取整的导数当成 1，梯度照常传给浮点权重。',
    early: (step: number, cell: string, err: string) => `第 ${step} 步：梯度按前向的误差推动浮点权重，学习率还大，一步就跨过了取整的边界，前向取到 ${cell}，误差 ${err}。`,
    mid: (step: number, hops: number, cell: string, lr: string) => `第 ${step} 步：浮点权重被推到 0.5 的边界附近来回跳，前向用的格点已经换了 ${hops} 次（现在是 ${cell}）。学习率在变小（${lr}），跳的幅度跟着变小。`,
    end: (cell: string, err: string, w1: string, w2: string) => `学习率降到 0，停在 ${cell}，误差 ${err}：这是 4 个格点组合里最好的一个，RTN 的 [0, 0] 是 0.89。浮点权重停在 [${w1}, ${w2}]，紧贴着取整的边界。`,
  },
  modesLabel: '反向传播用哪种导数',
  modes: { real: '用 round 的真实导数', ste: 'STE：把导数当成 1' },
  steps: '训练步数',
  stepN: (n: number) => `第 ${n} 步`,
  plotLabel: (w1: string, w2: string, cell: string, err: string) => `浮点权重 [${w1}, ${w2}]，前向用的格点 ${cell}，误差 ${err}`,
  cellErr: (err: string) => `误差 ${err}`,
  axis: '浮点权重 w₁',
  stats: {
    w: { k: '浮点权重 w（训练时一直存着）', k2: '起点 [0.40, 0.40]' },
    q: { k: '前向实际用的 q(w)', k2: (hops: number) => `格点换了 ${hops} 次` },
    err: { k: '前向的输出误差', k2: 'RTN 是 0.89；最好的格点组合是 0.45' },
  },
  caption: '示意数据（不是模型实测），和 GPTQ 页同一组两权重例子：样本 1 的输出是 w₁ + w₂，样本 2 是 w₂，原输出 [0.8, 0.4]，格点步长 1。每个方格是一个“取整以后落到同一组格点”的区域，方格里写的是前向用这组格点时的输出误差。损失取这一层的输出平方误差（真正的 QAT 用整个模型的训练损失）；学习率按余弦从 0.15 降到 0，共 40 步。换成 0.1 或 0.2，最后停在 [0, 1]（误差 0.63），也比 RTN 好，但没有落到最好的格子。脚本 scripts/qat/ste_toy.py。',
};

export const qatSteText = widgetText('QatSte', { zh });
