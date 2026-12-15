// Text for src/components/widgets/NopeCount.svelte (how a causal mask plus a start token lets an attention head without
// positional encoding tell positions apart). ⟨bos⟩, 1/n and the values stay in the component.
import { widgetText } from '../widget-text';

const close = 'softmax 求的是平均，不是个数，遮罩自己数不出前面有几个词。';
const anchor = '遮罩决定平均几个，起始标记给了一个可数的锚。';

const zh = {
  filler: '啊', // the repeated ordinary token
  maskLabel: '注意力遮罩',
  mask: '遮罩',
  masks: { causal: '因果：只看前文', bidirectional: '双向：前后都看' },
  inputLabel: '输入',
  input: '输入',
  inputs: { bos: '起始标记 + 7 个“啊”', plain: '8 个“啊”，没有起始标记' },
  aria: (distinct: number) => `8 个位置的输出，有 ${distinct} 种不同的值`,
  weightsHead: '注意力权重（行：当前词，列：被看的词）',
  weightsHeadNarrow: '注意力权重：行是当前词，列是被看的词',
  outputHead: '这个头的输出（每一行）',
  outputHeadNarrow: '输出',
  weightsNote: (bos: boolean) => (bos ? '每行看得见的格子平分权重；实色列（起始标记）value = 1，其余 0' : '每行看得见的格子平分权重；8 个词的 value 都是 0'),
  // The narrow drawing splits the note over two lines
  weightsNoteNarrow: ['每行看得见的格子平分权重；', (bos: boolean) => (bos ? '实色列（起始标记）value = 1，其余 0' : '8 个词的 value 都是 0')] as [string, (bos: boolean) => string],
  kinds: (n: number) => `${n} 种`,
  stats: { k: '8 个位置的输出有几种不同的值', k2: '8 种 = 这一层就能分出每个位置' },
  // The sentence under the readout: the current setting, and which toggle was flipped last
  state: (causal: boolean, bos: boolean, last: 'mask' | 'input' | null) => {
    if (causal && bos) {
      if (last === 'mask') return `换回因果遮罩：第 n 行只看前 n 个词，权重各 1/n，只有起始标记的 value 是 1，输出变成 1/n，8 行各不相同。${anchor}`;
      if (last === 'input') return `遮罩没变，开头换回起始标记：它的 value 是 1，第 n 行平均 n 个词，输出变成 1/n，8 行各不相同。${anchor}`;
      return `第 n 行看得见 n 个词，权重各 1/n，只有起始标记的 value 是 1，所以输出正好是 1/n。位置是遮罩和起始标记一起给的：${anchor}`;
    }
    if (causal && !bos) {
      if (last === 'mask') return `换成因果遮罩，输入还是 8 个“啊”：每行看到的个数不同了，可 value 全是 0，平均几个都是 0。${close}`;
      return `遮罩没变，只把起始标记换成同样的“啊”：value 全是 0，每行都在对相同的数求平均，平均 1 个和平均 8 个一样。${close}`;
    }
    if (!causal && bos) {
      if (last === 'input') return '遮罩还是双向，开头换回起始标记：每一行都看得见全部 8 个词，输出都是 1/8。每一行看到的集合一样，位置分不出来。';
      return '换成双向：每一行都看得见全部 8 个词，输出都是 1/8。起始标记还在，可每一行看到的集合一样，位置分不出来。';
    }
    if (last === 'input') return '遮罩还是双向，把起始标记换成同样的“啊”：所有行看到的完全相同，输出也完全相同，都是 0。';
    return '换成双向，输入是 8 个相同的“啊”：所有行看到的完全相同，输出也完全相同，都是 0。';
  },
  caption: '按 Kazemnejad 等（2023，arXiv:2305.19466）定理 1 的证明（附录 C.1）构造的一个注意力头：所有词的 key 相同，value 只在起始标记 ⟨bos⟩ 上为 1。这是“存在一组参数能做到”的证明，不是训练出来的模型，也不是说任何输入、任何参数下都会这样；普通词“啊”的 value 是 0，两档输入只差第一个词。后面的 FFN 把 1/n 换算成 n，图里没画。',
};

export const nopeCountText = widgetText('NopeCount', { zh });
