// Text for src/components/widgets/CsaCost.svelte (per-step multiply-adds and per-layer cache of DSA, compression alone,
// and CSA as context grows). The formulas and dimensions stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  rows: {
    dsa: { label: 'DSA', sub: 'V3.2：每个 token 都存、都打分，挑 2048 个', perEntry: '每个 token 576 + 128 个数' },
    comp: { label: '只压缩', sub: '每 4 个 token 1 条，全部都看', perEntry: '每 4 个 token 512 个数' },
    csa: { label: 'CSA', sub: 'V4-Pro：每 4 个 token 1 条，挑 1024 条，加窗口', perEntry: '每 4 个 token 512 + 128 个数' },
  },
  // Large counts in Chinese units (万, 亿)
  count: (n: number) => (n >= 1e8 ? `${(n / 1e8).toFixed(n >= 1e10 ? 0 : 1)} 亿` : n >= 1e4 ? `${(n / 1e4).toFixed(0)} 万` : `${Math.round(n)}`),
  length: '前文长度',
  lengthValue: (t: number) => `${t} 个 token`,
  tableLabel: '三种做法',
  heads: ['生成一步的乘加（一层）', 'KV cache（一层）'],
  note: (scored: string, attend: string) => `打分 ${scored} 条 · 注意力 ${attend} 条`,
  legend: {
    idx: '索引器打分',
    att: '主注意力',
    step: (max: string) => `线性刻度，满格 = 三行里最大的 ${max} 次；满格随长度变，条变短不代表读数变小`,
    cache: (max: string) => `线性刻度，满格 = 三行里最大的 ${max}，同样随长度变`,
  },
  stats: {
    step: { k: 'CSA 一步的计算，占 DSA 的', k2: '打分的条目只有 DSA 的 1/4；挑的从 2048 个降到 1024 条' },
    idx: { k: 'CSA 这一步里，索引器打分占', k2: '前文越长，打分占得越多；索引器用 FP4，这里按次数算、没有折算' },
    cache: { k: 'CSA 一层的缓存，占 DSA 的', k2: '压缩条目和索引 key 都是每 4 个 token 存 1 条' },
  },
  states: {
    dsa: (len: string, idx: string, share: string | number, mostly: boolean, beyond: boolean) =>
      `DSA 给前文每个 token 都存一份、打一次分：前文 ${len} 时打分要 ${idx} 次乘加，占这一步的 ${share}%${mostly ? '，比真正做注意力的 2048 个还多' : '，这一步主要还是挑中的 2048 个做注意力；前文越长，打分的份额越大'}${beyond ? '（V3.2 最长 163,840 个 token，更长是按同一公式外推）' : ''}。`,
    comp: (attend: string, ratio: string | number) =>
      `只压缩、不挑：缓存是三行里最小的，可每一步要和全部 ${attend} 条算注意力，是 CSA 的 ${ratio} 倍。压缩只把条目数除以 4，计算仍随前文线性增长。`,
    csa: (scored: string, step: string | number, cache: string | number, share: string | number, mostly: boolean) =>
      `CSA 先压缩再挑：索引器只给 ${scored} 条打分，主注意力只算挑中的 1024 条和窗口里的 128 个 token。计算是 DSA 的 ${step}%，缓存是 ${cache}%；打分占这一步的 ${share}%${mostly ? '，前文这么长时主要开销是打分' : '，前文更长时打分会成为主要开销'}。`,
  },
  caption: 'DSA 一行用 DeepSeek-V3.2 的维度（config.json：128 头，吸收后在 576 维上打分、512 维上取回；索引器 64 头 × 128 维；index_topk 2048）。另两行用 DeepSeek-V4-Pro 的维度（128 头，K、V 是同一条 512 维条目；compress_ratios = 4；index_topk 1024；sliding_window 128）。乘加只数一层生成一步里和前文长度有关的部分（V3.2 另加吸收的固定部分），没有折算索引器用 FP8（V3.2）、FP4（V4）更便宜；缓存按 BF16、一条序列、一层，不算压缩器暂存的尾巴。脚本是 scripts/csa/csa_cost.py。点一行看说明。',
};

export const csaCostText = widgetText('CsaCost', { zh });
