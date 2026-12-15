// Text for src/components/widgets/SpecGamma.svelte (estimated speedup of speculative decoding against the number of
// draft tokens γ, for three measured acceptance rates α). The formulas stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  // Where each acceptance rate α was measured (the paper's Table 3)
  sources: ['T5-XXL 摘要（CNNDM），草稿 T5-small，温度 1', 'T5-XXL 英译德，草稿 T5-small，argmax', '97M 的 GPT 式模型，草稿 6M，argmax'],
  gamma: '草稿一次猜几个（γ）',
  alpha: '每个草稿被收下的概率 α',
  measured: (src: string) => `${src}（论文表 3 实测）`,
  barsLabel: (g: number, speed: string) => `γ 从 1 到 12 的估算加速比，当前 γ = ${g} 时 ${speed} 倍`,
  axisNote: '每根柱子：这个 γ 下估算的加速比（倍）；横轴是 γ',
  stats: {
    tokens: { v: (e: string) => `${e} 个`, k: '大模型每跑一次，平均得到的 token', k2: (max: number) => `最少 1 个（第一个就被拒，大模型补一个），最多 γ + 1 = ${max} 个` },
    speed: { v: (x: string) => `${x} 倍`, k: '估算的加速比', k2: (wasted: string, best: number) => `平均每轮浪费 ${wasted} 个草稿；这个 α 下 γ = ${best} 最好` },
  },
  states: {
    more: (c: number) => `再多猜几个还有赚：后面的草稿被收下的概率还不算太低，多一个只多花 ${c} 次大模型的时间。`,
    best: (next: number, g: number, pct: string) => `这是这个 α 下最好的 γ。再往上，第 ${next} 个草稿要前面 ${g} 个全被收下才有用，概率只有 ${pct}%，草稿的时间开始白花。`,
    over: (g: number, prev: number, pct: string) => `猜多了：第 ${g} 个草稿要前面 ${prev} 个都被收下才用得上，概率只有 ${pct}%，大部分时候是浪费，加速比开始往下走。`,
  },
  caption: '按 Leviathan 等 2022（arXiv 2211.17192）式 (1) 和定理 3.8 计算：假设每个位置收下草稿的概率独立且都等于 α，大模型验证 γ + 1 个位置和跑一个位置一样快，草稿跑一次的时间是大模型的 c 倍，本图固定取 c = 0.05 作示意。实际的 c 依草稿模型而变：论文附录 A.3 表 4 估的是 T5-small 0.02、T5-base 0.04、T5-large 0.11（§3.3 正文写的“c 总小于 0.05”和这张表对不上）。这是理论估算，不是实测；三个 α 取自论文表 3。论文表 2 的实测在 TPU-v4、batch 1 上：英译德、T5-small 草稿、argmax、γ = 7 时快 3.4 倍。',
};

export const specGammaText = widgetText('SpecGamma', { zh });
