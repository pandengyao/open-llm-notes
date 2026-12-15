import { widgetText } from './widget-text';

export const pipelineText = widgetText('RequestPipeline', {
  zh: {
    title: '从请求入队到逐步解码',
    scenario: '以部分命中前缀缓存的请求为例。调度器在每轮迭代都可以调整批次。',
    'continuous-batching': { label: '请求调度', note: '按可用预算组批' },
    'radix-attention': { label: '前缀匹配', note: '复用命中部分的键值' },
    'chunked-prefill': { label: '预填充', note: '计算剩余提示的键值' },
    sampling: { label: '首个 token', note: '从末位置的分布采样' },
    'kv-cache': { label: '解码循环', note: '读历史键值，追加新键值' },
  },
});
