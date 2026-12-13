import type { ExperimentId } from './experiments';

interface Step {
  topic: string;
  question: string;
  label?: string;
  anchor?: string;
  experiment?: ExperimentId;
}

interface Reading {
  id: string;
  title: string;
  text: string;
  sources: { label: string; url: string }[];
}

interface Path {
  id: string;
  title: string;
  goal: string;
  prerequisite: string;
  prior?: string[];
  outcome: string;
  steps: (Step | { reading: Reading; question: string })[];
  task: { question: string; answer: string };
  compare?: { a: string; b: string };
}

export const flashKernel = {
  label: '官方前向内核代码',
  url: 'https://github.com/Dao-AILab/flash-attention/blob/main/csrc/flash_attn/src/flash_fwd_kernel.h',
};
export const mooncake = {
  label: 'Mooncake 论文',
  url: 'https://arxiv.org/abs/2407.00079',
};
const transport: Reading = {
  id: 'transport', title: 'Mooncake Transfer Engine',
  text: '传输层要回答的是已有一段 KV，怎样把字节交给另一台机器。Transfer Engine 提供统一的数据搬运接口，支持 RDMA、TCP 等传输方式。吞吐受协议、网卡、拓扑和内存位置影响。若要估算这段路径，先算字节数除以有效带宽，再考虑排队、协议和数据布局转换。',
  sources: [{ label: 'Mooncake Transfer Engine 官方说明', url: 'https://github.com/kvcache-ai/Mooncake#transfer-engine-te' }, mooncake],
};
const storage: Reading = {
  id: 'storage', title: 'Mooncake Store 与跨实例复用',
  text: '存储层要回答的是这份 KV 在哪里、由谁保留、其他实例怎么找到。Mooncake Store 提供分布式存储，HiCache 可以接入它作为共享后端。跨实例复用前还要核对权重、适配器、实际前缀输入、位置处理与 KV 格式。命中后再比较取回成本和重算成本。',
  sources: [{ label: 'Mooncake Store 官方说明', url: 'https://github.com/kvcache-ai/Mooncake#mooncake-store' }, { label: 'SGLang HiCache 官方说明', url: 'https://lmsys.org/blog/2025-09-10-sglang-hicache/' }],
};

