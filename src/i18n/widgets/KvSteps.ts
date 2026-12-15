// Text for src/components/widgets/KvSteps.svelte (generating a sentence step by step with and without a KV cache). The
// example sentence and its tokenization are data in the component; the sentences here quote it.
import { widgetText } from '../widget-text';
import type { Rich } from '../widget-text';

const zh = {
  steps: { prompt: '读提示词', append: (w: string) => `接上“${w}”` },
  modesLabel: '要不要缓存',
  noCache: '没有缓存',
  cache: '有缓存',
  stepsLabel: '生成到哪一步',
  stats: {
    q: { k: '这一步算的 q', k2: (step: number, cache: boolean, t: number) => (step === 0 ? '提示词每个词一个' : cache ? '只有新词自己的' : `其中 ${t - 1} 个是重算`) },
    kv: { k: '这一步算的 k、v', k2: (step: number, cache: boolean, t: number) => (step === 0 ? '提示词每个词一组' : cache ? `另外 ${t - 1} 组从缓存读` : `${t} 组都要算，其中 ${t - 1} 组是重算`) },
    dots: { k: '这一步的 q·k 打分', k2: (step: number, cache: boolean, now: number, sum: number, other: number) => (step === 0 ? `提示词的下三角，${now} 次` : `累计 ${sum} 次；${cache ? '没有缓存' : '有缓存'}累计 ${other} 次`) },
  },
  states: {
    prompt: (cache: boolean) => `先把提示词“我昨天在书店”一次读完：4 个词可以同时算，矩阵的 4 行都要算，最后一行的输出用来预测“买”。${cache ? '同时把这 4 组 k、v 存进缓存。' : '点“下一步”，看接上“买”以后会怎样。'}`,
    redo: (w: string, rows: number): Rich => [`接上“${w}”以后，整句又从头算了一遍。前 ${rows} 行和它们的 k、v `, { cls: 'bad-t', text: '和上一步一模一样' }, '：前面的词看不到后面的词，新词来了，它们的结果不会变。'],
    cached: (w: string, t: number): Rich => [`只算最后一行：“${w}”的 q 和 ${t} 个 k 打分，按权重把 v 加起来。前面词的 k、v 从缓存里读；`, { cls: 'good-t', text: '它们的 q 只在自己那一行用过一次' }, '，以后没有哪一行会再用，所以不用存。'],
  },
  next: (last: boolean) => (last ? '从头再来' : '下一步 →'),
  windowLabel: 'K、V 缓存和注意力打分矩阵',
  matLabel: (step: string, cache: boolean, q: number, dots: number, stored: number) => `${step}，${cache ? '有缓存' : '没有缓存'}：这一步算了 ${q} 个 q、${q} 组 k 和 v、${dots} 次 q·k，缓存里有 ${stored} 组`,
  heads: { keys: '被看的词', rows: '正在算的词', cells: '每格是一次 q·k 打分', out: '这一层的输出' },
  roles: { k: '和 q 比', v: '按权重相加' },
  cacheNote: { first: (p: number) => `存入 ${p} 组`, later: (t: number) => `已有 ${t - 1} 组，新存 1 组`, none: '每一步重算全部 k、v' },
  via: '后面的层',
  mask: '右上角：看不到后面的词',
  side: { cached: ['前几步算过', '用完不存'], redo: ['重复计算', '和上一步一样'] },
  legend: { fresh: '实心：这一步新算', cached: '斜线：从缓存读', gone: '虚线框：用完不存', redo: '红框：和上一步重复' },
  caption: '图里只画了一层里的一个注意力头。每一行是一个正在算的词：用它的 q 和前文每个词的 k 打分（一格一次），分数经 softmax 变成权重，再按权重把 v 加起来，得到这一层的输出 o，o 再送进后面的层。前面的词看不到后面的词，所以只有下三角。“了一”在 Qwen3 的分词里是一个 token。真实模型的每一层、每一组 KV 头都有这样一份 k、v，下面的计算器把它们加起来。',
};

export const kvStepsText = widgetText('KvSteps', { zh });
