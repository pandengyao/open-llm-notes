// Text for src/components/widgets/PdSplit.svelte (8 GPUs split between prefill and decode, after DistServe's Figure 1).
// The per-GPU throughputs stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  prefillGpus: '预填充用几张卡',
  splitValue: (a: number, d: number) => `预填充 ${a} 张，解码 ${d} 张`,
  windowLabel: 'GPU 分配与两阶段吞吐对照图',
  barsLabel: (n: number, a: number, d: number, cp: string, cd: string, g: string, colo: string) => `${n} 张卡里 ${a} 张做预填充、${d} 张做解码：预填充侧每秒能接 ${cp} 个请求，解码侧 ${cd} 个，整体 ${g} 个，合并部署是 ${colo} 个`,
  role: { pre: '预填充', dec: '解码' },
  gpus: (n: number) => `${n} 张 GPU`,
  rows: { pre: '预填充侧能接', dec: '解码侧能接', total: '整体（取较小）' },
  colo: (n: number, rps: string) => `同样 ${n} 张卡合并部署：${rps} rps`,
  stats: {
    rps: { k: '每秒能接的请求（满足时延要求）', k2: (prev: string | null, colo: string, ratio: string) => `${prev === null ? '' : `上一档：${prev}。`}合并部署 ${colo}；现在是它的 ${ratio} 倍` },
    perGpu: { unit: 'rps/卡', k: '平均每张卡', k2: (colo: number) => `合并部署每卡 ${colo}；论文的 2 张预填充 + 1 张解码是每卡 3.3` },
    link: { k: '要把 KV 从预填充卡传到解码卡', k2: '每个 512 token 请求的 KV 约 0.42 GB（按 OPT-13B 的形状，FP16）× 每秒请求数' },
  },
  states: {
    pre: (a: number, cp: string, d: number, cd: string, idle: string, more: boolean) => `预填充侧是瓶颈：${a} 张卡一秒只能接 ${cp} 个请求，${d} 张解码卡本来能接 ${cd} 个，有 ${idle} rps 的能力闲置。${more ? '再拨一张卡给预填充试试。' : ''}`,
    dec: (d: number, cd: string, a: number, cp: string, idle: string, fewer: boolean) => `解码侧是瓶颈：${d} 张卡一秒只能接 ${cd} 个请求，${a} 张预填充卡本来能接 ${cp} 个，有 ${idle} rps 的能力闲置。${fewer ? '把一张卡还给解码试试。' : ''}`,
    even: '两侧正好一样。',
    best: (a: number, d: number) => `${a} : ${d} 在这 7 种分法里最好，两侧几乎一样快。`,
    worse: (colo: string) => `比例不对时，拆开反而不如合并部署的 ${colo} rps：一侧的卡忙不过来，另一侧的卡闲着。`,
  },
  caption: '示意模型，数字取自 DistServe（Zhong 等 2024，arXiv 2401.09670）图 1 的单一设置：13B 模型、输入 512 个 token、输出 64 个、A100 80GB、SLO 达标率 90%；单卡只做预填充 5.6 rps，只做解码 10 rps，合并在一张卡上 1.6 rps（vLLM）。这三个数换一个模型、长度或时延要求就会不同。假设每个阶段的吞吐随卡数线性增加（论文按副本数扩展，§3.2），两阶段之间的链路够快。图 1 只写了“13B 参数”，KV 大小按 OPT-13B 的形状算（Kwon 等 2023，arXiv 2309.06180，§3）：每个 token 819,200 字节，512 个 token 约 0.42 GB。计算脚本：scripts/pd-disaggregation/pd_model.py。',
};

export const pdSplitText = widgetText('PdSplit', { zh });
