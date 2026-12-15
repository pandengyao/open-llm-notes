// Text for src/components/widgets/ResidualDepth.svelte (two orthogonal inputs through a deep untrained stack, plain
// versus residual). The measured toy numbers stay in the component's data.
import { widgetText } from '../widget-text';

const zh = {
  stripsLabel: (n: number, self: string, pair: string) => `穿过 ${n} 层以后，输出和自己输入的余弦 ${self}，两个输出之间的余弦 ${pair}`,
  headIn: '输入（两个互相垂直的向量）',
  headOut: (n: number) => `穿过 ${n} 层以后`,
  layers: (n: number) => `${n} 层`,
  modesLabel: '怎么堆',
  modes: { plain: '普通堆叠：每层整个换掉', res: '残差：每层只加一个改动量' },
  depth: '层数',
  stats: {
    self: { k: '输出 A 和输入 A 的余弦', k2: (med: string) => `1 是方向没变，0 是方向正交；32 个随机网络的中位数 ${med}` },
    pair: { k: '输出 A 和输出 B 的余弦', k2: (med: string) => `输入时是 0；越接近 1，两个输出的方向越难区分。中位数 ${med}` },
    rms: { k: '输出的均方根', k2: '输入是 1。数值没有消失，也没有爆炸' },
  },
  states: {
    plainOne: '只过 1 层，输出的方向就和输入几乎正交（每层都整个换掉向量），方向变了不等于丢了信息；A、B 的输出还分得开。往右拖，看更深时会怎样。',
    plainMid: (n: number, pair: string) => `${n} 层以后，两个本来垂直的输入，输出的余弦已经到 ${pair}：越来越像同一个向量。`,
    plainDeep: (n: number) => `${n} 层以后，A 和 B 的输出方向几乎一样：这个没训练过的网络对这两个输入的区分已经很弱。均方根一直是 1，问题不在数值大小。`,
    resShallow: (n: number) => `每层只加一个小改动，${n} 层以后输出仍然主要是输入本身，A、B 也分得开。切回“普通堆叠”比一比。`,
    resDeep: (n: number, self: string) => `${n} 层的改动累积起来，输出离输入远了一些（余弦 ${self}），A、B 仍分得开；训练会决定每层加什么。`,
  },
  caption: '示意：宽 48 维、随机初始化、没训练过的网络，权重按 He 初始化，不加偏置。普通堆叠每层是“线性变换 + ReLU + RMSNorm”；残差每层是 Pre-Norm 的两层小网络，输出乘 0.15 再加回主干。图上是一套随机权重的结果，小字是 32 套的中位数。脚本在 scripts/residual/depth_toy.py。',
};

export const residualDepthText = widgetText('ResidualDepth', { zh });
