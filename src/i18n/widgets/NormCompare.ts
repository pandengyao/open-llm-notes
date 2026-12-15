// Text for src/components/widgets/NormCompare.svelte (LayerNorm and RMSNorm on the same vector while it is scaled or
// shifted). The formulas and the measured Qwen3 ranges stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  tabs: { scale: { label: '整体放大', lab: '放大倍数' }, shift: { label: '整体平移', lab: '均值 μ' } },
  tabsLabel: '改哪个量',
  rows: [
    { k: '输入 x', s: '不归一化时子层看到的' },
    { k: 'LayerNorm', s: '减均值，除以标准差' },
    { k: 'RMSNorm', s: '只除以均方根' },
  ],
  rowsLabel: (tab: string, val: number, cos: string) => `${tab} ${val}：LayerNorm 和 RMSNorm 输出方向的余弦 ${cos}`,
  clipped: '超出画幅',
  qwenBand: 'Qwen3 实测的范围',
  fixed: ['这一页只改放大倍数，均值 μ 固定为 0', '这一页只改均值 μ，放大倍数固定为 ×1'],
  stats: {
    inRms: { k: '输入的均方根', k2: '不归一化时，子层的输入跟着放大' },
    outRms: { k: '两种归一化后的均方根', k2: '放大多少倍，输出都一样' },
    ratio: { k: '|均值| / 均方根', k2: (lo: number, hi: number) => `Qwen3-0.6B 实测：各处中位数 ${lo}–${hi}` },
    cos: { k: '两种输出方向的余弦', k2: '1 表示只差一个缩放；Qwen3 实测（乘 γ 前）最低 0.995' },
  },
  states: {
    unit: '输入的均方根正好是 1，三行一样。往两边拖：输入跟着变大变小，两种归一化的输出一格都不动。',
    scaled: (val: number) => `输入放大了 ${val} 倍，两种归一化的输出都没变：它们只看分量之间的相对大小。这是两者共有的性质，论文认为 LayerNorm 起作用主要靠它。`,
    zeroMean: '均值是 0 时，LayerNorm 和 RMSNorm 的输出逐项相同。往右拖，给每个分量加上同一个数。',
    qwen: (pct: string, cos: string) => `均值只有均方根的 ${pct}%，两种输出几乎重合（余弦 ${cos}）。Qwen3 里送进 RMSNorm 的向量大多在这个范围。`,
    drift: (cos: string) => `RMSNorm 的输出开始整体偏向正值，LayerNorm 的不变。两者方向的余弦是 ${cos}。`,
    flat: (std: string) => `均值大了以后，RMSNorm 的输出几乎全是正的一样大小，起伏被压扁（标准差 ${std}，原来是 1）；LayerNorm 减掉了均值，不受影响。`,
  },
  caption: '同一个 16 维向量 x = 放大倍数 ×（固定图案 + μ），固定图案均值 0、标准差 1。可学习的缩放 γ 取 1，偏置取 0，不计 ε。两种输出方向的余弦等于 √(1 − (均值 / 均方根)²)。“Qwen3 实测”是 Qwen3-0.6B-Base 在 WikiText-2 的 1024 个 token 上，57 处 RMSNorm 的输入（不含第 0 个 token），脚本在 scripts/rmsnorm/qwen_norm_probe.py。',
};

export const normCompareText = widgetText('NormCompare', { zh });
