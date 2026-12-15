// Text for src/components/widgets/LmHeadCost.svelte (share of parameters and of per-token matmuls taken by the
// vocab × hidden-size table in five models). The sizes and parameter counts stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  // Where each total comes from, and the state line for each model
  models: {
    q06: { src: '总参数由 safetensors 逐个张量数出', note: '小模型：词表十五万，隐藏维度只有 1024，这张表就占了全部参数的四分之一多。再单独放一张输出层，参数要多出 26%，所以共用。' },
    g31: { src: 'README：30.7B，含约 550M 视觉编码器', note: '词表有 26 万，比 Qwen3 大得多，一张表 14 亿参数；在 31B 里只占不到 5%，它仍然共用。' },
    q27: { src: 'README：27B，含视觉编码器', note: '规模和 Gemma 4 31B 相近，两张表各用各的，合计占 9.4%。同样大小的模型，共不共用两家选得不一样。' },
    oss: { src: 'README：117B，每个 token 激活 5.1B', note: 'MoE：两张表只占总参数的 1%，可每个 token 只用 5.1B 参数，输出层每次都要整张乘一遍，占了其中约 11%。' },
    dsv3: { src: 'README_WEIGHTS：671B，激活 36.6B（含 0.9B 输出层）', note: '两张表在 671B 里只占 0.28%，共用省下的不到 0.14%，不值得为它限制模型。' },
  },
  // Parameter counts in Chinese units (万, 亿)
  count: (x: number) => (x >= 1e8 ? `${(x / 1e8).toFixed(x >= 1e9 ? 1 : 2)} 亿` : `${(x / 1e4).toFixed(0)} 万`),
  modelsLabel: '选一个模型',
  params: '全部参数',
  paramsLabel: (pct: string) => `输入表和输出层占全部参数的 ${pct}%`,
  legend: { emb: '输入表', head: '输出层（各用一张）', shared: '输出层和输入表共用，这一段不占参数' },
  matmul: '每个 token 的矩阵乘法',
  matmulLabel: (pct: string) => `输出层占每个 token 矩阵乘法的 ${pct}%`,
  stats: {
    table: { k: '一张表的参数', k2: (vocab: string, d: string) => `${vocab} 个 token × ${d} 维` },
    // The config key tie_word_embeddings sits between pre and post, with line-break points in the component
    tie: { v: (tie: boolean) => (tie ? '共用' : '各一张'), k: '输入表和输出层', pre: 'config 的 ', post: ' 是 ' },
    head: { k: '输出层占每个 token 的乘法', k2: (active: number | undefined, tie: boolean) => (active ? `按激活参数 ${active / 1e9}B 算` : tie ? '稠密模型，按全部参数算' : '稠密模型，按全部参数减去输入表算') },
  },
  caption: (src: string) => `词表、隐藏维度和是否共用取自各模型的 config.json；总参数和激活参数取自 README（${src}）。“每个 token 的矩阵乘法”按每个 token 乘过的权重个数估算，不算注意力打分和查表；共用时那张表在输出层被整张乘一遍，所以算进去。脚本：scripts/lm-head/lm_head_share.py。`,
};

export const lmHeadCostText = widgetText('LmHeadCost', { zh });
