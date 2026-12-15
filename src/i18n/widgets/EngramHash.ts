// Text for src/components/widgets/EngramHash.svelte (2-grams of one passage hashed into small tables with 1 to 4 heads).
// The example sentence follows the Engram paper's Figure 7 and stays in the component as data, with the hash itself.
import { widgetText } from '../widget-text';

const zh = {
  list: (xs: string[]) => xs.join('、'),
  cellsLabel: (head: number, gram: string, row: number) => `头 ${head}：${gram} 落在第 ${row} 行`,
  headsLabel: '哈希头的个数',
  heads: '每种 n-gram 用几个哈希头',
  headsValue: (n: number) => `${n} 个`,
  hint: '“中国四大发明包括：造纸术、指南针、火药和印刷术。”里的 15 个不同的 2-gram，点一个看它落在哪几行',
  gramsLabel: '要查的 2-gram',
  head: (n: number) => `头 ${n}`,
  rows: (p: number) => `${p} 行`,
  sameRow: (list: string) => `同一行还有：${list}`,
  alone: '这一行只有它',
  stats: {
    full: { unit: '个', k: (gram: string) => `和“${gram}”在每个头都冲突`, k2Hit: (list: string) => `${list}：取回的向量完全一样，查表分不开`, k2None: '对每个别的 2-gram，都至少有一个头把两者分开' },
    pairs: { unit: '对', k: '整段话里在每个头都冲突的 2-gram', k2: (n: number, e: string) => `一共 ${n} 个不同的 2-gram；随机哈希的期望约 ${e} 对` },
  },
  changed: (from: number, to: number) => `哈希头从 ${from} 个改成 ${to} 个：`,
  states: {
    one: (changed: string, gram: string) => `${changed}只有一张 11 行的表，15 个 2-gram 挤进 11 行。“${gram}”所在的那一行还有别人，取回来的是几个 2-gram 混在一起学出来的同一个向量。`,
    stuck: (changed: string, gram: string, list: string) => `${changed}多一个头，就多一个各自独立的行号。“${gram}”和“${list}”还是在每个头都同一行，查表分不开它们，只能靠门按上下文压低。`,
    apart: (changed: string, gram: string, k: number) => `${changed}对任意另一个 2-gram，总有至少一个头把它和“${gram}”分到不同的行（每个头上都可能有别人和它同一行）。把 ${k} 个头取回的向量拼在一起，它的行号组合就和别人都不一样。`,
  },
  caption: '示意：句子按 Engram 论文图 7 的切法分成 16 个 token；token ID、乘数和每个头的行数（11、13、17、19）都是为了看得到哈希冲突而选的小数字。哈希写法照 DeepSeek-V4.1-Flash 的 inference/engram.py：token ID 乘奇数后异或，再对每个头的质数取余。V4.1 每个头的表有 1600 万行以上，每个 token 查 2、3、4 三种长度，各 8 个头。脚本：scripts/ngram-embedding/engram_numbers.py。',
};

export const engramHashText = widgetText('EngramHash', { zh });
