// Text for src/components/widgets/SinkExit.svelte (where surplus attention weight goes: plain softmax, a sink, an
// output gate). The six example words are part of the text; scores, v values and the gate formula stay in the component.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  words: ['我', '昨天', '在', '书店', '买', '了一'], // the fourth is the one whose relevance the slider raises
  modes: { plain: '普通 softmax', sink: '加一个 sink', gate: '输出门' },
  modesLabel: '多出来的权重怎么处理',
  relevance: '“书店”和当前词的相关度',
  relevanceValue: (r: number) => `分数加 ${r}`,
  relevanceEnds: ['没有相关的词', '非常相关'],
  aria: (withSink: boolean) => `当前词对 6 个词${withSink ? '和 sink' : ''}的注意力权重`,
  noV: '没有 v',
  stats: {
    sum: { k: '6 个真实词上的权重合计', k2: (withSink: boolean, sinkPct: string) => (withSink ? `其余 ${sinkPct}% 给了 sink` : '普通 softmax 和输出门：一定是 100%') },
    output: {
      k: (gate: boolean): Rich => ['输出（Σ 权重 × ', { i: 'v' }, `${gate ? ' × 门' : ''}）`],
      k2: (gate: boolean, gateValue: string, plain: string) => (gate ? `门 = ${gateValue}` : '没有任何词相关时，普通 softmax 的输出是 ' + plain),
    },
  },
  // r is the added score; top the word with the largest weight
  states: {
    plain: (r: number, top: string) => (r === 0 ? '没有词特别相关，全部权重仍必须分给这 6 个真实词，输出是它们 v 的加权平均，哪怕其中没有当前词要找的东西。' : `“书店”的分数加了 ${r.toFixed(1)}，权重集中到“${top}”，输出向它的 v 靠拢。`),
    sink: (r: number, sinkPct: string, plain: string, out: string) => (r === 0 ? `没有词特别相关，权重大部分去了 sink（${sinkPct}%）。sink 没有 v，所以输出从普通 softmax 的 ${plain} 降到 ${out}：让给 sink 的那份什么都不取。` : `“书店”的分数加了 ${r.toFixed(1)}，它的权重从 sink 那里抢了回来，sink 剩 ${sinkPct}%。权重变了，是因为分母里多了一项。`),
    gate: (r: number, gate: string) => (r === 0 ? `门不进 softmax：同样的分数下，6 个词的权重和普通 softmax 一样。输出被门压小了（门 = ${gate}）：门管的是取回来的东西用多少，不管权重怎么分。` : `权重仍和普通 softmax 一样，只有输出被门乘了 ${gate}。相关度越大，门越开。`),
  },
  caption: (sink: number): Rich => ['示意：6 个词的分数、', { i: 'v' }, `、sink 的数（固定为 ${sink}）和门的形式（门 = sigmoid(相关度 − 2.5)）都是手工设定的，不是从模型里取的；`, { i: 'v' }, ' 用一个数代替一个向量。真实模型里的门由当前词的向量算出，每个头的每个维度各一个；有了门以后，训练出来的打分也会和没有门时不同（见下文 Qwen 的实测），这里为了对比，三种做法用同一组分数。'],
};

export const sinkExitText = widgetText('SinkExit', { zh });
