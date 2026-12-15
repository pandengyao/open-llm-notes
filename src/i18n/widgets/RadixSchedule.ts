// Text for src/components/widgets/RadixSchedule.svelte (the same queue of 8 requests run first-come-first-served or
// longest-prefix-first, with room for one document in the cache). The lengths stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  plans: { fcfs: '先来先服务', prefix: '命中前缀最长的先做' },
  plansLabel: '排队的请求按什么顺序执行',
  arrive: '到达顺序',
  run: '执行顺序（每格下面是这条请求命中的 token）',
  runLabel: (order: string[], hit: string) => `执行顺序 ${order.join('、')}，命中 ${hit} 个 token`,
  legend: { a: '问文档 A', b: '问文档 B', hit: '文档的缓存还在，直接用' },
  stats: {
    rate: { k: '缓存命中率', k2: '命中的提示 token ÷ 全部提示 token（SGLang 论文 §3 的定义）' },
    prefill: { k: '要预填充的 token', k2: (total: string) => `8 条请求一共 ${total} 个；每份文档至少要算一次` },
  },
  states: {
    fcfs: 'A、B 交替执行，缓存只放得下一份文档：每来一条，上一份文档刚被淘汰，一次也没命中。树和淘汰规则都没问题，问题出在顺序上。',
    prefix: '同一队请求，先把问 A 的 4 条做完再做 B：每份文档只算一次，后面 3 条都命中。这就是 SGLang 的排序规则，按树的深度优先顺序走。',
  },
  // The script path sits between the two parts, set as code in the component
  caption: ['示意数据：文档 3000 个 token、问题 50 个、缓存空间 4000 个 token 都是示意值，一次只跑一条请求。真实调度按批次进行，规则相同：每次从队列里挑命中前缀最长的请求（SGLang 论文 §3 与附录算法 1）。计算见 ', '。'],
};

export const radixScheduleText = widgetText('RadixSchedule', { zh });
