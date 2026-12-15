// Text for src/components/widgets/AttnRoles.svelte (what q, k and v each do: turn one word's k, change its v). The
// four example words are part of the text; their k directions and v values stay in the component.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  words: ['书店', '昨天', '买', '小说'], // the first is the word the sliders control
  kSlider: ['转“书店”的 ', { i: 'k' }, '（它怎么被找到）'] as Rich,
  vSlider: ['改“书店”的 ', { i: 'v' }, '（被选中时交出什么）'] as Rich,
  aria: (deg: string) => `当前词的 q 指向右方，四个词的 k 各指向一个方向，“书店”的 k 指向 ${deg}`,
  tableLabel: '每个词的权重和 v',
  weightHead: '权重（q·k 打分后 softmax）',
  output: ['输出 ', { i: 'o' }] as Rich,
  outputSum: ['= Σ 权重 × ', { i: 'v' }] as Rich,
  stats: {
    weight: { k: '“书店”拿到的权重', k2: (pct: string) => `一开始 ${pct}%` },
    output: { k: ['输出 ', { i: 'o' }] as Rich, k2: (v: string) => `一开始 ${v}` },
  },
  states: {
    start: ['拖动上面任意一个滑块。', { i: 'k' }, ' 的方向越靠近 ', { i: 'q' }, '，打分越高；', { i: 'v' }, ' 不参与打分。'] as Rich,
    k: (pct: string, ratio: string): Rich => ['转 ', { i: 'k' }, `：“书店”的权重变成 ${pct}%，别的词的权重跟着重新分配（“买”和“小说”之间的比例仍是 ${ratio}，没变）。“书店”的 `, { i: 'v' }, ' 没动，输出变了是因为它被取走的份额变了。'],
    v: ['改 ', { i: 'v' }, '：每个词的权重和刚才完全一样，因为 ', { i: 'v' }, ' 不进 q·k 打分。输出变了，是“书店”这一份取回的内容变了。'] as Rich,
  },
  reset: '恢复初始',
  caption: ['示意：', { i: 'd' }, ' = 2，当前词的 ', { i: 'q' }, ' = (2, 0)，每个词的 ', { i: 'k' }, ' 长度都是 2，分数 = ', { i: 'q' }, '·', { i: 'k' }, ' / √', { i: 'd' }, '；', { i: 'v' }, ' 用一个数代替一个向量。四个词的 ', { i: 'k' }, ' 方向和 ', { i: 'v' }, ' 是手工设定的，不是从模型里取的。'] as Rich,
};

export const attnRolesText = widgetText('AttnRoles', { zh });
