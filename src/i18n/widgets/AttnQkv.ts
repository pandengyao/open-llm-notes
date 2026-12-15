// Text for src/components/widgets/AttnQkv.svelte (one vector as both q and k, against separate projections, on
// Qwen3-0.6B-Base). The sentence's tokens come from the data file; the text below names the last one, “小说”.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  modesLabel: '打分方式',
  modes: { raw: '同一个向量当 q、k', qkv: 'q、k 各有投影（16 个头平均）' },
  layersLabel: '看哪一层',
  layersLead: '第几层',
  layer: (n: number) => `第 ${n} 层`,
  aria: (top: string, topPct: string, start: string) => `“小说”对前面各个词的注意力权重，句子里最大的一个是“${top}”，${topPct}%；开头标记 ${start}%`,
  start: '开头',
  separator: '分隔符',
  self: '自己',
  stats: {
    self: { k: '“小说”给自己的权重', k2: '这一句里，最后一个词对自己的权重' },
    selfTop: { k: '最大权重落在自己身上的位置占比', k2: { raw: 'WikiText-2 的 512 个 token；每个位置算一次', qkv: 'WikiText-2 的 512 个 token；16 个头 × 每个位置' } },
  },
  layerChanged: (n: number) => `换到第 ${n} 层：`, // prefixes the sentence after the layer changes
  rawState: (selfTop: number): Rich => ['同一个向量既当 q 又当 k，分数是 h', { sub: 'i' }, '·h', { sub: 'j' }, `，第 i 个词给第 j 个词的分数和第 j 个词给第 i 个词的一样；自己和自己的点积是它的长度平方，在 ${selfTop}% 的位置上都是最高的，权重多半落在自己身上。`],
  qkvState: (self: number, top: string, topPct: number) => `q、k 各用自己的投影，“小说”给自己 ${self}%，句子里最多的给了“${top}”（${topPct}%）。`,
  sink: (start: number) => `另有 ${start}% 放在开头的分隔符上：没有要找的东西时，权重总得有个去处，这叫 sink。`,
  firstLayer: '第 1 层的头多半看自己和前一两个词。',
  caption: [
    '真实数据：Qwen3-0.6B-Base（28 层，每层 16 个 query 头，8 组 K、V），句子“我昨天在书店买了一本小说”，前面加了一个 <|endoftext|> 当开头（预训练时文档之间的分隔符，斜线柱），看最后一个词“小说”。“同一个向量”一栏用进入注意力层的向量 ',
    { i: 'h' },
    '（已做 RMSNorm）直接算 ',
    { i: 'h' },
    '·',
    { i: 'h' },
    ' / √1024，没有 q、k 投影，也没有 RoPE；这是为了对照而做的计算，不是模型实际的前向。“各有投影”一栏是模型自己的权重，16 个头取平均。占比统计用 WikiText-2 测试集前 512 个 token，位置 0 只能看自己，不计入。脚本 scripts/attention/attn_export.py。',
  ] as Rich,
};

export const attnQkvText = widgetText('AttnQkv', { zh });
