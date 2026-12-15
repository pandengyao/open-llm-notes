// Text for src/components/widgets/SinkEvict.svelte (evicting the first tokens from the cache, measured on
// Qwen3-0.6B-Base). Measured numbers come from the data file.
import { widgetText } from '../widget-text';

const zh = {
  // A cache setting: everything, the most recent `window` tokens, or the first `sinks` plus the most recent `window`
  setting: (sinks: number | null, window: number) => (sinks === null ? '全部前文' : sinks === 0 ? `只留最近 ${window}` : `开头 ${sinks} + 最近 ${window}`),
  pickLabel: '缓存里留哪些 token',
  aria: (setting: string) => `各层输出相对全部前文的偏差，当前设置：${setting}`,
  shareRow: '全部前文时，这一层分给第一个 token 的权重',
  devRow: '这一层的输出和“全部前文”相比偏了多少',
  layerValue: (layer: number, pct: string) => `第 ${layer} 层：${pct}%`,
  layer: (n: number) => `第 ${n} 层`,
  stats: {
    ppl: { k: (start: number) => `困惑度（WikiText-2，位置 ${start} 以后）`, k2: (full: string, window: number, recompute: string) => `全部前文 ${full}；每步只用最近 ${window} 个重算 ${recompute}` },
    dev: { k: '28 层的平均偏差', k2: '相对 L2 误差：‖Δh‖ / ‖h‖' },
  },
  states: {
    full: (avgShare: number) => `每个词都能看到全部前文。上面一排是各层分给第一个 token 的权重：前 3 层几乎为 0，从第 4 层起每层 30%–79%，28 层平均 ${avgShare}%。`,
    window: (window: number, full: string, ppl: string) => `只留最近 ${window} 个 token，开头早被挤出去了。原来堆在它身上的权重只能分给窗口里的词：第 1–3 层几乎不用 sink，偏差很小；从第 4 层起偏差跳上去，困惑度从 ${full} 变成 ${ppl}。`,
    sinks: (window: number, sinks: number, ppl: string, reWindow: number, rePpl: string, full: string) => `在最近 ${window} 个 token 之外再留开头 ${sinks} 个，缓存的总数不变：多出来的权重又有了去处，困惑度回到 ${ppl}，和每步重算最近 ${reWindow} 个的 ${rePpl} 差不多。剩下和 ${full} 的差距，和“窗口外的内容本来就看不到”这个解释一致。`,
  },
  caption: (tokens: number, window: number, start: number) => `实测：Qwen3-0.6B-Base，WikiText-2 测试集前 ${tokens} 个 token，一次前向用 4D 掩码实现“每个词只看最近 ${window} 个，外加开头 s 个”，只统计位置 ${start} 以后的 token。和 StreamingLLM 的差别：这里仍用原始位置索引做 RoPE，不在缓存内重新分配索引；模型小得多，文本也不同，所以数字不能和论文的 5158 → 5.40 直接比。偏差柱按所有设置里最大的偏差统一缩放，上排灰块按最大的一层缩放。`,
};

export const sinkEvictText = widgetText('SinkEvict', { zh });
