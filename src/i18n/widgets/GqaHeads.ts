// Text for src/components/widgets/GqaHeads.svelte (16 query heads sharing K and V in g groups, Qwen3-0.6B's shape).
// MHA, MQA and GQA-g are names, not translated; the numbers are computed in the component.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  pickLabel: 'KV 头的组数',
  pickLead: '分成几组',
  groups: (g: number) => `${g} 组`,
  why: '16 个 query 头分成几组，每组共用一组 K、V，组数就是要存几组 K、V。头要平均分到每一组里，所以组数只能是 16 的约数。',
  windowLabel: 'query 头与 KV 组的共享关系图',
  aria: (h: number, g: number, per: number) => `${h} 个 query 头分成 ${g} 组，每组 ${per} 个头共用一组 K、V`,
  vGroups: (g: number) => `v：${g} 组`,
  kGroups: (g: number) => `k：${g} 组`,
  qHeads: (h: number) => `q：${h} 个头`,
  cached: '斜线 = 缓存',
  stats: {
    cache: { k: '32K 上下文的 KV cache', k2: (g: number): Rich => ['28 层 × ', { b: `${g} 组` }, ' × 128 维 × K、V 两份 × 2 字节 × 32,768 个 token'] },
    share: { k: '每步要读的字节里缓存占多少', k2: (cache: string, ms: string): Rich => ['缓存 ', { b: `${cache} GiB` }, `，权重 1.11 GiB（1.19 GB，固定不变）；只生成一条序列时每个词约 ${ms} ms（示意）`] },
    fit: { k: '一张 80 GB 显卡放几条', k2: '每条 32K 个 token；只放 KV cache，不放权重' },
  },
  fitUnit: '条',
  states: {
    mha: '每个头各存一组 K、V，这就是 MHA。缓存比 Qwen3-0.6B 实际用的 8 组大一倍，生成时读的字节里 86% 是缓存。',
    mqa: '16 个头共用一组 K、V，这就是 MQA，缓存是 MHA 的 1/16。代价不在读数里：共用越多，每个头能用的 K、V 表示越少，实际影响要看训练和任务（见下文的表）。',
    gqa: (prev: number | null, g: number, per: number) => `${prev === null ? '' : `${prev} 组 → ${g} 组：`}每 ${per} 个头共用一组 K、V，缓存是 MHA 的 1/${per}${g === 8 ? '，这是 Qwen3-0.6B 实际的设置' : ''}。组数每减半，缓存和要读的缓存字节都减半。`,
  },
  caption: ['Qwen3-0.6B 的层数、query 头数、每头维度都不变，只改分几组。缓存按 BF16 算，按只生成一条序列算；权重固定按 1.19 GB 算（实际上 K、V 投影的参数也随组数变，16 组约 1.22 GiB，1 组约 1.01 GiB）；同时服务很多条时，权重只读一次，缓存的占比更高。“每个词约几 ms”只按把权重和整份缓存从显存读一遍、除以 H100 SXM 的 3.35 TB/s 估算，不是实测；这么小的模型，实际耗时常常被其他开销盖过。1 GiB = 2', { sup: '30' }, ' 字节，80 GB = 80 × 10', { sup: '9' }, ' 字节。这里只算存储：把训练好的模型减少组数，一般要继续训练才能用（下一节会看到为什么）。'] as Rich,
};

export const gqaHeadsText = widgetText('GqaHeads', { zh });
