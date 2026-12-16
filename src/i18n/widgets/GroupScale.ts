import { widgetText } from '../widget-text';

const zh = {
  choose: '回答 D 的奖励',
  option: (n: number | null) => n === null ? '缺失' : `${n} 分`,
  stats: (n: number, mean: string) => `基线计入 ${n} 项，均值 ${mean}`,
  readout: (i: number, value: string) => `回答 ${'ABCD'[i]} 的优势为 ${value}`,
  explains: [
    '四份回答都有分数。两版都用样本标准差，优势一致。',
    '零分也是有效观测。组均值降到 1，恰好等于回答 B 的分数。',
    '旧版按零分计入 D。新版把 D 排除，均值升至 4/3。B 仍是 1 分，优势却变成负数。',
  ],
};
export const groupScaleText = widgetText('GroupScale', { zh });
