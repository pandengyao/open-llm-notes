// Text for src/components/widgets/QuantGrid.svelte (16 real weights of Qwen3-0.6B-Base rounded to the nearest grid
// point at 2 to 8 bits, with one step size per matrix, row or group). The weights and errors stay in the component.
import { widgetText } from '../widget-text';
import type { Rich } from '../widget-text';

const zh = {
  // Each granularity: tab label, and which numbers share the step size
  grans: {
    tensor: { label: '整个矩阵共用一个步长', who: '整个矩阵' },
    row: { label: '每行一个', who: '这一行（3072 个数）' },
    g128: { label: '每 128 个一组', who: '这一组（128 个数）' },
  },
  bits: (b: number) => `${b} 位`,
  bitsChange: (from: number, to: number) => `${from} 位 → ${to} 位：`,
  granChange: (from: string, to: string) => `${from} → ${to}：`,
  plotLabel: (step: string, zeros: number) => `16 个权重量化前后的值，步长 ${step}，其中 ${zeros} 个被取成 0`,
  code: '编码',
  channels: '16 个输入通道（第 1608–1623 个）',
  bitsLabel: '位宽',
  levels: (n: number) => `${n} 个格点`,
  gransLabel: '几个数共用一个步长',
  legend: { o: '原来的权重（圆点是精确值）', q: '量化后实际用的值', l: '本来不是 0、被取成了 0', dense: '格点太密，没有画出来' },
  stats: {
    step: { k: (k: number) => `步长 Δ = max|w| ÷ ${k}`, k2: (who: string, max: string) => `max|w| 取${who}的最大值 ${max}` },
    zeros: { k: '这 16 个里编码是 0 的', k2: '红框：原来不是 0、被取成了 0，这一路输入在这一行里被关掉' },
    err: { k: '整个矩阵的输出误差', k2: '这一层全部权重、512 个真实输入，‖ŴX − WX‖ ÷ ‖WX‖' },
  },
  states: {
    tensor: (step: string, zeros: number) => `整个矩阵最大的那个数（0.49）定了步长 ${step}，${zeros === 16 ? '这一组数全都比半个步长小，16 个全被取成 0。' : `这一组数大多比半个步长小，16 个里 ${zeros} 个被取成 0。`}`,
    tensor3: '唯一留下的 0.097 被取到格点 0.164，反而大了七成。',
    b2: '2 位按这里的对称规则只剩 −1、0、1 三个格点，绝大多数数落在 0 上。',
    b8: (n: number, err: string) => `${n} 个格点已经很密，取整误差只有步长的一半以内，输出误差约 ${err}%。`,
    finer: (who: string) => `步长由${who}里最大的数决定；同一把尺子管的数越少，最大值越接近这组数本身，步长越细。`,
  },
  caption: ['真实数据：Qwen3-0.6B-Base 第 12 层 mlp.down_proj 第 20 行的 16 个权重。量化规则是对称窄范围（格点 −K…K，K = 2', { sup: 'b−1' }, ' − 1，有一个编码不用），只演示取最近格点（RTN），不做任何补偿。左边的数字是整数编码，实际值是编码 × 步长。误差用 WikiText-2 测试集开头 512 个 token 在这一层的真实输入算，脚本 scripts/quantization/bits_ladder.py。'] as Rich,
};

export const quantGridText = widgetText('QuantGrid', { zh });
