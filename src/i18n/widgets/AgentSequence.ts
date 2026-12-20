import { widgetText } from '../widget-text';

export const agentSequence = widgetText('AgentSequence', {
  zh: {
    roles: {
      model: ['模型端', '脚本回放'],
      host: ['Codex', '调度循环'],
      tool: ['本地工具', 'Python 实跑'],
    },
    steps: {
      first: '第一次请求',
      call: '要求跑测试',
      execute: '执行测试',
      failed: '返回失败信息',
      follow: '第二次请求',
    },
    increment: '带上失败信息',
    describe: (from: string, to: string, action: string) => `${from} 发给 ${to}：${action}`,
  },
});
