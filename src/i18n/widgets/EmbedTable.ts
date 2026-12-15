// Text for src/components/widgets/EmbedTable.svelte (pairwise cosine similarity of 12 words in the embedding table:
// one-hot, random init, and after training). The words themselves are measured data and stay in embed-table.json.
import { widgetText } from '../widget-text';

const zh = {
  modes: { onehot: '不学：one-hot', random: '随机初始化', trained: '训练以后' },
  modesLabel: 'Embedding 表是怎么来的',
  heatLabel: (inG: string, outG: string) => `12 个词两两之间的余弦相似度，同组平均 ${inG}，不同组平均 ${outG}`,
  heatCap: '列的顺序和行相同（两字词只写第一个字）',
  pickLabel: '看哪个词的最近邻',
  nbHead: (w: string) => `全词表里离“${w}”最近的 5 个`,
  nbRandom: '随便哪几个词。1024 维的随机方向两两之间的余弦大多落在 ±0.1 以内，谁离谁近只是运气，和意思无关。',
  nbOnehot: '没有。one-hot 里任何两个不同的词都正交，余弦都是 0，谁也不比谁更近。',
  stats: {
    inG: { k: '同组的词，平均余弦', k2: '猫狗兔、书纸笔、北京上海……组内两两的平均' },
    outG: { k: '不同组的词，平均余弦', k2: (mean: string) => `全词表随机挑两个词平均 ${mean}` },
    dims: { k: '每个词用几个数表示', k2Onehot: '词表多大就有多少维，只有一位是 1', k2: '一行 1024 个数（Qwen3-0.6B 的 hidden_size）' },
  },
  states: {
    onehot: '每个词是一个只有一位是 1 的长向量，任何两个不同的词都正交，输入本身不告诉模型谁和谁像。词和词之间的相似，只能靠后面的权重去学。',
    random: '训练开始前，每行是 1024 个随机数。同组和不同组的余弦都在 0 附近，表里还没有任何关于用法的信息。',
    trained: (catDog: string, cities: string) => `训练以后，同组的词明显更近：猫和狗 ${catDog}，北京和上海 ${cities}。没有人告诉模型它们是一类，相近是训练推出来的。`,
  },
  caption: '“训练以后”是实测：Qwen3-0.6B-Base 的输入 Embedding 表（151,936 × 1024，和输出层共用），每个词都是单独一个 token；最近邻在全部 151,643 个普通词条里找，␣ 表示开头的空格。“随机初始化”是示意：同样 1024 维的正态随机向量。“不学”指直接把 one-hot 向量送进模型。数据由仓库的 scripts/embedding/emb_sim.py 导出。',
};

export const embedTableText = widgetText('EmbedTable', { zh });
