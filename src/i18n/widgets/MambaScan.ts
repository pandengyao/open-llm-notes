// Text for src/components/widgets/MambaScan.svelte (Mamba's selective scan). Formulas (1 − a, a = e^−Δ) and the token
// names A, B, C stay in the component; functions only place the computed numbers in a sentence.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  options: ['固定 Δ = 0.1', '固定 Δ = 2', '选择性：Δ 由当前词算'],
  optionsLabel: 'Δ 怎么取',
  aria: (option: string, content: string, filler: string) => `${option}：第 12 步的状态里，要记的 A、B、C 合计占 ${content}%，填充词占 ${filler}%`,
  // Wide drawing: labels in the left column, notes to the right of the matrix
  writeShare: '写入比例', // followed by the formula 1 − a
  keep: '留下', // followed by the formula a = e^−Δ
  tokens: '输入的词',
  step: (i: number) => `第 ${i} 步`,
  lastState: '第 12 步的状态',
  lastShare: '各词占多少（%）',
  cellNote: ['第 i 行第 j 列：', '第 j 个词在第 i 步', '的状态里占多少'],
  // Narrow drawing (phones): labels on lines of their own
  aValues: (selective: boolean, marked: string, filler: string) => (selective ? `：A、B、C 是 ${marked}，其余 ${filler}` : `：每个词都是 ${marked}`), // follows a = e^−Δ
  tokensShort: '词',
  rowNote: '第 i 行：第 i 步的状态里各词占多少',
  lastRow: ['第 12 步的状态', '：各词占多少（%）'] as [strong: string, rest: string],
  stats: [
    { k: 'A、B、C 合计占多少', k2: '第 12 步的状态里，3 个要记的词的权重之和' },
    { k: '9 个填充词合计占多少', k2: '其余是初始状态 0 留下的空位' },
    { k: '最早的 A 还剩多少', k2: 'A 写入时的 1 − a，乘上之后每一步的 a' },
  ],
  // One sentence per option; content, filler and last are percentages
  states: [
    (content: string, filler: string) => `所有词用同一个 Δ = 0.1：每个词都写进一点，旧内容每步留 0.905。到第 12 个词，A、B、C 合计只占 ${content}%，9 个填充词占 ${filler}%：模型分不出哪个词该记。矩阵每条斜线上的数都一样，权重只看隔了几个词，这就是一个卷积。`,
    (content: string, _filler: string, last: string) => `Δ = 2：旧内容每步只留 0.135，新词几乎整个覆盖状态。到第 12 个词，状态里 ${last}% 是最后一个填充词，A、B、C 合计约 ${content}%。固定的 Δ 只能在“每个都记一点”和“只记最后一个”之间挑，不能按内容挑。`,
    (content: string, filler: string) => `Δ 由当前词算出：A、B、C 的 Δ 是 0.7，写进一半；填充词的 Δ 只有 0.005，几乎不写，旧状态原样通过。到第 12 个词，A、B、C 合计占 ${content}%，填充词只占 ${filler}%。斜线上的数不再相等：权重取决于中间经过了哪些词，不再是卷积。`,
  ] as ((content: string, filler: string, last: string) => string)[],
  caption: [
    '示意：一个通道、状态只有 1 维（A = −1、B = 1），Δ 是手工取的；上面的柱子是每个词写进状态的比例 1 − a，a = e',
    { sup: '−Δ' },
    ' 是旧状态留下的比例。真实的 Mamba 里 Δ 由当前词经一个线性层和 softplus 算出，状态有 N 维（Mamba-2 常取 64 到 256），B、C 也随词变，决定写进状态的哪几维、读哪几维。矩阵里每格的深浅按权重的平方根画，小权重也看得见；最后一行的数是百分比。',
  ] as Rich,
};

export const mambaScanText = widgetText('MambaScan', { zh });
