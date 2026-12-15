// Text for src/components/widgets/SmoothShift.svelte (SmoothQuant: move quantization difficulty from activations
// to weights with a per-channel scale, swept over α on real Qwen3-0.6B-Base data). The data stay in the component.
import { widgetText } from '../widget-text';
import type { Rich } from '../widget-text';

const zh = {
  off: '不平滑',
  change: (from: string, to: string) => `${from} → ${to}：`,
  // The sentence under the figure, by range of α
  notes: {
    off: (ch: number, max: string, bad: number, levels: number) => `原模型：激活里第 ${ch} 号输入通道最大到 ${max}，整个张量共用的步长是它的 1/127；这 16 个里有 ${bad} 个通道只用得上不到 ${levels} 个格点。权重这边很平，没有一个通道吃亏。`,
    low: (max: string, bad: number, levels: number) => `α 太小：激活仍然不平（最大 ${max}），${bad} 个激活通道只用得上不到 ${levels} 个格点；权重这边还很宽松。α = 0 时 s = 1/max|W|，难度全推给了激活，比不平滑还差。`,
    full: (max: string, bad: number, levels: number) => `走到头：s = max|X|，激活每个通道的最大值都变成 1，通道之间的幅度差别全推到了权重上；权重最大到 ${max}，${bad} 个权重通道只用得上不到 ${levels} 个格点。`,
    high: (max: string, bad: number, levels: number) => `α 太大：激活已经很平，更多的量化难度转到了权重上，权重最大到 ${max}，${bad} 个权重通道只用得上不到 ${levels} 个格点。`,
    mid: (equal: boolean, act: string, w: string, from: string, to: string) => `两边都还过得去：每个通道的激活最大值和权重最大值${equal ? '正好相等，都是 √(max|X|·max|W|)' : '接近'}。激活最大 ${act}，权重最大 ${w}，输出误差从不平滑的 ${from}% 降到 ${to}%。`,
  },
  plotLabel: (act: string, w: string, err: string) => `16 个输入通道上激活和权重的最大幅度；激活张量最大 ${act}，权重张量最大 ${w}，输出误差 ${err}%`,
  panels: { act: '激活 X ÷ s：每个通道的最大 |x|', w: '权重 W × s：每个通道的最大 |w|' },
  tensorMax: (v: string) => `张量最大 ${v}`,
  channel: (ch: number) => `通道 ${ch}`,
  smaller: '激活小 →',
  alpha: '迁移强度 α',
  legend: {
    n: (levels: number) => `能用上 ${levels} 个以上格点`,
    b: (levels: number) => `只用得上不到 ${levels} 个格点（正半轴，共 127 个）`,
    l: '整个张量的最大值，决定共用的步长',
  },
  stats: {
    act: '激活通道里格点不够用的',
    w: '权重通道里格点不够用的',
    err: { k: '这一层的输出误差（W8A8）', k2: (off: string) => `全部 3072 个通道、512 个 token；不平滑时 ${off}%` },
  },
  caption: ['真实数据：Qwen3-0.6B-Base 第 7 层 mlp.down_proj，WikiText-2 测试集开头 512 个 token 在这一层的真实输入；画出 3072 个输入通道中的 16 个（激活最大的 4 个，加上按激活幅度均匀取的 12 个），纵轴是对数。缩放 s', { sub: 'j' }, ' = max|X', { sub: 'j' }, '|', { sup: 'α' }, ' ÷ max|W', { sub: 'j' }, '|', { sup: '1−α' }, '（SmoothQuant 论文式 4），不量化时 (X ÷ s)(W × s) 和原来完全相等。量化是 per-tensor 对称 INT8（激活和权重各一个步长 = 张量最大值 ÷ 127）。输出误差 = ‖Ŷ − Y‖ ÷ ‖Y‖，脚本 scripts/smoothquant/alpha_sweep.py。'] as Rich,
};

export const smoothShiftText = widgetText('SmoothShift', { zh });
