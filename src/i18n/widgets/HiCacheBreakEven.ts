// Text for src/components/widgets/HiCacheBreakEven.svelte (per token: loading a cached prefix back from CPU memory,
// remote storage or SSD versus recomputing it). The model sizes and bandwidths stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  notes: { q06: 'GQA，8 组 KV、每组 128 维', q32: 'GQA，8 组 KV、每组 128 维', dsv3: 'MLA，每层只存 576 个数；激活参数 37B' },
  // Each storage tier: its name, the row label, and the link it goes over
  links: {
    cpu: { label: 'CPU 内存', from: '从 CPU 内存搬回', sub: 'PCIe 5.0 x16，约 64 GB/s' },
    net: { label: '远端存储', from: '从远端存储搬回', sub: '400 Gb/s 网卡，50 GB/s' },
    ssd: { label: '本地 NVMe SSD', from: '从本地 SSD 搬回', sub: '约 7 GB/s' },
  },
  modelsLabel: '选一个模型',
  modelNote: (note: string, kib: string, gflop: string) => `${note}：每个 token 的 KV cache ${kib} KiB，重新预填充一个 token 约 ${gflop} GFLOP`,
  chartLabel: (re: string, rows: { label: string; us: string }[]) => `每个 token：重算 ${re} 微秒；${rows.map((r) => `${r.label}搬回 ${r.us} 微秒`).join('，')}`,
  recompute: { name: '重新预填充', sub: 'H100，峰值的 50%' },
  stats: {
    breakEven: { k: '搬运要比重算快，链路至少要有的带宽', k2: '= 每 token 的 KV 字节数 ÷ 重算一个 token 的时间' },
    cpu: { v: (n: number) => `${n} 倍`, k: '从 CPU 内存搬回，比重算快', k2: '每个 token 平均，前缀 8K；没算排队和启动延迟' },
  },
  states: {
    slow: (model: string, times: string) => `${model} 每个 token 的运算很少，KV 却不小：从 SSD 搬回来反而比重算慢 ${times} 倍，从内存搬也只快一倍左右。小模型放到慢存储里的缓存，不如丢弃后重算。`,
    q32: '换成 32B：KV 只多了一倍多，每个 token 的运算却多了约 40 倍。临界带宽降到约 2 GB/s，三层存储搬回来都比重算快。',
    mla: 'MLA 每个 token 只存 68.6 KiB，运算量又大：临界带宽不到 1 GB/s，哪一层搬回来都比重算快得多。',
  },
  // The script path sits between the two parts, set as code in the component
  caption: ['理想化估算，只比两个时间：搬回 = 每 token 的 KV 字节数（BF16）÷ 链路带宽；重算 = 预填充一个 token 的运算量 ÷（H100 BF16 稠密峰值 989 TFLOPs/s × 50%）。运算量按 2 × 参数量（不含 embedding 和输出头）加上前缀 8K 时注意力的平均运算。三条链路的带宽是标称值，50% 也是假设，都是示意；没有算排队、启动延迟、搬运和计算的重叠，也没有算多卡切分（DeepSeek-V3 放不进一张卡，这里只看比例）。模型配置取自各自的 config.json。计算见 ', '。'],
};

export const hiCacheBreakEvenText = widgetText('HiCacheBreakEven', { zh });
