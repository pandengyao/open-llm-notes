// Text for src/components/widgets/MoeRoutingBias.svelte (a toy routing simulation: 8 experts, top-2, with and without
// DeepSeek-V3's load-balancing bias). The simulation stays in the component.
import { widgetText } from '../widget-text';

const zh = {
  gNone: '0（不加偏置）',
  gamma: '偏置每步调多少 γ',
  chartLabel: (peak: string) => `训练 300 步后 8 个专家各自收到的 token 比例，最忙的是平均的 ${peak} 倍`,
  mean: '平均 25%',
  expert: (n: number) => `专家 ${n}`,
  stats: {
    peak: { unit: '倍', k: '最忙的专家是平均的几倍', k2: '第 300 步；1 倍是完全均匀，4 倍是两个专家包下所有 token' },
    idle: { unit: '个', k: '几乎闲着的专家', k2: '分到的不到全部选择的 2%' },
    line: { first: '第 1 步', last: '第 300 步', k: '训练过程中“最忙 / 平均”怎么变', k2: '虚线是 1 倍' },
  },
  changed: (from: number, to: number) => `γ 从 ${from} 改成 ${to}：`,
  states: {
    none: '不做均衡：开头哪个专家碰巧多分到一点，它就学得更好、下一步分数更高，几十步以后两个专家包下了全部 token，其余 6 个几乎收不到训练信号。这就是路由坍缩。',
    slow: (changed: string) => `${changed}偏置调得太慢，追不上“富者越富”的速度，负载还是集中在少数专家上。偏置只改挑选，不改输出权重。`,
    ok: (changed: string) => `${changed}每一步给忙的专家减一点偏置、给闲的加一点，8 个专家都分到了 token。偏置只加在挑选上，被选中以后乘输出的权重仍然用原来的分数。`,
  },
  caption: '示意模拟，不是真实模型的训练：8 个专家、每个 token 选 2 个、每步 256 个 token、共 300 步；为了只看路由，把“被选得多 → 学得更好 → 分数更高”简化成每个专家一个随负载变化的分数加成。偏置的更新规则照 DeepSeek-V3 论文 §2.1.2：负载高于平均减 γ，低于平均加 γ。柱子是第 300 步每个专家收到的 token 比例（每个 token 选两个，所以平均是 25%）。γ 的数值只在这个模拟里有意义，DeepSeek-V3 用的是 0.001（§4.2）。同一套数字可以用仓库里的 scripts/moe-routing/collapse_sim.py 复算。',
};

export const moeRoutingBiasText = widgetText('MoeRoutingBias', { zh });
