// Text for src/components/widgets/RopeRotation.svelte (adding a position vector against rotating by position: does the
// score of two tokens a fixed distance apart change when both move back?).
import { widgetText } from '../widget-text';

const zh = {
  aria: (m: number, n: number, score: string) => `q 在第 ${m} 个位置，k 在第 ${n} 个位置，内积 ${score}`,
  circleCap: '一对维度上的 q、k（示意）',
  curveCap: '内积随“整体往后挪”的变化',
  shifted: (n: number) => `挪 ${n} 格`,
  tags: { rope: '旋转', add: '相加' },
  modesLabel: '怎么给 q、k 加位置',
  modes: { add: '加一个位置向量', rope: '按位置旋转（RoPE）' },
  gapsLabel: '两个词相隔多远',
  gapsLead: '相隔',
  gap: (n: number) => `${n} 个位置`,
  shift: '两个词一起往后挪',
  shiftValue: (n: number) => `往后挪 ${n} 个位置`,
  stats: {
    score: { k: 'q 和 k 的内积', k2: (m: number, n: number) => `q 在第 ${m} 位，k 在第 ${n} 位` },
    range: { k: (max: number) => `挪 0 到 ${max} 格，内积最大最小差多少`, k2: (gap: number) => `相隔都是 ${gap} 个位置` },
  },
  states: {
    rope: (shift: number, score: string, gap: number) => (shift === 0 ? '两个向量各转过自己位置那么多角度。往右拖滑块：两个都多转同样的角度，夹角不变，内积也不变。' : `两个都多转了 ${shift} 格的角度，夹角没变，内积还是 ${score}。分数只认“相隔 ${gap} 个位置”。`),
    add: (shift: number, gap: number, base: string, score: string) => (shift === 0 ? '位置向量直接加到 q、k 上。往右拖滑块，看相隔同样远的两个词，分数会不会变。' : `相隔还是 ${gap} 个位置，内积从 ${base} 变成了 ${score}：分数里混进了“它们在第几个位置”。`),
  },
  caption: '示意：只画一对维度，q、k 的内容和每个位置转过的角度（0.45 弧度）都是手选的数。“相加”这一边把一个随位置旋转、长度固定的向量直接加在 q、k 上，代表加法式的位置编码；淡色线是另一种做法在同样设置下的曲线，方便对照。真实的 RoPE 每个头有几十对维度，每对用不同的转速。',
};

export const ropeRotationText = widgetText('RopeRotation', { zh });