export const learningPaths: Path[] = [
  {
    id: 'transformer', title: '从 token 到下一个词',
    goal: '沿一个 token 走完 Transformer，解释向量如何变成下一词的概率。',
    prerequisite: '知道向量、矩阵乘法和概率的基本含义。',
    outcome: '给定一次生成，能指出查表、带位置信息的注意力、逐 token 的 FFN 和最后的采样各在何处。',
    steps: [
      { topic: 'tokenizer', question: '模型的输入为什么是一串 token ID？' },
      { topic: 'embedding', question: 'token ID 怎样取到可计算的向量？' },
      { topic: 'attention', experiment: 'attention-roles', question: '怎样把其他 token 的信息取到当前位置？' },
      { topic: 'rope', question: '怎样让 query 与 key 的内积带上相对位置？' },
      { topic: 'swiglu', label: 'FFN 与 SwiGLU', question: '一次信息交换后，每个 token 自己还要算什么？' },
      { topic: 'moe', question: '如果有很多组 FFN，为什么每次只跑几组？' },
      { topic: 'lm-head', question: '最后一个向量怎样给整个词表打分？' },
      { topic: 'sampling', question: '从一组分数怎样变成实际输出的 token？' },
    ],
    task: { question: '只调高采样温度，同一步已经算出的注意力权重会跟着变吗？', answer: '温度作用在输出层之后的采样分布。同一步的注意力权重和 logits 已经算完；抽到不同 token 后，下一步的输入才会变化。' },
  },
  {
    id: 'attention-cache', title: 'Attention 与 KV cache',
    goal: '读懂模型为什么要共享、压缩或复用 KV，并看出这些机制分别改变哪一项成本。',
    prerequisite: '理解点积打分、softmax 和加权求和的位置。', prior: ['attention'],
    outcome: '能从一个模型的 KV 组数和每头维度估算基本缓存量，并区分存量、地址分配和跨请求命中。',
    steps: [
      { topic: 'attention', experiment: 'attention-roles', question: '哪两个量能被后续 query 复用？' },
      { topic: 'mha', question: '各个头独立时，K 和 V 要留几份？' },
      { topic: 'mqa', question: '所有 query 头能共享一组 K、V 吗？' },
      { topic: 'gqa', experiment: 'gqa-heads', question: '分组怎样在独立与共享之间折中？' },
      { topic: 'mla', experiment: 'mla-cost', question: '除了少存几组，还能把每份表示缩短吗？' },
      { topic: 'kv-cache', experiment: 'kv-memory', question: '把层、头、长度与精度合起来，显存花在哪里？' },
      { topic: 'paged-attention', experiment: 'paged-blocks', question: '不连续的物理显存怎样变成连续的逻辑序列？' },
      { topic: 'radix-attention', question: '同一段前缀如何在不同请求之间命中？' },
      { topic: 'hicache', question: '同一份前缀已经不在本卡，还值得取回吗？' },
    ],
    task: { question: '只把 8 组 KV 改成 4 组，每头维度、层数和长度都固定。能推断批处理吞吐翻倍吗？', answer: '标准逐 token 的 K/V 载荷减半。空出的显存可以提高常驻序列上限；吞吐还受权重、内核、显存带宽和调度约束，需要在具体工作负载上实测。' },
    compare: { a: 'qwen3-0.6b', b: 'deepseek-v3' },
  },
  {
    id: 'attention-kernel', title: '从 Attention 公式到 GPU 算子',
    goal: '追踪一行注意力在 HBM 和片上存储之间怎样搬，理解分块为何能省 I/O。',
    prerequisite: '会读矩阵乘法，知道 softmax 和 GPU 显存的基本概念。', prior: ['attention-scaling'],
    outcome: '能用分块和在线归一化解释 FlashAttention，并区分算法结果、访存量和 GPU 执行效率。',
    steps: [
      { topic: 'attention', question: '为什么一行注意力权重依赖这一行所有允许访问的 key？' },
      { topic: 'attention-scaling', experiment: 'attention-scaling', question: '实际送进 softmax 的分数是什么？' },
      { topic: 'flash-attention', label: '在线 softmax', experiment: 'flash-softmax', question: '当前块最大值升高时，之前的累积量怎样换基准？' },
      { topic: 'flash-attention', label: '显存读写与分块', anchor: 'experiment-flash-io', experiment: 'flash-io', question: '省掉中间矩阵后，K、V 为什么仍会重复读？' },
      { topic: 'flash-attention', label: 'GPU kernel 的执行分工', anchor: '四代版本各自解决的瓶颈', question: '切 Q 与切 K/V 的并行分工，对 warp 通信有什么影响？' },
    ],
    task: { question: '把 Q 块做得更大，就总能让内核更快吗？', answer: '每个 Q 块需要的 K/V 重读次数可能减少，但片上空间、寄存器和线程并行度也会变化。先用 I/O 模型判断方向，再在目标 GPU 上测实际配置。' },
  },
  {
    id: 'serving', title: '一次请求如何被推理系统接住',
    goal: '判断排队、显存、网络和算力哪个环节最先成为瓶颈。',
    prerequisite: '知道预填充读取提示词，解码逐步生成；了解显存与计算的区别。', prior: ['kv-cache'],
    outcome: '给定一个长提示请求，能说明它怎样入批、什么时候占用缓存，拆阶段以后还要付出什么代价。',
    steps: [
      { topic: 'kv-cache', experiment: 'kv-reuse', question: '预填充完成后，解码侧需要接到哪份状态？' },
      { topic: 'continuous-batching', question: '短请求先结束后，空出来的位置怎样立即利用？' },
      { topic: 'chunked-prefill', question: '很长的提示词如何避免堵住同批解码？' },
      { topic: 'pd-disaggregation', experiment: 'phase-split', question: '拆开两阶段后，吞吐上限和网络开销怎么变？' },
      { topic: 'expert-parallel', question: '专家分到其他卡时，token 需要经过哪两次通信？' },
      { topic: 'quantization', question: '精度改变后，哪些是载荷减小，哪些要靠内核实现？' },
      { topic: 'speculative-decoding', question: '怎样少跑几次目标模型，又保持目标采样分布？' },
    ],
    task: { question: '开启 PD 分离后，预填充卡多了一张，解码卡少了一张。只知道预填充侧更快，能判断整体变化吗？', answer: '需要看两个阶段的新容量和 KV 链路。在链路足够快的简化模型中，整体由两侧容量的较小值决定；真实部署还需用时延目标和链路性能约束。' },
    compare: { a: 'qwen3.8-27b', b: 'gpt-oss-120b' },
  },
  {
    id: 'distributed-cache', title: '分布式 KV cache',
    goal: '分清缓存复用、分层保存和跨机搬运的职责，判断一次远端命中是否划算。',
    prerequisite: '知道一次解码怎样读取前文的 K、V。', prior: ['kv-cache'],
    outcome: '能画出跨实例前缀命中的查找与搬运过程，并列出复用所需的兼容条件。',
    steps: [
      { topic: 'kv-cache', experiment: 'kv-memory', question: '一条请求有哪些可以留给以后用的数据？' },
      { topic: 'radix-attention', label: '前缀缓存的复用条件', anchor: '前缀复用的条件', question: '什么情况下两条请求的前缀能用同一份缓存？' },
      { topic: 'radix-attention', label: 'RadixAttention 的索引与实验', anchor: '要解决的问题', question: '匹配最长前缀后，怎样管理共享块和淘汰？' },
      { topic: 'hicache', label: 'HiCache 的分层策略与实验', anchor: '要解决的问题', question: '缓存从本卡落到主机或远端，怎么判断值不值得搬？' },
      { reading: transport, question: '已经找到数据后，哪一层负责搬运字节？' },
      { reading: storage, question: '哪一层负责对象的位置、保留和跨实例访问？' },
    ],
    task: { question: '两条请求的 token 前缀完全相同，但用了不同的 LoRA 适配器，能从共享存储拿同一份 KV 吗？', answer: '要先确认产生 KV 的权重、适配器与位置条件一致，并检查格式兼容。不同适配器可能改变前缀的中间状态，需要按隔离的缓存标识处理。' },
  },
];

