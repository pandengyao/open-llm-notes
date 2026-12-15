import { widgetText } from './widget-text';

const zh = {
  sft: ['对话序列', '移位标签', '逐位置交叉熵', '只平均回答项'],
  dpo: ['当前策略分数', '参考策略分数', '两回答的相对优势', '偏好分类损失'],
  grpo: ['组内奖励与基线', '逐位置概率比', '裁剪代理目标', '更新策略'],
  distillation: ['教师软目标', '学生分布', '逐位置 KL 散度', '更新学生'],
} as const;

export type Objective = keyof typeof zh;
export const objectives = widgetText<Record<Objective, readonly string[]>>('ObjectiveFlow', { zh });
