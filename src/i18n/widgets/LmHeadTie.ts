// Text for src/components/widgets/LmHeadTie.svelte (Qwen3-0.6B-Base with tied input table and output layer: skipping
// all layers versus the full model). The tokens and probabilities are measured data in lm-head-tie.json.
import { widgetText } from '../widget-text';

const zh = {
  sides: {
    direct: { title: '跳过中间 28 层', sub: '输入那一行归一化后，直接和同一张表的每一行做内积' },
    full: { title: '完整模型', sub: '只输入这一个 token，跑完 28 层再打分' },
  },
  missNote: (miss: { w: string; k: number; top: string }[]) =>
    miss.length === 0 ? '没有例外'
      : miss.length <= 2 ? '例外：' + miss.map(({ w, k, top }) => `“${w}”排第 ${k}（第一名是“${top}”）`).join('、')
      : `${miss.length} 个例外`,
  toksLabel: '输入哪个 token',
  input: '输入',
  topLabel: (side: string) => `${side}：概率最高的 5 个 token`,
  // The rank itself is drawn bold between pre and post
  rank: { pre: (w: string) => `“${w}”自己排第 `, post: (p: string) => ` 名，概率 ${p}%` },
  stats: {
    direct: { k: '跳过各层时，把自己排第一的 token', k2: (miss: string) => `WikiText-2 测试集里出现过的不同 token；${miss}` },
    full: { k: '完整模型把自己排第一的 token', k2: '同样这些 token，每个单独输入' },
    repeat: { k: '真实文本里紧接着重复', k2: '同一测试集，下一个 token 和这一个相同' },
  },
  state: (w: string, top: string, rank: string) => `跳过各层时，“${w}”那一行和自己的内积最大，模型几乎只会预测再来一个“${w}”，排在后面的是写法相近的 token。跑完 28 层以后，第一名换成了“${top}”，“${w}”自己退到第 ${rank} 名。`,
  caption: 'Qwen3-0.6B-Base 实测（float32），输入表和输出层是同一个 151,936 × 1024 的矩阵。柱长按每一边自己的第一名缩放，百分比是真实概率。“跳过中间 28 层”只保留最后一个 RMSNorm，不是模型实际会走的路，用来看这张表本身的倾向。␣ 表示词前的空格。脚本：scripts/lm-head/tie_direct.py。',
};

export const lmHeadTieText = widgetText('LmHeadTie', { zh });
