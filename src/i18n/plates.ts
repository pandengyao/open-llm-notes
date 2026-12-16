import { widgetText } from './widget-text';

export const volumes = widgetText('SectionPlate', { zh: {
  structure: ['嵌入', '因果注意力', '词表分布'],
  systems: ['请求', '迭代调度', '缓存块'],
  'post-training': ['同一提示', '回答与奖励', '组内优势'],
}, en: {
  structure: ['Vectors', 'Causal mask', 'Next token'],
  systems: ['Requests', 'Scheduling', 'KV blocks'],
  'post-training': ['Prompt', 'Rewards', 'Advantage'],
} });

// Legacy drawings that still need kit.svg's shared hatch definitions.
export const partText = widgetText('PartFigure', { zh: {
  withoutSkip: '没有残差', replace: '逐层替换', withSkip: '有残差', stream: '残差流', delta: '逐层累加增量',
  patch: '图像块', axes: ['时间', '行', '列'], split: '旋转维度分三段',
  lookup: '查表', examples: ['猫', '狗', '兔', '书', '纸'],
  gate: ['整块一个门', '每一列一个门'], overwrite: '这一列先擦后写', example: '示意特例',
  weights: '权重', unscaled: '不缩放', divide: '除以',
  logical: '逻辑块', physical: '物理块', occupied: '其他请求',
  prefix: '系统提示', docs: ['文档 A', '文档 B'], questions: ['问题 1', '问题 2'], cached: '已缓存',
  scores: '不写回显存', onChip: '片上 SRAM', compute: '分块计算', write: '写回',
} });

const zh = {
  'shared-kv': ['64 个查询头（仅画部分）', '共享一条 512 维记录', '用作 K 打分', '用作 V 读出'],
  'interleaved-rope': ['32 对旋转维度 · 频率交错', '时间', '行', '列', '另有 192 维不旋转'],
  qsa: ['均值 → 归一化 → 旋转', '尾部', '得分', '选中位置', '完整块', '块外追加'],
  kpool: ['门控加权汇聚', '尾部', '得分', '选中位置', '完整块', '块外追加'],
  csa2: ['编码器 · 全局源层', '解码器 · 全局源层', '条', '共享前的条目数，不含窗口'],
  'block-sparse': ['逐键打分', '块内最大', '当前块', '优先', '保留第 1、3 块的有效位置'],
  'output-gate': ['聚合结果', '门值', '门控输出', '逐维相乘，分母不变'],
  'gated-residual': ['输入流', '读门', '子层', '写门', '分别写回四条旁路'],
  'relative-bias': ['相对距离', '查询相关的偏置', '范围外偏置为零，键仍可见'],
  sft: ['输入', '目标', '掩码'],
  dpo: ['更新前', '更新后', '选中', '落选', '概率比'],
  grpo: ['奖励', '组内优势'],
  distillation: ['教师', '学生'],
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
