// Text for src/components/widgets/ChunkBudget.svelte (chunked prefill of one 8192-token prompt next to 16 decoding
// requests, as the chunk size c changes). The illustrative step-time model stays in the component.
import { widgetText } from '../widget-text';
import type { Rich } from '../widget-text';

const zh = {
  none: '不切',
  same: '不变',
  moved: (verb: string, mag: string) => `${verb}了 ${mag} t0`,
  wait: { up: '增长', down: '缩短' },
  first: { up: '推迟', down: '提前' },
  delta: (from: string, to: string, wait: string, first: string) => `从 ${from} 换到 ${to}：别人的最长等待${wait}，长 prompt 的首 token ${first}。`,
  tlLabel: (c: number, steps: number, st: string, total: string) => `块大小 ${c}：长 prompt 的预填充分成 ${steps} 步，每步 ${st} 个 t0，共 ${total} 个 t0；其他请求最长等 ${st} 个 t0 才出一个词`,
  axis: '时间，单位 t0（纯解码一步）',
  // Lane names: one line each on phones, two lines each in the wide drawing
  lanes: { prefill: '长 prompt 的预填充', decode: '其他请求出词的时刻' },
  lanesWide: { prefill: ['长 prompt', '的预填充'], decode: ['其他请求', '出词的时刻'] },
  firstFlag: (t: string) => `长 prompt 的首 token：${t} t0`,
  waitFlag: (t: string) => `别人最长等 ${t} t0`,
  sloBar: '= 5 t0，Sarathi-Serve 的严格 TBT 目标',
  chunk: '块大小', // followed by the symbol c in the component
  chunkValue: (c: number, none: boolean) => (none ? '不切，8192 token' : `${c} token`),
  setup: (p: string, d: number): Rich => [`一个 ${p} token 的长 prompt 到达，同一批里有 ${d} 个请求正在逐词生成。每一步先放这 ${d} 个解码 token，再放 `, { i: 'c' }, ` 个预填充 token，这一步共 ${d} + `, { i: 'c' }, ' 个。'],
  stats: {
    wait: { k: '别人最长要等多久才出一个词', k2: (whole: string | null, over: boolean, prev: string) => `${whole === null ? '' : `不切是 ${whole}；`}${over ? '超过了 5 t0 的目标' : '在 5 t0 的目标内'}。上一档：${prev}` },
    first: { k: '长 prompt 多久出第一个词', k2: (whole: string, ratio: string, prev: string) => `不切是 ${whole}，现在是它的 ${ratio} 倍。上一档：${prev}` },
    tokens: { unit: '个词', k: '这期间每个解码请求出了几个词', k2: (steps: number, prev: number) => `共 ${steps} 步，每步每个请求 1 个。上一档：${prev}` },
  },
  states: {
    whole: (p: string, st: string, d: number) => `不切：${p} 个预填充 token 一次放进一步，这一步要 ${st} 个 t0。${d} 个正在生成的请求得等到这一步结束，才拿到下一个词。`,
    below: (d: number, c: number, n: number, knee: number, steps: number, ratio: string) => `每步 ${d} + ${c} = ${n} 个 token，还没到 ${knee} 的拐点，一步仍是 1 个 t0，别人完全不受影响。代价在另一边：预填充要分 ${steps} 步，长 prompt 的首 token 是不切时的 ${ratio} 倍。`,
    knee: (n: number, knee: number, st: string, pct: string) => `每步 ${n} 个 token，刚过 ${knee} 的拐点，一步 ${st} 个 t0。别人几乎不受影响，长 prompt 比不切只晚 ${pct}%。块大小在这附近最划算。`,
    above: (n: number, st: string, whole: string) => `每步 ${n} 个 token，已经超过拐点，一步要 ${st} 个 t0。在拐点以上，块每大一倍，别人的等待也大约翻倍，长 prompt 的首 token 却几乎不再提前：块再大，也只能到不切时的 ${whole} t0。`,
  },
  caption: ['示意模型，不是实测。滑块调的是每步的预填充块大小 ', { i: 'c' }, '，不是总 token 预算：图里只有一个预填充请求，这一步的总 token 数是 16 + ', { i: 'c' }, '，相当于总预算 ', { i: 'B' }, ' 时取 ', { i: 'c' }, ' = ', { i: 'B' }, ' − 16。一步耗时取 ', { i: 't' }, { sub: '0' }, ' × max(1, ', { i: 'n' }, ' / 512)，', { i: 'n' }, ' 是这一步的 token 数。', { i: 't' }, { sub: '0' }, ' 是只含解码的一步。拐点 512 取自 Sarathi-Serve（Agrawal 等 2024，arXiv 2403.02310）图 4、图 6：A100 上预填充约在 512 token 吃满算力，token 更少时一步的耗时几乎不变（受读权重限制）。5 ', { i: 't' }, { sub: '0' }, ' 是论文 §5.1 的严格 TBT 目标（5 倍无干扰的解码步）。没有计入分块的额外开销：后面的块要重读前面块的 KV cache，论文在 Yi-34B 上测得块为 512 时预填充最多慢约 25%，块为 2048 时几乎没有（§5.4.1）。计算脚本：scripts/chunked-prefill/chunk_model.py。'] as Rich,
};

export const chunkBudgetText = widgetText('ChunkBudget', { zh });
