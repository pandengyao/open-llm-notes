// Text for src/components/widgets/EpFanout.svelte (DeepSeek-V3's 256 routed experts spread over G GPUs: weights per GPU
// and how many other GPUs each token is sent to). The dimensions and formulas stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  gridLabel: (g: number, m: number, remote: number) => `256 个路由专家平均放在 ${g} 张卡上，每卡 ${m} 个。例子 token 选中的 8 个专家落在 ${remote} 张卡上`,
  // Grid heading, as lines: two on phones, three in the wide drawing
  headNarrow: ['256 个路由专家，每格 1 个', '按索引从左到右、从上到下'],
  headWide: ['256 个路由专家', '每格 1 个，按索引', '从左到右、从上到下'],
  example: '例子 token 选的 8 个专家',
  exampleOn: (n: number) => `例子 token 选的 8 个专家，落在 ${n} 张卡上`,
  exampleLands: (n: number) => `这个例子落在 ${n} 张卡上`,
  legend: { chosen: '被选中的专家', hit: '要收到这个 token 的卡', idle: '用不到的卡' },
  cards: '卡数', // followed by the symbol G in the component
  gValue: (g: number, m: number) => `${g} 张卡，每卡 ${m} 个专家`,
  gOut: (g: number) => `${g} 卡`,
  swap: '换一个 token',
  stats: {
    m: { unit: '个专家/卡', k: '每张卡放几个专家', k2: (g: number, prev: number | null) => `256 ÷ ${g}。${prev === null ? '' : `上一档：${prev}`}` },
    remote: { unit: '张', k: '每个 token 平均要发给几张别的卡', k2: (kib: string, prev: string | null) => `路由均匀随机时的期望；这一层每个 token 共 ${kib} KiB 来回。${prev === null ? '' : `上一档：${prev} 张`}` },
    gb: { k: '每张卡的专家权重（FP8，58 层）', k2: (tooBig: boolean, prev: string | null) => `${tooBig ? '超过一张 80 GB 的卡；' : ''}不含注意力权重和 KV cache。${prev === null ? '' : `上一档：${prev} GB`}` },
  },
  states: {
    one: '256 个专家都在同一张卡上，不用通信。可是 58 层的专家权重共 654 GB（FP8），一张卡放不下。',
    all: '每卡 1 个专家，每个 token 的 8 个专家落在 8 张不同的卡上。V3 解码还把共享专家当成一个必选的路由专家放在另外的卡上，所以每个 token 去 9 张。每卡的专家权重降到 2.6 GB。',
    now: (g: number, m: number, gb: string, remote: string) => `现在是 ${g} 张卡，每卡 ${m} 个专家、${gb} GB 专家权重；每个 token 平均要发给 ${remote} 张别的卡。往左拖看卡少时权重放不放得下，往右拖看通信会不会跟着涨。`,
    few: (from: number, g: number, gbFrom: string, gb: string, rFrom: string, r: string) => `卡数从 ${from} 变成 ${g}：每卡的专家权重 ${gbFrom} → ${gb} GB，要发给的别的卡 ${rFrom} → ${r} 张。卡少的时候两个数都在大幅变化。`,
    many: (from: number, g: number, gbFrom: string, gb: string, rFrom: string, r: string) => `卡数从 ${from} 变成 ${g}：每卡的专家权重 ${gbFrom} → ${gb} GB，而要发给的别的卡只从 ${rFrom} 变成 ${r} 张：已经快到上限 8（每个 token 只选 8 个专家），再加卡几乎不增加每个 token 的通信。`,
  },
  caption: '示意：专家数、每个 token 选的专家数、隐藏维度、层数取自 DeepSeek-V3 的 config.json（256 个路由专家，每个 token 选 8 个；hidden_size 7168；61 层里前 3 层是稠密 FFN，58 个 MoE 层；每个专家 3 × 7168 × 2048 = 4404 万参数；权重 FP8，每个参数 1 字节）。假设路由器均匀随机选专家；一个 token 发到同一张卡只发一次，发出用 FP8（7 KiB，不计缩放因子），收回用 BF16（14 KiB），这是 V3 训练时的做法（技术报告 arXiv 2412.19437 §3.3.3）；DeepEP 也支持 FP8 分发。真实路由并不均匀，V3 还先挑 8 组里的 4 组专家（config 的 n_group、topk_group），训练和预填充时限制每个 token 最多去 4 个节点（§3.2.2）；这些都没画。共享专家、冗余专家不在图里。V3 解码实际部署在 320 张卡上：每卡一个专家，其中 64 张放冗余专家和共享专家（§3.4.2）。计算脚本：scripts/expert-parallel/ep_traffic.py。',
};

export const epFanoutText = widgetText('EpFanout', { zh });