export const systemConnections = {
  gqa: {
    title: '从 KV 组数到可容纳的序列', path: 'attention-cache',
    steps: [
      { topic: 'kv-cache', experiment: 'kv-memory', note: '减少 KV 组数会降低每条序列的 K/V 载荷，具体容量还要看长度和层型。' },
      { topic: 'paged-attention', experiment: 'paged-blocks', note: '物理块按需分配，页内空槽与缓存复用也会改变实际可用容量。' },
      { topic: 'continuous-batching', note: '显存受限时可以多容纳序列，实际吞吐取决于调度、算子和工作负载。' },
    ],
  },
  moe: {
    title: '从专家路由到 GPU 通信', path: 'serving',
    steps: [
      { topic: 'moe-routing', experiment: 'moe-balance', note: '路由选择决定 token 去哪些专家，负载偏斜可能让部分设备排队。' },
      { topic: 'expert-parallel', note: '跨设备 dispatch / combine 通常借助 All-to-All 模式。机内互联、跨机 NIC 及负载会影响开销。' },
    ],
  },
  'flash-attention': {
    title: '从显存访问到 GPU kernel', path: 'attention-kernel',
    steps: [
      { topic: 'flash-attention', experiment: 'flash-io', note: '分块在片上累积结果，避免把完整分数矩阵写入 HBM。' },
      { topic: 'flash-attention', anchor: '四代版本各自解决的瓶颈', label: '内核的并行与片上存储', note: '共享内存、寄存器、warp 分工和同步开销会决定哪种分块更快。' },
    ],
  },
  'pd-disaggregation': {
    title: '从阶段拆分到跨机传输', path: 'distributed-cache',
    steps: [
      { topic: 'kv-cache', experiment: 'kv-reuse', note: '预填充产生的 K、V 要交给解码侧。拆分资源池要为这段数据流留预算。' },
      { topic: 'pd-disaggregation', experiment: 'phase-split', note: '先比较两个资源池的请求处理能力，再核算 NIC 有效带宽和链路上的排队。' },
      { topic: 'hicache', note: '共享的分层缓存还可以避免重复预填充，取回和在两阶段之间传输是不同的操作。' },
    ],
  },
} satisfies Record<string, { title: string; path: string; steps: ({ note: string } & Omit<Step, 'question'>)[] }>;

export type ConnectionId = keyof typeof systemConnections;
export const connectionIds = Object.keys(systemConnections) as ConnectionId[];
