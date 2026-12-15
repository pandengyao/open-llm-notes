// Text for src/components/widgets/MqaBatch.svelte (bytes read per step and throughput of MHA and MQA as more sequences
// share the weights, at Llama-2-7B's shape). The numbers are computed in the component.
import { widgetText } from '../widget-text';

const zh = {
  rows: { mha: '32 个头各一组 K、V', mqa: '32 个头共用一组' },
  batch: '同时生成几条序列',
  batchValue: (b: number) => `${b} 条`,
  batchUnit: '条',
  aria: (mha: string, mqa: string) => `每一步要从显存读的字节：MHA ${mha} GB，MQA ${mqa} GB；显存 80 GB`,
  legend: { weights: (b: number) => `权重 13.5 GB，每一步读一次，${b} 条序列共用`, cache: 'KV cache，每条序列各一份', memory: '一张卡 80 GB' },
  noFit: '放不下',
  stats: {
    k: (name: string) => `${name}：一张卡每秒最多生成多少 token`,
    k2: (fits: boolean, per: string, bytes: string, cap: number, mha: boolean) => `${fits ? `每个 token 摊到读取 ${per} GB` : `要 ${bytes} GB，最多放 ${cap} 条`}；每条序列的缓存 ${mha ? '2 GiB' : '64 MiB'}`,
  },
  states: {
    few: (b: number, mha: string, mqa: string) => `只生成 ${b} 条时，每一步读的主要是权重，两种做法差不多：MHA 每个 token 摊到 ${mha} GB，MQA ${mqa} GB。往右拖，让更多序列分摊权重。`,
    fits: (b: number, mha: string, mqa: string) => `${b} 条序列分摊 13.5 GB 的权重，可 MHA 的缓存每条各占 2 GiB，摊不掉：每个 token 摊到 ${mha} GB，条数再多也降不到 2.15 GB 以下。MQA 每条只占 64 MiB，摊到 ${mqa} GB。`,
    over: (b: number, mhaBytes: string, cap: number, best: string, mqaBytes: string, mqaTps: string, gain: string) => `${b} 条序列的 MHA 缓存加上权重要 ${mhaBytes} GB，一张卡放不下（最多 ${cap} 条，每秒约 ${best} 个 token）。MQA 只要 ${mqaBytes} GB，每秒约 ${mqaTps} 个，是 MHA 放满时的 ${gain} 倍。`,
  },
  caption: '按形状算的估算，不是实测。模型取 Llama-2-7B 的形状（32 层，32 个头 × 128 维，权重 13.48 GB），每条序列都在 4096 个 token 的位置，缓存按 16 位算；MQA 版只把 K、V 改成 1 组，权重按不变算（Shazeer 2019 把省下的参数加进了 FFN，总参数不变）。每一步要把权重和所有序列的缓存从显存读一遍，时间取“读完的时间”和“算完的时间”中较大的一个，按 H100 SXM 的 3.35 TB/s 和 989 TFLOPS 算，不算激活、通信和内核开销；实际速度会更低。脚本 scripts/mqa/mqa_batch.py。',
};

export const mqaBatchText = widgetText('MqaBatch', { zh });
