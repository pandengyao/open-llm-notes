// Text for src/components/widgets/SwigluFit.svelte (ReLU and SwiGLU FFNs fitting x₁·x₂ and max(x₁, x₂) under the
// same parameter budget). The fits are data from scripts/swiglu/swiglu_fit.py.
import { widgetText } from '../widget-text';

const zh = {
  tabs: { mul: { label: '两个输入相乘 x₁·x₂', note: '曲面，处处在弯' }, max: { label: '取较大的一个 max(x₁, x₂)', note: '两块平面，中间一道折痕' } },
  tabsLabel: '要拟合的函数',
  budget: '参数预算',
  budgetValue: (n: number) => `${n} 个参数`,
  unit: '个',
  target: '目标',
  targetLabel: '目标函数',
  scale: '颜色越浓 = 越大，越淡 = 越小',
  size: (units: number, params: number) => `${units} 个中间单元，${params} 个参数`,
  fitLabel: (name: string) => `${name} 拟合的结果`,
  errLabel: (name: string) => `${name} 和目标的差`,
  rows: ['上排：拟合出的函数', '下排：和目标差多少（红色越浓差得越多，差 0.5 时最浓）'],
  stats: {
    relu: { k: 'ReLU FFN 的误差', k2: '均方根误差 ÷ 目标的均方根' },
    swiglu: { k: 'SwiGLU FFN 的误差', k2: '同上；参数不超过同一预算' },
  },
  changed: (from: number, to: number) => `预算从 ${from} 改成 ${to} 个参数：`,
  states: {
    mulMin: (relu: string, swiglu: string) => `只有 9 个参数：2 个 ReLU 单元只能拼出两块折面，误差 ${relu}%；1 个 SwiGLU 单元已经能做出一个“马鞍面”，误差 ${swiglu}%。`,
    mul: (changed: string, units: number, relu: string) => `${changed}ReLU 用 ${units} 个单元的折面去拼一个弯曲面，误差 ${relu}%，单元越多越接近，但永远是折面；SwiGLU 从 2 个单元起误差就接近 0，因为两路相乘本身就会做乘法。`,
    max: (changed: string, relu: string, swiglu: string) => `${changed}反过来，max(x₁, x₂) 是两块平面接一道折痕，2 个 ReLU 单元就能精确写出，误差 ${relu}%；SwiGLU 是光滑的，只能把折痕磨圆去贴，误差 ${swiglu}%。哪种结构更合适，取决于要拟合的是什么。`,
  },
  caption: '示意，不是语言模型：输入只有两维，取值在 [−2, 2] 之间，横轴是 x₁、纵轴是 x₂。两种 FFN 都带偏置，给同一个总参数预算（ReLU 每个中间单元 4 个参数，SwiGLU 7 个，单元数取整后 SwiGLU 的实际参数略少，例如 9 对 8、17 对 15、33 对 29），各训练 8 次取最好的一次。误差是 101 × 101 个测试点上的均方根误差除以目标的均方根。脚本：scripts/swiglu/swiglu_fit.py。',
};

export const swigluFitText = widgetText('SwigluFit', { zh });
