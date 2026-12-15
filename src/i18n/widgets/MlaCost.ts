// Text for src/components/widgets/MlaCost.svelte (cache and per-step multiply-adds of MHA, a compressed cache expanded
// every step, and MLA with absorbed matrices, at DeepSeek-V3's dimensions). The formulas stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  rows: {
    mha: { label: 'MHA', sub: '每头各存 K、V' },
    naive: { label: '只存压缩向量', sub: '每步把前文展开成 K、V' },
    mla: { label: 'MLA', sub: '展开矩阵并进 q 和输出' },
  },
  // Large counts in Chinese units (万, 亿, 万亿)
  count: (n: number) => (n >= 1e12 ? `${(n / 1e12).toFixed(1)} 万亿` : n >= 1e8 ? `${(n / 1e8).toFixed(n >= 1e10 ? 0 : 1)} 亿` : n >= 1e4 ? `${(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)} 万` : `${Math.round(n)}`),
  length: '前文长度',
  lengthValue: (t: number) => `${t} 个 token`,
  tableLabel: '三种做法',
  heads: ['KV cache（一条序列，61 层）', '生成一步的乘加（一层）'],
  scales: ['对数刻度：1 KiB → 1 TiB', '对数刻度：1 万 → 10 万亿'],
  timesUnit: '倍',
  stats: {
    cache: { k: 'MLA 的缓存是 MHA 的几分之一', k2: '每层每 token 576 个数（512 + 64）对 32,768 个；和长度无关' },
    naive: { k: '每步展开 / 吸收', k2: '吸收多出两次小矩阵乘，和长度无关；展开每多一个 token 多算约 1,682 万次' },
    mla: { k: '吸收后的乘加 / MHA', k2: (short: boolean) => (short ? '前文短时，主要开销是吸收多出的两次矩阵乘' : 'MLA 在 576 维上打分、512 维上取回，MHA 每头只有 128 维') },
  },
  states: {
    mha: (len: string, cache: string, ratio: number) => `每个头各存一份 K、V：前文 ${len} 个 token 时缓存 ${cache}，是 MLA 的 ${ratio} 倍。算得最少，但生成每一步都要把这么多字节从显存读一遍。`,
    naive: (len: string, ratio: number) => `只存 576 个数，缓存和 MLA 一样小；可每生成一步都要把前文 ${len} 个 token 的压缩向量重新乘回 128 个头的 K、V，乘加是 MLA 的 ${ratio < 1.05 ? '差不多' : `${ratio.toFixed(0)} 倍`}。省下显存的代价是大量重复计算。`,
    mla: (ratio: string, cacheRatio: number) => `缓存还是 576 个数，计算不再随“展开”增长：q 先乘进展开 K 的矩阵，直接和 512 维的压缩向量打分；取回的加权和再乘展开 V 的矩阵。乘加次数是 MHA 的 ${ratio} 倍，读的缓存却少到 1/${cacheRatio}。`,
  },
  caption: 'DeepSeek-V3 的维度（config.json：61 层，128 头，kv_lora_rank 512，qk_rope_head_dim 64，每头 q、k 的无位置部分 128 维、v 128 维）。MHA 是对照组，按 DeepSeek-V2 论文表 1 的口径每头 K、V 各 128 维，和 KV cache 计算器一致。缓存按 BF16（每个数 2 字节）、一条序列；乘加只数一层生成一步里和前文有关的部分，加上吸收多出来的两次矩阵乘，q 的投影和输出投影三种做法都一样，没算进去。算法照官方推理代码，脚本是 scripts/mla/mla_numbers.py。点一行看说明。',
};

export const mlaCostText = widgetText('MlaCost', { zh });
