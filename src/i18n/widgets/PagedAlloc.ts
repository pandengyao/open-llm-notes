// Text for src/components/widgets/PagedAlloc.svelte (16 requests placed in one GPU's KV cache, reserved at full length
// or paged in blocks). The request lengths stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  modesLabel: '怎么给请求分配 KV cache',
  modes: { reserve: '按最长长度预留', paged: '分页，用多少分多少' },
  blockSize: '块大小',
  tokens: (n: number) => `${n} 个 token`,
  capacity: (n: string) => `一张卡上留给 KV cache 的空间：${n} 个 token`,
  memLabel: (n: number, share: string) => `显存被 ${n} 条请求占用，真正存了 token 的占 ${share}`,
  legend: { fill: '存了 token', waste: '分配了但没用上', free: '没分配' },
  queue: '请求长度',
  queueNote: '淡掉的已经放进显存，实色的还在排队。数字是这条请求生成完时的 token 数。',
  stats: {
    fit: { v: (n: number) => `${n} 条`, k: '能同时放下的请求', k2: '16 条排队，按先来先服务' },
    share: { k: '已分配的显存里真正存了 token 的比例', k2: (n: string) => `浪费 ${n} 个 token 的空间` },
  },
  states: {
    reserve: '每条请求都按最长的 2048 个 token 占一整块。前 4 条实际只有 412、1180、95、640 个 token，剩下的空着，别的请求也用不了；第 5 条只能排队。',
    paged16: '每条请求按 16 个 token 一块、用到多少分多少，只有最后一块可能没装满，每条最多浪费 15 个。同样的空间放下了 13 条。',
    paged: (b: number, n: number, avg: string) => `块大小 ${b}：这 ${n} 条请求的最后一块平均空出 ${avg} 个 token 的位置（长度对块大小的余数若近似均匀，平均约半块）。块越大，浪费越多，能放下的请求越少；块越小，内核要按块表取的块越多。`,
  },
  // The caption, split around the script path that is set as code
  caption: ['示意数据：16 条请求生成完时的长度（提示 + 输出）是示意值，按这个长度算占用。真实系统并不知道最后会多长：分页做法随着生成一块块往上加，显存不够时暂停一部分请求；预留做法在生成途中，没写到的位置也被预留着。块大小默认 16 来自 vLLM 论文 §7.2。数值见 ', '。'],
};

export const pagedAllocText = widgetText('PagedAlloc', { zh });
