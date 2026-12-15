import { widgetText } from './widget-text';

export const volumes = widgetText('SectionPlate', { zh: {
  structure: ['嵌入', '因果注意力', '词表分布'],
  systems: ['请求', '迭代调度', '缓存块'],
  'post-training': ['同一提示', '回答与奖励', '组内优势'],
}, en: {
  structure: ['Vectors', 'Causal attention', 'Next token'],
  systems: ['Requests', 'Scheduling', 'KV blocks'],
  'post-training': ['Prompt', 'Rewards', 'Advantage'],
} });

const zh = {
  projections: ['输入', '查询', '键', '值', '注意力输出投影'],
  sampling: ['小说', '杂志', '漫画', '笔记本', '其他', '抽中', '示意分布 · 单次采样'],
  vlm: ['视觉网格', '空间合并', '插入序列'],
  omni: ['视频', '音频', '时间段', '时间索引'],
  'serving-metrics': ['到达', '首个输出', '生成间隔'],
  parallelism: ['切分输入', '局部乘积', '归约求和'],
  'training-memory': ['参数', '梯度', '优化器', '完整副本', '分片'],
  'reward-model': ['选中', '落选', '共享打分器', '分数差'],
  'ppo-gae': ['时序差分残差', '反向递推', '优势'],
  rloo: ['当前', '其余的均值', '相减'],
  'rlvr-prm': ['步骤 1', '步骤 2', '步骤 3', '乘积'],
  'agent-rl': ['动作', '观察', '策略损失', '保留', '排除'],
  'on-policy-distillation': ['前缀', '教师采样', '学生采样', '正确', '偏离'],
  lora: ['冻结主干', '可训练', '相加'],
  'omni-output': ['音视频与文本', '文本', '语音码', '波形'],
  'kv-layout': ['已有位置', '追加', '每头四维'],
} as const;
export type PlateId = keyof typeof zh;
export const plateText = widgetText<Record<PlateId, readonly string[]>>('MechanismPlate', { zh });
