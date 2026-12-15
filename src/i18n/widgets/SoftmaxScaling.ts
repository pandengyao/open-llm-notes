// Text for src/components/widgets/SoftmaxScaling.svelte (softmax weights as the head dimension grows, under no
// scaling, √d and d). The formulas q·k, q·k / √d and q·k / d stay in the component.
import { widgetText, type Rich } from '../widget-text';

const sqrtD = { sqrt: 'd' };

const zh = {
  // “我昨天在书店买了一本小说” as Qwen3 splits it (8 tokens); the last one is the current token
  words: ['我', '昨天', '在', '书店', '买', '了一', '本', '小说'],
  modes: { none: '不缩放', sqrt: '除以 √d', d: '除以 d' }, // also the buttons' aria labels
  divideBySqrt: ['除以 ', sqrtD] as Rich, // the √d button
  modeNote: {
    none: (random: boolean): Rich => (random ? ['这里固定同一组向量，每往右一格，参与点积的分量多一倍，新加的分量可能换掉得分最高的词。单个样本可能变尖，也可能变平；', sqrtD, ' 描述的是很多样本的平均尺度。'] : ['不缩放时，原始点积随维度按 ', sqrtD, ' 变大。']),
    sqrt: (random: boolean): Rich => (random ? ['除以 ', sqrtD, ' 抵消了这份变大，拖动滑块时权重的起伏大致稳定。'] : ['示例里分数正好按 ', sqrtD, ' 变大，除以 ', sqrtD, ' 后完全抵消，所以拖动时不变；切到“随机向量”看真实点积。']),
    d: (_random: boolean): Rich => ['除以 d 缩过了头，维度越大，分数越挤在 0 附近。'],
  },
  dimension: ['每头维度 ', { i: 'd' }] as Rich,
  dims: (d: number) => `${d} 维`,
  dimsUnit: '维',
  commonBand: '每头常见维度',
  modeTitle: '缩放方式',
  sourceTitle: '分数来源',
  example: (letter: string) => `示例 ${letter}`,
  random: '随机向量',
  randomTitle: '第一组是预选的典型样本',
  redrawLabel: '换一组随机样本',
  redraw: '换一组',
  plotTitle: 'Softmax 权重',
  plotUnit: '（%）',
  plotKey: '均分基线 12.5%',
  aria: (top: string, pct: string) => `当前词对含自身的 8 个 token 的注意力权重，最大的是“${top}”，占 ${pct}%`,
  scoreKey: '词下方是送进 softmax 的分数', // followed by the formula
  stats: {
    max: { k: '最大的权重', k2: '8 个词平分是 12.5%' },
    sensitivity: { k: '权重对分数的敏感度', k2: '不必到 100%；本演示把 10% 以下算作饱和' },
  },
  comparisonHint: '保持维度和样本不变，切换缩放方式可对照这两个读数。',
  comparison: (max: string, sens: string): Rich => ['同一组分数不缩放时，最高权重 ', { b: max, cls: 'num' }, '，敏感度 ', { b: sens, cls: 'num' }, '。'],
  states: {
    collapse: (top: string) => `几乎全部注意力都给了“${top}”，softmax 已经饱和：分数变一点，权重几乎不动。`,
    flat: (min: string, max: string) => `权重在 ${min}% 到 ${max}% 之间，几乎一样平均，初始化时分不出哪个词更重要；softmax 没有饱和，模型可以把 q、k 学大。`,
    dull: (top: string) => `权重开始集中到“${top}”上，分数变一点，权重已经不太跟着动了。`,
    okDrag: '权重有高有低，分数变一点，权重也会跟着变。维度变大时分数差距也会变大，继续往右拖试试。',
    ok: '权重有高有低，分数变一点，权重也会跟着变。',
  },
  batch: (rms: string, root: string, bad: number, badScaled: number): Rich => ['这一组 8 个原始点积的均方根约 ', { b: rms, cls: 'num' }, '，', sqrtD, ' = ', { b: root, cls: 'num' }, '。另一批固定的 200 组里，不缩放时有 ', { b: String(bad), cls: 'num' }, ' 组低于 10%，除以 ', sqrtD, ' 后有 ', { b: String(badScaled), cls: 'num' }, ' 组。'],
  caption: '当前词是“小说”，最后一根柱子是它自己。每个词下方的小数字是送进 softmax 的分数。示例 A、B、C 只换各个词的分数；“随机向量”用真的随机向量算点积：第一组是为了便于观察预选的典型样本，“换一组随机样本”换一套新的随机数；下面 200 组的统计用的是另一批固定样本。',
};

export const softmaxScalingText = widgetText('SoftmaxScaling', { zh });
