// Reading lenses, not new subject categories. Every step points inside an existing article.
import { pathOf } from './articles.ts';

export const lenses = {
  fundamentals: '经典基础', frontier: '前沿解析', evolution: '技术演进', verify: '动手验证',
};
interface Step { topic: string; label: string; anchor?: string; model?: string }
interface Investigation {
  id: string;
  path: string;
  question: string;
  check: string;
  steps: Record<keyof typeof lenses, Step>;
}

export const investigations: Investigation[] = [
  {
    id: 'visual-tokens', path: 'multimodal',
    question: '图像位置同为 98 行，视觉信息就以同样的方式进入模型吗？',
    check: '固定宽度，把高度翻倍。核对处理器输出，再判断哪些差异无法从行数推断。',
    steps: {
      fundamentals: { topic: 'vit', anchor: 'worked-example', label: '从切块到投影' },
      frontier: { topic: 'vlm', anchor: 'vision-frontier', label: 'Qwen4 的占位展开' },
      evolution: { topic: 'vlm', anchor: 'vision-evolution', label: '从窗口到 DeepStack' },
      verify: { topic: 'vlm', anchor: 'vision-grid', label: '换图像尺寸' },
    },
  },
  {
    id: 'kv-selection', path: 'attention-cache',
    question: '选择预算是 2048 个位置，为什么缓存还会增长？',
    check: '跨过一个索引块的边界，比较可见位置数和新增字节，再拆分固定状态与逐位置缓存。',
    steps: {
      fundamentals: { topic: 'kv-cache', anchor: 'worked-example', label: '缓存的读与写' },
      frontier: { topic: 'kv-cache', anchor: 'qsa-cache', label: 'Qwen4 的选择预算' },
      evolution: { topic: 'dsa', label: '从 MLA 到稀疏选择' },
      verify: { topic: 'kv-cache', model: 'qwen4-35b-a3b', anchor: 'kv-calc', label: '拆解缓存' },
    },
  },
  {
    id: 'missing-rewards', path: 'alignment',
    question: '验证器没有返回分数，能按零分处理吗？',
    check: '保留前三个分数，只把最后一项改成缺失。对比两个版本中第二份回答的优势。',
    steps: {
      fundamentals: { topic: 'rloo', anchor: 'worked-example', label: '留一基线' },
      frontier: { topic: 'grpo', anchor: 'worked-example', label: 'GRPO 组内标准化' },
      evolution: { topic: 'grpo', anchor: 'trl-scale', label: 'TRL 的缺失值处理' },
      verify: { topic: 'grpo', anchor: 'experiment-grpo-missing', label: '切换评分' },
    },
  },
];

export function investigationSteps(item: Investigation) {
  return (Object.keys(lenses) as (keyof typeof lenses)[]).map(lens => {
    const step = item.steps[lens];
    const target = pathOf(step.topic, step.anchor);
    const href = step.model ? target.replace('#', `?kv=${step.model}#`) : target;
    return { lens, ...step, href };
  });
}
