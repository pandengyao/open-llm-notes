// Text for src/components/widgets/SpecAccept.svelte (three ways to handle a draft token at one position, and the output
// distribution each gives). The probabilities stay in the component; the five words are illustrative.
import { widgetText } from '../widget-text';

const zh = {
  words: ['好', '热', '冷', '不错', '糟'],
  ways: {
    raw: { label: '草稿直接用', note: '草稿全收。快是快了，可输出按草稿的分布走：“好”从 45% 变成 70%，“热”和“冷”被压低。草稿的偏好混进了结果。' },
    match: { label: '各抽一个，相同才收', note: '大模型自己也抽一个，和草稿一样才收下，不一样就用大模型抽的。输出分布是对的，可只有 36% 的时候能收下草稿，大多数草稿都浪费了。' },
    spec: { label: '投机采样', note: '草稿比大模型更爱“好”（70% 对 45%），只按 45/70 的概率收下；其余词草稿给得不比大模型多，全收。被拒的 25% 从大模型多出来的部分（“热”“冷”）里重抽。合起来正好是大模型的分布。' },
  },
  waysLabel: '怎么处理草稿模型猜的词',
  colsLabel: (items: string[]) => `五个词的输出概率：${items.join('，')}`,
  target: (p: string) => `大模型 ${p}`,
  draft: (p: string) => `草稿 ${p}`,
  pair: (p: string, q: string) => `大 ${p} · 草 ${q}`,
  out: (p: string) => `输出 ${p}`,
  legend: { kept: '收下草稿得到的', redraw: '不收时由大模型补的', p: '大模型自己的概率 p', q: '草稿的概率 q' },
  stats: {
    accept: { k: '草稿被收下的概率', k2: '越高，大模型一次前向能多出越多个词' },
    dev: { v: (pp: number | null) => (pp !== null ? `差 ${pp} 个百分点` : '完全一样'), k: '输出分布和大模型自己采样比', k2: '按每个词的最大差别算' },
  },
  // The script path sits between the two parts, set as code in the component
  caption: ['示意数据：一个位置上，大模型和草稿模型的概率分布是手写的，已经按同样的温度、top-p 调整过。柱子是输出每个词的概率：实色是“草稿猜了这个词并被收下”，灰色是“草稿被拒、大模型补了这个词”。投机采样的规则见 Leviathan 等 2022（arXiv 2211.17192）§2.3 与 Chen 等 2023（arXiv 2302.01318）。数值和 20 万次抽样的验证见 ', '。'],
};

export const specAcceptText = widgetText('SpecAccept', { zh });
