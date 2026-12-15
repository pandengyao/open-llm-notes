// Text for src/components/widgets/CsaBlocks.svelte (DeepSeek-V4's compressed sparse attention: blocks of 4 tokens
// become entries, the indexer picks a few, a window keeps the recent tokens). The geometry stays in the component.
import { widgetText } from '../widget-text';

const zh = {
  aria: (pos: number, made: number, picked: number, window: number) => `第 ${pos} 个 token：已压好 ${made} 条，挑中 ${picked} 条，窗口 ${window} 个 token`,
  rows: { tokens: '原始 token', entries: '压缩条目', scores: '索引分数' },
  window: '窗口',
  pending: '还没压',
  position: '当前词的位置',
  positionValue: (n: number) => `第 ${n} 个 token`,
  positionShort: (n: number) => `第 ${n} 个`,
  legend: { current: '当前词', pending: '当前块里还没压的 token：只能从窗口看到', picked: '挑中的条目和它的 8 个来源', waiting: '还没攒满的块，没有条目' },
  stats: {
    made: { k: '已经压好的条目', k2: '每攒满 4 个 token 出 1 条；每条由这 4 个和前一块的 4 个合成' },
    picked: { k: '挑中的条目', k2: '示意挑 3 条；V4-Pro 每个词挑 1024 条，V4-Flash 挑 512 条' },
    window: { k: '窗口里原样看的 token', k2: '示意是最近 8 个；V4 每层都是最近 128 个' },
  },
  states: {
    made: (pos: number, block: number, from: number, to: number, picked: boolean) => `第 ${pos} 个 token 让第 ${block} 块攒满了：压缩器把第 ${from}–${to} 个 token 合成一条新条目，写进缓存，从这一步起索引器也能给它打分。${picked ? '它这次就被挑中了。' : '这次它的分数不够高，没被挑中。'}`,
    pending: (pending: number, picked: number) => `当前块攒了 ${pending} 个 token，还不到 4 个，不能压。这 ${pending} 个 token 暂存在压缩器的缓冲里，当前词只能从窗口看到它们；远处只用挑中的 ${picked} 条。`,
  },
  caption: '示意：40 个 token、窗口 8、挑 3 条、索引分数都是虚构的。压缩比 4、每条由相邻 8 个 token 合成、只有攒满的块才有条目，照 DeepSeek-V4 技术报告（arXiv 2606.19348）§2.3.1 式 11–12、16 和官方推理代码的 Compressor；第 1 条没有前一块，代码把缺的 4 个位置的打分设成 −∞，所以只由 4 个 token 合成。挑中的条目和窗口里的 token 在同一次 softmax 里一起参与注意力（§2.3.3）。',
};

export const csaBlocksText = widgetText('CsaBlocks', { zh });
