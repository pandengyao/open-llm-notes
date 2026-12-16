// One set of prompts serves the home-page entries, the in-article experiments and the page-top shortcuts.
export const experiments = {
  'grpo-missing': {
    topic: 'grpo',
    title: '区分零分与缺失奖励',
    action: '固定 A、B、C 为 0、1、3 分，把 D 从 4 分改为 0 分，再改成缺失。',
    observe: '比较两版基线计入的回答数。B 一直是 1 分，为什么优势会从零变成负数？',
  },
  'attention-projection': {
    topic: 'attention',
    title: '用同一层比较两种打分方式',
    action: '固定同一层，在「同一个向量当 q、k」和「q、k 各有投影」之间切换。',
    observe: '比较“小说”分给自己的权重。开头分隔符单独看。模型方案还用了 16 个头、RMSNorm 和 RoPE，两种方案同时改变了几处。',
  },
  'attention-roles': {
    topic: 'attention',
    title: '分别改变键和值',
    action: '先只转“书店”的 k。回到起点，再只改它的 v。',
    observe: '转 k 时读权重和输出。改 v 时再读一次，看看哪一个量保持不变。',
  },
  'attention-scaling': {
    topic: 'attention-scaling',
    title: '把注意力权重拉到饱和，再拉回来',
    action: '保留示例 A，把每头维度从 4 拖到 128。维度不动，切到「除以 √d」。',
    observe: '一起看最高权重和敏感度。敏感度变小时，分数再变化，权重也难跟着动。',
  },
  'gqa-heads': {
    topic: 'gqa',
    title: '少存一半 KV，哪些头要共用？',
    action: '先选 8 组，再切到 4 组。上下文、层数和 query 头数保持不变。',
    observe: '沿虚线看每组接上的 q 头，再比较缓存容量。同一个缓存指标按组数变化。',
  },
  'mla-cost': {
    topic: 'mla',
    title: '把少存和少算分开比较',
    action: '固定前文长度，依次选「只存压缩向量」和「MLA」。再调短前文长度。',
    observe: '两种方式的缓存容量相同。对比右列的一层乘加次数，观察每步展开的代价。',
  },
  'moe-balance': {
    topic: 'moe-routing',
    title: '观察专家负载什么时候失衡',
    action: '从偏置步长 0 切到 0.02。两次用同一组随机样本和训练步数。',
    observe: '看柱子离 25% 的均衡线有多远，再读“最忙的专家是平均的几倍”。偏置改变选择，输出权重仍用原始分数。',
  },
  'kv-reuse': {
    topic: 'kv-cache',
    title: '对照同一步生成有没有缓存',
    action: '点「下一步」接上“买”，停在这一步，在「没有缓存」和「有缓存」之间切换。',
    observe: '看哪些行从重算变成用过不存、哪些 K、V 改从缓存读，再对照这一步和累计的打分次数。',
  },
  'kv-memory': {
    topic: 'kv-cache',
    title: '在同一模型上把上下文翻倍',
    action: '先固定模型，向右移动一档上下文长度，再试一个含线性注意力或滑动窗口的模型。',
    observe: '对照总量条和组成条。区分每多一个 token 都要增加的缓存和大小固定的状态。',
  },
  'paged-blocks': {
    topic: 'paged-attention',
    title: '跟着新词走一遍块表',
    action: '依次点「解码第 1 步」和「解码第 2 步」，对照逻辑块、块表和物理块。',
    observe: '先填满逻辑块 1 的空格。它满了以后，下一步才出现新的逻辑块 2 到物理块 3 的映射。',
  },
  'flash-softmax': {
    topic: 'flash-attention',
    title: '把同一行切成不同数量的块',
    action: '先选 1 块记住最终输出，再选 4 块。输入分数和对应的 v 都保持不变。',
    observe: '看哪一步出现了更大的最大值、旧的累积量怎样换基准，再看最后一个点是否相同。',
  },
  'flash-io': {
    topic: 'flash-attention',
    title: '找出分块开始省显存读写的位置',
    action: '把一块 q 的行数从 16 改到 64，再改到 128。序列长度和头维度固定。',
    observe: '同时看分块读写量与标准实现的对照，以及整份 K、V 要从显存读几遍。',
  },
  'phase-split': {
    topic: 'pd-disaggregation',
    title: '把一张 GPU 从解码侧拨给预填充',
    action: '8 张 GPU 的总数不变，先试 4∶4，再试 5∶3 和 6∶2。',
    observe: '两阶段的处理能力怎样变化？把整体吞吐和合并部署的虚线对照。整体受较慢的一侧限制。',
  },
} as const;

export type ExperimentId = keyof typeof experiments;
export const experimentAnchor = (id: ExperimentId) => `experiment-${id}`;
