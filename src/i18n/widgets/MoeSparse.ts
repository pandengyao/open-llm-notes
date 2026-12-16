// Text for src/components/widgets/MoeSparse.svelte (the same FFN parameters as one wide dense FFN or as N routed experts
// of which 8 are used, at DeepSeek-V3's sizes). The sizes and formulas stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  experts: '每层路由专家',
  tickV3: 'V3',
  expertsValue: (n: number) => `${n} 个路由专家`,
  unit: '个',
  dense: { title: '加宽的稠密 FFN', sub: '参数一样多，每个 token 全部用到', label: (n: number) => `稠密 FFN：${n} 份参数全部参与计算` },
  moe: { sub: (n: number) => `${n} 个路由专家选 8 个，另有 1 个共享专家`, label: (n: number) => `MoE：${n} 个路由专家里只有 8 个和 1 个共享专家参与计算` },
  legend: { on: '这一步要算的参数', off: '放在显存里、这一步没用到', shared: '共享专家（每个 token 都用）', cell: '一格 = 一个专家的参数（4404 万）' },
  stats: {
    params: { k: '58 层 FFN 的参数（两种做法一样）', k2: 'V3 全模型约 671B，其中这部分约 656.5B' },
    dense: { k: '稠密：每个 token 每层的乘加', k2: '随参数一起涨' },
    moe: { k: 'MoE：每个 token 每层的乘加', k2: (router: string) => `其中路由器 ${router}M，随 N 增长` },
  },
  states: {
    v3: (dense: string, moe: string, ratio: string) => `V3 每层 256 个路由专家。同样多的参数做成一个稠密 FFN，每个 token 每层要做 ${dense}G 次乘加；做成 MoE 只要 ${moe}M，是稠密的 1/${ratio}。拖动滑块改专家个数。`,
    changed: (from: number, to: number, pFrom: string, p: string, dense: string, rFrom: string, r: string, ratio: string) => `路由专家从 ${from} 个改成 ${to} 个：参数从 ${pFrom}B 变成 ${p}B，稠密做法的计算跟着变成 ${dense}G；MoE 每个 token 仍只算 9 个专家，只有路由器从 ${rFrom}M 变成 ${r}M。现在稠密是 MoE 的 ${ratio} 倍。`,
  },
  caption: '专家大小、层数按 DeepSeek-V3 的 config.json：每个专家是 7168 → 2048 → 7168 的 SwiGLU（3 × 7168 × 2048 ≈ 4404 万参数），58 个 MoE 层，每个 token 选 8 个路由专家、另用 1 个共享专家。乘加只数 FFN 的矩阵乘（每个参数一次）和路由器打分，不算注意力、跨卡通信和负载不均。哪 8 个格子亮是随手挑的示意，真实的选择由路由器按每个 token 的输入决定。脚本：scripts/moe/moe_params.py。',
};

export const moeSparseText = widgetText('MoeSparse', { zh });
