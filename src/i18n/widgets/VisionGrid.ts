import { widgetText } from '../widget-text';

const zh = {
  dimensions: '处理后尺寸（高 × 宽，像素）',
  announcement: '发布公告',
  input: '分块网格',
  output: '合并后形状',
  patch: (p: number, m: number) => `块边长 ${p} px，${m} × ${m} 合并`,
  shape: (rows: number, width: number) => `${rows} 行，每行 ${width} 维`,
  key: '每个色块代表合并后的一个位置。点击模型名查看原始配置，点击日期核对发布公告。',
};
export const visionGridText = widgetText('VisionGrid', { zh });
