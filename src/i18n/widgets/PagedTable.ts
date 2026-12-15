// Text for src/components/widgets/PagedTable.svelte (vLLM's block table for one request over prefill and two decode
// steps, after the paper's Figure 6). The block numbers stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  // One entry per step: button label, what goes in and comes out, and what changes in the block table
  steps: [
    { label: '预填充', io: '输入 7 个提示 token → 预测出 “fathers”', note: '7 个提示 token 的 K、V 写进缓存，只分配装得下它们的 2 块：逻辑块 0 → 物理块 7，逻辑块 1 → 物理块 1。“fathers” 刚被预测出来，它的 K、V 还没算，逻辑块 1 空着 1 格。' },
    { label: '解码第 1 步', io: '输入 “fathers” → 预测出 “brought”', note: '把 “fathers” 当输入算一次，它的 K、V 写进逻辑块 1 剩下的那一格。块表只把“已装”从 3 改成 4，没有分配新块。' },
    { label: '解码第 2 步', io: '输入 “brought” → 预测下一个词', note: '逻辑块 1 已经满了，这时才分配新的物理块 3，“brought” 的 K、V 写进去，块表多一行“逻辑块 2 → 物理块 3”。新块和前两块在显存里不挨着，内核按块表去取。' },
  ],
  stepsLabel: '生成到哪一步',
  io: (io: string) => `这一步：${io}`,
  logical: '逻辑块（请求自己看到的顺序）',
  table: '块表',
  cols: ['逻辑', '物理', '已装'],
  physical: '物理块（显存里的实际位置）',
  tag: { mine: (lb: number) => `逻辑 ${lb}`, other: '别的请求', free: '空' },
  mapping: { first: '标有逻辑块索引的物理块属于当前请求。', write: (lb: number, pb: number) => `描边标出这一步写入的位置：逻辑块 ${lb}，物理块 ${pb}。` },
  caption: '例子取自 vLLM 论文图 6（Kwon 等，2023，arXiv 2309.06180，§4.3）：块大小 4，提示 7 个 token。逻辑块里的格子是已经写进缓存的 K、V，标的是对应的词；刚预测出来的词要到下一步当输入时才写入。别的请求占着哪些物理块是示意。真实的 vLLM 默认块大小是 16（§7.2）。',
};

export const pagedTableText = widgetText('PagedTable', { zh });
