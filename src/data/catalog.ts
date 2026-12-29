// One topic, one route. Aliases never get cards, neighbors or search results of their own.
export type SectionId = 'models' | 'structure' | 'systems' | 'post-training' | 'agent';
export type Topic = {
  id: string;
  title: string;
  nav: string;
  aliases: string[];
  keywords: string[];
  keepAliasAnchor?: boolean;
};
export type Group = { id: string; title: string; items: Topic[] };
export type Section = { id: SectionId; title: string; groups: Group[]; redirects?: string[] };
const topic = (
  id: string,
  title: string,
  aliases: string[] = [],
  keywords: string[] = [],
  nav = title.split('：')[0],
): Topic => ({ id, title, nav, aliases, keywords });
const group = (id: string, title: string, ...items: Topic[]): Group => ({ id, title, items });

export const sections: Section[] = [
  {
    id: 'models',
    title: '热门模型',
    redirects: ['models/files/'],
    groups: [
      group(
        'profiles',
        '模型选题',
        topic('qwen4-35b-a3b', 'Qwen4-35B-A3B'),
        topic('deepseek-v4.1-flash', 'DeepSeek-V4.1-Flash'),
        topic('kimi-k3.1-pro', 'Kimi K3.1 Pro'),
        topic('amazon-ergo', 'Amazon Ergo'),
        topic('inkling-2-mini', 'Inkling 2 Mini'),
        topic('glm-5.3-flash', 'GLM-5.3-Flash'),
        topic('qwen3.8-27b', 'Qwen3.8-27B'),
        topic('minimax-m3.1-flash', 'MiniMax-M3.1-Flash'),
      ),
    ],
  },
  {
    id: 'structure',
    title: '模型结构',
    groups: [
      group(
        'input',
        '输入',
        topic('tokenizer', 'Tokenizer：分词与编码', [], ['BPE', '分词器']),
        topic('embedding', 'Embedding：词嵌入'),
      ),
      group(
        'attention',
        '注意力与位置编码',
        topic(
          'attention',
          '因果自注意力：缩放点积与多头机制',
          ['attention-scaling', 'mha'],
          ['MHA', 'Self-Attention'],
          '因果自注意力与多头',
        ),
        topic(
          'position-encoding',
          '位置编码：相对位置与上下文扩展',
          ['rope', 'yarn', 'mrope', 'nope'],
          ['RoPE', 'M-RoPE', 'YaRN', 'NoPE'],
        ),
        topic(
          'kv-sharing',
          '键值共享与潜表示：MQA、GQA 与 MLA',
          ['mqa', 'gqa', 'mla'],
          [],
          'MQA · GQA · MLA',
        ),
        topic(
          'swa',
          '滑动窗口与 Attention Sink',
          ['attention-sink'],
          ['SWA', '注意力汇聚'],
          '窗口与 Attention Sink',
        ),
        topic(
          'sparse-compressed',
          '稀疏与压缩注意力：DSA、CSA 与 HCA',
          ['dsa', 'csa', 'hca'],
          [],
          '稀疏与压缩注意力',
        ),
        topic(
          'linear-attention',
          '线性注意力与状态空间模型',
          ['mamba', 'gated-deltanet', 'kda'],
          ['Mamba', 'Gated DeltaNet', 'KDA', 'SSM'],
          '线性注意力与状态空间',
        ),
      ),
      group(
        'ffn',
        'FFN',
        topic('swiglu', 'SwiGLU：门控前馈网络'),
        topic('moe', 'MoE：稀疏激活与专家路由', ['moe-routing'], ['混合专家'], 'MoE 稀疏激活与路由'),
        topic('ngram-embedding', 'N-gram 嵌入'),
      ),
      group(
        'norm',
        '残差与归一化',
        topic('residual', '残差连接与多路残差', ['hyper-connections'], ['Hyper-Connections']),
        topic('rmsnorm', 'RMSNorm 与 QK-Norm', ['qk-norm'], ['归一化'], 'RMSNorm 与 QK-Norm'),
      ),
      group(
        'output',
        '输出',
        topic('lm-head', '词表投影与解码采样', ['sampling'], ['LM Head', 'Top-p']),
        topic('mtp', 'MTP：多 token 预测'),
      ),
      group(
        'multimodal',
        '多模态',
        {
          ...topic('vlm', '视觉语言模型：从 ViT 到图文融合', ['vit'], ['视觉编码'], 'ViT 与 VLM'),
          keepAliasAnchor: true,
        },
        topic('omni', '全模态模型：视觉、语音与文本', [], [], 'Omni'),
      ),
    ],
  },
  {
    id: 'systems',
    title: '工程实现',
    groups: [
      group(
        'kv',
        'KV Cache 管理',
        topic('kv-cache', 'KV Cache：缓存原理与分页', ['paged-attention'], ['PagedAttention']),
        topic('radix-attention', '前缀复用与分层缓存', ['hicache'], ['RadixAttention', 'HiCache']),
      ),
      group(
        'schedule',
        '性能与调度',
        topic('serving-metrics', '推理性能指标', [], ['TTFT', 'TPOT', '吞吐']),
        topic(
          'request-scheduling',
          '连续批处理与分块预填充',
          ['continuous-batching', 'chunked-prefill'],
          [],
          '批处理与分块预填充',
        ),
        topic('pd-disaggregation', 'Prefill 与 Decode 分离', [], ['PD 分离'], 'PD 分离'),
      ),
      group(
        'distributed',
        '并行与训练显存',
        topic(
          'parallelism',
          '分布式并行与训练显存',
          ['training-memory'],
          ['DP', 'TP', 'PP', 'ZeRO', '激活重计算'],
          '并行与训练显存',
        ),
        topic('expert-parallel', '专家并行', [], ['EP']),
      ),
      group(
        'acceleration',
        '推理加速',
        topic('flash-attention', 'FlashAttention：分块计算', [], ['Online Softmax']),
        topic('speculative-decoding', '投机解码'),
      ),
      group(
        'precision',
        '量化',
        topic('quantization', '量化基础'),
        topic('gptq', 'GPTQ：权重量化'),
        topic('awq', 'AWQ 与 SmoothQuant', ['smoothquant']),
        topic('qat', 'QAT：量化感知训练'),
      ),
    ],
  },
  {
    id: 'post-training',
    title: '后训练',
    groups: [
      group(
        'supervision',
        '监督微调与蒸馏',
        topic('sft', 'SFT：监督微调与 LoRA', [], [], 'SFT 与 LoRA'),
        topic(
          'distillation',
          '知识蒸馏与推理蒸馏',
          ['on-policy-distillation'],
          ['On-Policy', '在策略蒸馏'],
          '知识与推理蒸馏',
        ),
      ),
      group(
        'preference',
        '偏好与策略优化',
        topic('reward-model', '奖励建模与 DPO', ['dpo'], ['Reward Modeling', '偏好优化']),
        topic('ppo-gae', 'PPO 与 GAE', [], ['RLHF', '优势估计']),
        topic('rloo', 'RLOO 与 GRPO', ['grpo'], ['组内优势']),
      ),
      group(
        'feedback',
        '验证与多轮决策',
        topic('rlvr-prm', '结果验证与过程监督', [], ['RLVR', 'PRM']),
        topic('agent-rl', 'Agentic RL：多轮决策'),
      ),
    ],
  },
  {
    id: 'agent',
    title: 'Agent',
    groups: [
      group(
        'tools',
        '工具调用与执行',
        topic('agent-loop', 'Agent Loop：模型与工具的交互'),
        topic(
          'function-calling',
          '工具调用与并行执行',
          ['parallel-tool-calls'],
          ['Function Calling', '并行工具调用'],
        ),
        topic('mcp', 'MCP：工具发现与调用'),
        topic('hooks', 'Hooks：事件与自动化'),
      ),
      group(
        'context',
        '指令、技能与上下文',
        topic('project-instructions', '项目指令：AGENTS.md 与 CLAUDE.md', [], [], '项目指令'),
        topic('agent-skills', 'Agent Skills：技能与按需加载', [], ['SKILL.md'], 'Agent Skills'),
        topic('context-window', '上下文窗口与压缩', ['context-compression'], ['上下文压缩']),
        topic('long-term-memory', '长期记忆'),
        topic('prompt-caching', '提示词缓存'),
      ),
      group(
        'coding',
        '编程 Agent',
        topic('codex-cli', 'Codex CLI'),
        topic('claude-code', 'Claude Code'),
        topic('deepseek-harness', 'DeepSeek Harness', [], ['Cordis']),
        topic('permissions-and-sandbox', '权限与沙箱'),
      ),
      group(
        'orchestration',
        '任务编排与协作',
        topic('agent-harness', 'Agent Harness：运行环境与调度'),
        topic('task-planning', '任务规划'),
        topic(
          'subagent',
          'Subagent 与多智能体协作',
          ['multi-agent'],
          ['Multi-Agent', '子智能体'],
          '子智能体与多智能体协作',
        ),
      ),
      group(
        'evaluation',
        '评测与自我改进',
        topic('agent-evaluation', 'Agent 评测'),
        topic('rsi', 'RSI：递归自我改进'),
      ),
    ],
  },
];

export function pathFor(section: SectionId, id: string) {
  return (section === 'models' || section === 'agent' ? `${section}/` : '') + id + '/';
}
export const entries = sections.flatMap((section) =>
  section.groups.flatMap((group) =>
    group.items.map((item) => ({
      ...item,
      section: section.id,
      group: group.id,
      anchor: section.groups.some((g) => g.id === item.id) ? `topic-${item.id}` : item.id,
      path: pathFor(section.id, item.id),
      groupTitle: group.title,
      sectionTitle: section.title,
    })),
  ),
);
export type Entry = (typeof entries)[number];
export const redirects = [
  ...entries.flatMap((entry) =>
    entry.aliases.map((alias) => ({ from: pathFor(entry.section, alias), to: entry.path })),
  ),
  ...sections.flatMap((section) =>
    (section.redirects ?? []).map((from) => ({ from, to: section.id + '/' })),
  ),
];
