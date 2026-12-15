// Text for src/components/widgets/VitPatch.svelte (a 224 × 224 image cut into P × P patches: token count and attention
// scores per layer and head). The formulas stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  // Large counts in Chinese units (万, 亿)
  count: (n: number) => (n >= 1e8 ? `${(n / 1e8).toFixed(n >= 1e9 ? 0 : 1)} 亿` : n >= 1e4 ? `${(n / 1e4).toFixed(n >= 1e5 ? 0 : 1)} 万` : n.toLocaleString('en-US')),
  patch: '每块边长', // followed by the symbol P in the component
  patchValue: (p: number, n: string) => `${p} 像素，${n} 个 token`,
  onePixel: '1 像素',
  picLabel: (g: number) => `224 × 224 的图切成 ${g} × ${g} 块`,
  picCap: (g: number) => `224 × 224 像素，切成 ${g} × ${g} 块（示意图）`,
  seq: '按行排成一串，每块是一个 token',
  more: (n: string) => `… 共 ${n} 个`,
  flatten: (p: number, raw: string) => `第一块（左上角，图上描了边）拉平：${p} × ${p} 像素 × 3 个颜色 = ${raw} 个数，乘一个矩阵变成一个向量`,
  stats: {
    tokens: { k: 'ViT 里的图像 token', k2: (p: number) => `(224 ÷ ${p})² 个` },
    scores: { k: '每层每个头要打的分', k2: (n: string) => `双向注意力，每对 token 一个：${n}²` },
    merged: { k: '2×2 合并后送进语言模型', k2: 'Qwen2-VL 的做法（另加首尾两个特殊 token）' },
  },
  states: {
    pixel: '一个像素一个 token：5 万多个 token，每层每个头要打 25 亿个分，而且每个 token 只有 3 个数，单独看什么意思也没有。',
    small: (n: string, pairs: string, times: string) => `块还是太小：${n} 个 token，打分次数是 ${pairs}，比按 16 × 16 切多了 ${times} 倍。`,
    p8: '8 × 8：784 个 token，每层每个头打 61 万个分，是按 16 × 16 切的 16 倍。序列长度和块边长的平方成反比。',
    p16: 'ViT 论文常用的 16 × 16：196 个 token，每块拉平后 768 个像素值，再投影成 D 维。边长减半，token 数变 4 倍，打分变 16 倍。',
    p14: 'Qwen2-VL 的视觉编码器用 14 × 14：256 个 token，2×2 合并后 64 个，加上首尾两个特殊 token 就是论文写的 66 个。',
    large: (p: number, n: string) => `块越大，序列越短，可每个 token 要概括的像素越多，细节越容易丢：${p} × ${p} 时只剩 ${n} 个 token。`,
  },
  caption: '按公式计算：token 数 = (224 ÷ P)²，不算 ViT 的 [class] token；“每层每个头要打的分”是 token 数的平方。图片内容是示意。2×2 合并见 Qwen2-VL 论文 §2.1；Qwen3-VL 起的模型用 16 × 16 的块，同样 2×2 合并。',
};

export const vitPatchText = widgetText('VitPatch', { zh });
