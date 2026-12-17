// A strip describes access to the prefix, not a mutually exclusive list of
// components. Keep the storage keys for colors, positions and reverse lookups.
import type { Locale } from './index';
import type { Model } from '../data/models';
import { layerKey } from '../data/model-readings.ts';

const labels: Record<string, [name: string, zh: string, en: string]> = {
  gqa: ['GQA', '查询头分组共享 K、V', 'Groups of queries share keys and values'],
  mla: ['MLA', '逐位置保存压缩表示', 'One latent record per position'],
  dsa: ['DSA', '按位置筛选前文', 'Select individual positions'],
  kpool: ['DSA · KPool', '每 4 个位置合成 1 个索引键', 'Pool four positions per index key'],
  csa: ['CSA', '每 4 个位置写一条记录，再筛选', 'Write every four positions, then select'],
  'csa2-full': ['CSA2 Full', '生成全局 KV 和索引键，独立选取', 'Produce global KV and index keys, then select'],
  'csa2-reindex': ['CSA2 Reindex', '复用全局 KV 和索引键，重新选取', 'Share global KV and index keys, then reselect'],
  'csa2-reuse': ['CSA2 Reuse', '沿用全局 KV 与已选位置', 'Reuse global KV and selected positions'],
  hca: ['HCA', '每 128 个位置写一条全局记录', 'One global record per 128 positions'],
  qsa: ['QSA', '逐位置保存 K、V', 'Keep keys and values at every position'],
  'gated-deltanet': ['Gated DeltaNet', '更新固定大小的状态', 'Update a fixed-size state'],
  kda: ['KDA', '每个键维度有独立的衰减门', 'Control decay per key dimension'],
  mamba: ['Mamba-2', '更新递推和卷积状态', 'Update recurrent and convolution states'],
};

export function layerReading(m: Model, kind: string, locale: Locale) {
  const zh = locale === 'zh';
  const target = layerKey(m, kind);
  const a = m.attention;
  if (target === 'attention') {
    return { name: zh ? '全局注意力' : 'Global attention', target,
      note: zh ? '可读全部前文' : 'Read the full prefix' };
  }
  if (kind === 'swa') {
    const localOnly = a.parts.includes('csa2');
    return { name: localOnly ? (zh ? '纯窗口' : 'Window only') : (zh ? '滑动窗口' : 'Sliding window'), target,
      note: zh ? `最近 ${a.slidingWindow} 个位置` : `Last ${a.slidingWindow} positions` };
  }
  if (kind === 'block-sparse') return { name: zh ? '分块稀疏' : 'Block sparse', target,
    note: zh ? `每个索引头至多选 ${a.indexBlocks} 块，含有效的当前块` : `Up to ${a.indexBlocks} blocks per index head, including the valid current block` };
  if (kind === 'sparse-gqa') return { name: zh ? '稀疏全局层' : 'Sparse global', target,
    note: zh ? '按索引摘要选区域，保留逐位置 KV' : 'Select regions by summary, keep per-position KV' };
  const label = labels[target === 'kpool' ? target : kind];
  if (!label) throw new Error(`Missing layer label: ${m.id}/${kind}`);
  return { name: label[0], target, note: label[zh ? 1 : 2] };
}
