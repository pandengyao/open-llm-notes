// Text for src/components/widgets/DsaPick.svelte (DeepSeek Sparse Attention: the indexer scores all 4096 earlier
// tokens and the top k get full attention). The cost model stays in the component.
import { widgetText } from '../widget-text';

const zh = {
  k: '挑几个', // followed by k
  kValue: (k: number) => `挑 ${k} 个`,
  tickNotes: { v32: '（V3.2）', all: '（全看）' },
  earliest: '最早',
  current: '当前词 →',
  aria: (k: number) => `4096 个前文 token 里挑出分数最高的 ${k} 个`,
  legend: { picked: '选中：做完整注意力', skipped: '跳过：只被索引器打过分（颜色浓淡 = 分数高低）', stored: '不管选没选中，K、V 都在缓存里' },
  stats: {
    picked: { k: '做完整注意力的 token', k2: (far: number, inSpans: number, total: number) => `其中离当前词 512 个以外的 ${far} 个；远处 4 段相关内容挑中 ${inSpans} / ${total}` },
    cost: { k: '这一步的注意力计算，占不做选择时的', k2: '索引器给 4096 个都打分，约占不做选择时的 6%，k 再小也省不掉' },
    stored: { k: '缓存里存着的 token', k2: '下一个词要挑的可能是别的，所以一个也不能丢；还要另存索引用的 key' },
  },
  states: {
    all: (cost: number) => `k 等于前文长度：全部 token 都选中，主注意力一点没少，还多了一遍索引器打分，计算是不做选择时的 ${cost}%。前文比 k 短时，DSA 只有开销。`,
    few: (k: number, cost: number, indexer: number, total: number, inSpans: number) => `只挑 ${k} 个：计算降到不做选择时的 ${cost}%，其中索引器占 ${indexer}%，这部分不随 k 下降。挑得太少，远处相关的 ${total} 个 token 只挑中 ${inSpans} 个，打分稍有误差就会漏掉要找的内容。`,
    some: (k: number, cost: number, skipped: number) => `挑 ${k} 个：主注意力只算这 ${k} 个，计算是不做选择时的 ${cost}%。被跳过的 ${skipped} 个 token 还在缓存里，下一个词可能就要挑它们。`,
  },
  caption: '示意：4096 个格子是一个查询词的前文，从左上（最早）到右下（紧挨当前词）。分数是虚构的：近处偏高，远处放了 4 段相关内容，再加随机起伏；真实索引器的分数由训练学出。计算比例按 DeepSeek-V3.2 一层、生成一步的乘加次数（scripts/dsa/dsa_cost.py）：吸收后的主注意力每个 token 139,264 次，索引器每个 token 8,256 次，另加挑不挑都要算的吸收固定部分 16,777,216 次；没有折算索引器用 FP8 更便宜这一点。',
};

export const dsaPickText = widgetText('DsaPick', { zh });
