// Text for src/components/widgets/MhaHeads.svelte (16 heads with 16 weightings against one averaged weighting, on
// Qwen3-0.6B-Base). The sentence's tokens come from the data file; the text names the last one, “小说”.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  modesLabel: '几套注意力分配',
  modes: { many: '16 个头，各一套', one: '只允许一套（16 套取平均）' },
  layersLabel: '看哪一层',
  layersLead: '第几层',
  layer: (n: number) => `第 ${n} 层`,
  aria: (one: boolean) => `${one ? '一套' : '16 套'}注意力权重：当前词“小说”对句子里每个词的权重`,
  startHead: '开头拿走',
  topHead: '最大的给了',
  head: (i: number) => `头 ${i}`,
  distinctUnit: '个',
  stats: {
    distinct: { k: '16 个头的句内最大权重落在几个不同的词上（不含开头）', k2: (one: boolean, top: string) => (one ? `都给了“${top}”：只有一套权重，只能有一个最大的` : '每个头只有一套权重，各自挑出一个最大的') },
    tv: { k: (one: boolean) => (one ? '每个头的句内分配平均要改变多少' : '任意两个头的句内分配平均相差多少'), k2: '去掉开头后重新归一，再算总变差距离：0 表示完全一样，1 表示毫无重叠' },
  },
  layerChanged: (n: number) => `换到第 ${n} 层：`,
  toOne: '换成一套：',
  states: {
    one: (start: number, loss: string): Rich => [`16 行连同开头一列变得一模一样，每个头都把 ${start}% 放在开头。每个头原来在句内的分配（去掉开头再归一），平均要把 ${loss} 的权重挪到别的词上，才能变成这一套；取回来的 `, { i: 'v' }, ' 也只剩这一种加权平均。'],
    many: (distinct: number, tv: string) => `同一个词、同一时刻，16 个头各有一套权重，句内最大的分别落在 ${distinct} 个不同的词上，两个头平均相差 ${tv}。`,
    sink: (start: number) => `这一层平均有 ${start}% 的权重放在开头上（sink），表里没有算进去。`,
  },
  caption: ['真实数据：Qwen3-0.6B-Base，句子“我昨天在书店买了一本小说”，前面加了一个 <|endoftext|> 当开头，当前词是最后一个词“小说”。每格是这个头给这个词的权重（%，小于 5% 不写数字），已经去掉开头标记、在句子的 8 个词里重新归一；开头拿走的份额写在左边一列。这个模型 16 个 query 头共用 8 组 K、V，相邻两个头的 K、V 是同一份，但 ', { i: 'q' }, ' 不同，权重也不同。“只允许一套”只是把 16 个头含开头标记的完整权重取平均，再按同样的口径拆出开头一列和句内各词，不是重新训练的单头模型：单头模型自己会学成什么样，这里没有测。'] as Rich,
};

export const mhaHeadsText = widgetText('MhaHeads', { zh });
