// Text for src/components/widgets/MtpBranch.svelte (best-case accuracy of a parallel second head versus a sequential
// MTP module, using Qwen3-0.6B-Base's own distribution). The tokens and probabilities are data in mtp-branch.json.
import { widgetText } from '../widget-text';
import type { Rich } from '../widget-text';

const zh = {
  note: {
    same: (a: string, guess: string, p: string) => `主模型接了“${a}”。在这个分支里，两种头都猜“${guess}”：并行头的猜测碰巧对得上，在这里有 ${p}% 的把握。`,
    differ: (a: string, par: string, p: string, seq: string, pSeq: string) => `主模型接了“${a}”。并行头不知道这一点，照旧猜“${par}”，在这个分支里只有 ${p}% 的机会对；串联模块知道前一个是“${a}”，猜“${seq}”（${pSeq}%）。`,
  },
  ctxLabel: '开头',
  ellipsis: '……',
  branchesHint: '主模型预测第 1 个 token（前 8 名）。点一个，当作主模型这一步接了它',
  branchesLabel: '主模型接了哪个 token',
  par: { title: '并行头：不知道第 1 个是什么', sub: '最好也只能输出各分支混在一起的分布，点哪个分支都一样', short: '并行头' },
  seq: { title: '串联模块：输入里有第 1 个 token', sub: (a: string) => `知道主模型接了“${a}”，输出这个分支里的分布`, short: '串联模块' },
  joined: '两步连起来',
  stats: {
    par: { k: '并行头最多猜对第 2 个', k2: (cover: string) => `这个开头；第 1 个 token 落在前 32 名时（前 32 名合计 ${cover}%）` },
    seq: { k: '串联模块最多猜对第 2 个', k2: '同上，每个分支各猜自己的第一名' },
    wiki: { k: (n: number) => `WikiText-2 上 ${n} 个位置的平均`, k2: (cover: string) => `并行头 → 串联模块；同样只看前 32 名（平均合计 ${cover}%）` },
  },
  caption: ['Qwen3-0.6B-Base 实测，把它自己给出的分布当作“真实的语言”，算两种理想的第二头最多能猜对多少（每次猜概率最高的那个），不是训练出来的 MTP 模块。并行头最多猜对 max', { sub: 'b' }, ' Σ', { sub: 'a' }, ' P(a)P(b|a)，串联模块最多猜对 Σ', { sub: 'a' }, ' P(a) max', { sub: 'b' }, ' P(b|a)；a 只取主模型的前 32 名，P(a) 在这 32 个里重新归一化，所以读数和并行头那一栏都是“第 1 个 token 落在前 32 名”这个条件下的值，不是完整分布下的正确率。WikiText-2 那一项每个位置只看前 64 个 token。柱长按每一栏自己的第一名缩放。␣ 是词前的空格，↵ 是换行。脚本：scripts/mtp/mtp_branch.py。'] as Rich,
};

export const mtpBranchText = widgetText('MtpBranch', { zh });
