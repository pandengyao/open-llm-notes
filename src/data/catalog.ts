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
        '整体架构与输入表示',
        topic(
          'transformer',
          'Transformer：解码器架构与前向计算',
          [],
          ['Transformer 架构', 'Decoder-only', '前向传播'],
        ),
        topic('tokenizer', 'Tokenizer：分词与编码', [], ['BPE', '分词器']),
        topic(
          'embedding',
          'Token 嵌入：从 ID 到向量',
          [],
          ['Token Embedding', '嵌入层', 'Embedding：词嵌入'],
        ),
        topic('ngram-embedding', 'N-gram 嵌入：查表与条件记忆', [], ['Engram']),
      ),
      group(
        'attention',
        '注意力与序列建模',
        topic(
          'attention',
          '因果自注意力：缩放点积与多头机制',
          ['attention-scaling', 'mha'],
          ['MHA', 'Self-Attention', '注意力', '因果掩码', '多头注意力', '因果自注意力与多头'],
        ),
        topic(
          'position-encoding',
          '位置编码：相对位置与上下文扩展',
          ['rope', 'yarn', 'mrope', 'nope'],
          ['RoPE', 'M-RoPE', 'YaRN', 'NoPE', '长上下文'],
        ),
        topic(
          'kv-sharing',
          'MQA、GQA 与 MLA：怎样缩小 KV Cache？',
          ['mqa', 'gqa', 'mla'],
          ['KV 头', 'KV 共享', '键值共享与潜表示：MQA、GQA 与 MLA'],
          'MQA · GQA · MLA',
        ),
        topic('swa', '滑动窗口与 Attention Sink', ['attention-sink'], ['SWA', '注意力汇聚']),
        topic(
          'sparse-compressed',
          '稀疏与压缩注意力：长上下文里保留什么？',
          ['dsa', 'csa', 'hca'],
          ['QSA', 'CSA2', '稀疏注意力', '稀疏与压缩注意力：DSA、CSA 与 HCA'],
        ),
        topic(
          'linear-attention',
          '线性注意力与状态空间模型',
          ['mamba', 'gated-deltanet', 'kda'],
          ['Mamba', 'Gated DeltaNet', 'KDA', 'SSM'],
        ),
      ),
      group(
        'ffn',
        '前馈网络（FFN）',
        topic('swiglu', 'SwiGLU：门控前馈网络'),
        topic(
          'moe',
          'MoE：稀疏激活与专家路由',
          ['moe-routing'],
          ['混合专家', 'Mixture of Experts', 'MoE 稀疏激活与路由'],
          'MoE 与专家路由',
        ),
      ),
      group(
        'norm',
        '残差与归一化',
        topic(
          'residual',
          '残差连接：从单路到多路',
          ['hyper-connections'],
          ['Hyper-Connections', 'mHC'],
          '残差连接与多路残差',
        ),
        topic('rmsnorm', 'RMSNorm 与 QK-Norm：归一化的方法与位置', ['qk-norm'], ['归一化']),
      ),
      group(
        'output',
        '输出与预测',
        topic(
          'lm-head',
          'LM Head 与采样：下一个 token 怎么选？',
          ['sampling'],
          ['LM Head', 'Top-p', 'logits', '词表投影与解码采样'],
          '词表投影与采样',
        ),
        topic('mtp', 'MTP：多 token 预测', [], [], 'MTP 多 token 预测'),
      ),
      group(
        'multimodal',
        '多模态',
        {
          ...topic('vlm', '视觉语言模型：从 ViT 到图文融合', ['vit'], ['视觉编码'], 'ViT 与 VLM'),
          keepAliasAnchor: true,
        },
        topic('omni', '全模态模型：文本、图像与音频', [], ['全模态模型：视觉、语音与文本']),
      ),
    ],
  },
  {
    id: 'systems',
    title: '工程实现',
    groups: [
      group(
        'schedule',
        '推理性能与调度',
        topic(
          'serving-metrics',
          '推理性能：首 token 延迟、生成速度与吞吐量',
          [],
          ['TTFT', 'TPOT', '吞吐', '首字延迟', 'Throughput'],
          '推理性能指标',
        ),
        topic('request-scheduling', '连续批处理与分块预填充', ['continuous-batching', 'chunked-prefill']),
        topic(
          'pd-disaggregation',
          'Prefill 与 Decode：何时值得分开部署？',
          [],
          ['PD 分离', 'Prefill 与 Decode 分离'],
          '预填充与解码分离',
        ),
      ),
      group(
        'kv',
        'KV Cache 管理',
        topic(
          'kv-cache',
          'KV Cache：缓存原理与分页管理',
          ['paged-attention'],
          ['PagedAttention', 'KV 缓存'],
          'KV Cache 与分页',
        ),
        topic(
          'radix-attention',
          '前缀复用与分层缓存',
          ['hicache'],
          ['RadixAttention', 'HiCache', '前缀缓存'],
        ),
      ),
      group(
        'distributed',
        '分布式训练与推理',
        topic(
          'parallelism',
          '分布式训练：并行策略与显存开销',
          ['training-memory'],
          [
            'DP',
            'TP',
            'PP',
            'ZeRO',
            '激活重计算',
            '零冗余优化',
            '流水线并行',
            '张量并行',
            '数据并行',
            '分布式并行与训练显存',
          ],
          '训练并行与显存',
        ),
        topic('expert-parallel', '专家并行：专家布局与跨卡通信', [], ['EP', '跨卡分发', 'All-to-All']),
      ),
      group(
        'acceleration',
        '计算与解码加速',
        topic('flash-attention', 'FlashAttention：分块计算与在线 Softmax', [], ['Online Softmax']),
        topic('speculative-decoding', '投机解码：草稿生成与并行验证', [], ['投机采样']),
      ),
      group(
        'precision',
        '量化',
        topic('quantization', '量化基础：位宽、缩放因子与误差'),
        topic('gptq', 'GPTQ：逐列量化与误差补偿', [], ['GPTQ：权重量化']),
        topic('awq', 'AWQ 与 SmoothQuant：通道缩放的两种用法', ['smoothquant']),
        topic('qat', 'QAT：量化感知训练', [], [], 'QAT 量化感知训练'),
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
        topic(
          'sft',
          'SFT：从指令样本到参数更新',
          [],
          ['指令微调', '全参数微调', 'SFT：监督微调与 LoRA'],
          'SFT 与 LoRA',
        ),
        topic(
          'distillation',
          '知识蒸馏：从输出分布到推理轨迹',
          ['on-policy-distillation'],
          ['On-Policy', '在策略蒸馏', '知识蒸馏与推理蒸馏', '知识与推理蒸馏'],
        ),
      ),
      group(
        'preference',
        '偏好与奖励',
        topic(
          'reward-model',
          '奖励建模与 DPO：偏好数据的两种用法',
          ['dpo'],
          ['Reward Modeling', '偏好优化'],
        ),
        topic('rlvr-prm', '结果验证与过程监督：答案对了，推理就对了吗？', [], ['RLVR', 'PRM']),
      ),
      group(
        'feedback',
        '策略优化与多轮决策',
        topic('ppo-gae', 'PPO 与 GAE：从优势估计到策略更新', [], ['RLHF', '优势估计']),
        topic('rloo', 'RLOO 与 GRPO：如何从一组回答中学习？', ['grpo'], ['组内优势', '组内比较']),
        topic('agent-rl', 'Agent 强化学习：多轮交互与信用分配', [], ['Agentic RL：多轮决策']),
      ),
    ],
  },
  {
    id: 'agent',
    title: 'Agent',
    groups: [
      group(
        'tools',
        '运行机制与工具',
        topic(
          'agent-loop',
          'Agent Loop：下一步做什么，何时停下？',
          [],
          ['Agent', '智能体', '停止条件', 'Agent Loop：模型与工具的交互'],
        ),
        topic(
          'function-calling',
          '工具调用：模型和应用如何分工？',
          ['parallel-tool-calls'],
          ['Function Calling', '并行工具调用', 'Tool Calling', '函数调用'],
          '工具调用与并行执行',
        ),
        topic(
          'mcp',
          'MCP：模型怎么知道有哪些工具可以用？',
          [],
          ['模型上下文协议', 'Model Context Protocol', 'MCP：工具发现与调用'],
        ),
        topic(
          'agent-harness',
          'Agent Harness：工具、上下文与执行控制',
          [],
          ['Agent Harness：运行环境与调度'],
        ),
        topic('hooks', 'Hooks：事件触发与自动化', [], ['Hooks：事件与自动化']),
        topic('permissions-and-sandbox', '权限与沙箱：操作审批与环境隔离'),
      ),
      group(
        'context',
        '指令、技能与上下文',
        topic('project-instructions', '项目指令：AGENTS.md 与 CLAUDE.md'),
        topic(
          'agent-skills',
          'Agent Skills：技能发现与按需加载',
          [],
          ['SKILL.md', 'Agent Skills：技能与按需加载'],
        ),
        topic(
          'context-window',
          '上下文压缩：窗口快满时，保留什么？',
          ['context-compression'],
          ['上下文压缩'],
          '上下文窗口与压缩',
        ),
        topic('long-term-memory', '长期记忆：跨会话的存储与检索'),
        topic('prompt-caching', '提示词缓存：相同前缀能省掉哪些计算？', [], ['Prompt Cache']),
      ),
      group(
        'coding',
        'Agent 实现案例',
        topic('codex-cli', 'Codex CLI 是怎么工作的？', [], [], 'Codex CLI'),
        topic('claude-code', 'Claude Code 是怎么工作的？', [], [], 'Claude Code'),
        topic('deepseek-harness', 'DeepSeek Harness 是怎么工作的？', [], ['Cordis'], 'DeepSeek Harness'),
      ),
      group(
        'orchestration',
        '规划与协作',
        topic('task-planning', '任务规划：拆解、执行与调整'),
        topic(
          'subagent',
          '多智能体协作：分工、通信与结果汇总',
          ['multi-agent'],
          [
            'Multi-Agent',
            '子智能体',
            '子智能体协作',
            'Agent Teams',
            'Subagent 与多智能体协作',
            '子智能体与多智能体协作',
          ],
        ),
      ),
      group(
        'evaluation',
        '评测与自我改进',
        topic('agent-evaluation', 'Agent 评测：任务结果与执行轨迹'),
        topic('rsi', 'RSI：递归自我改进', [], [], 'RSI 递归自我改进'),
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
