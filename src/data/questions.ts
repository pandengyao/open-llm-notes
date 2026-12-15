import { partById } from './parts';
import { experiments, type ExperimentId } from './experiments';

export interface AtlasQuestion {
  topic: string;
  question: string;
  answer: string;
  context?: string;
  experiment?: ExperimentId;
  featured?: boolean;
}

interface QuestionGroup {
  id: string;
  title: string;
  items: AtlasQuestion[];
}

export const questionGroups: QuestionGroup[] = [
  {
    id: 'tokens-and-position', title: '分词、位置与输出',
    items: [
      { topic: 'rope', question: '同一对 q、k，放在第 5、2 位和放在第 9、6 位，转完以后点积为什么一样？', answer: '两组位置差都是 3，旋转前的 q、k 也相同。把 q 和 k 同时多转同一个角度不会改变内积，所以 RoPE 里的位置影响取决于两者转过的角度差。', featured: true },
      { topic: 'tokenizer', question: '为什么模型不按字切，也不按词切？', answer: '按字切经常让序列变长，按词切又很难覆盖新词、错字和代码。字节级 BPE 从字节开始合并常见片段，常见组合可以少用几个 token，罕见组合还能拆开表示。' },
      { topic: 'embedding', question: '一个 token ID 怎么变成向量？', answer: '用 ID 去查 Embedding 矩阵的一行。这个矩阵和模型其他参数一起训练，所以训练语料中的用法会影响向量；ID 的大小本身没有语义。' },
      { topic: 'vlm', question: '一张图在对话模板里只占一个标记，为什么进入语言主干后却要占几十个位置？', answer: '图像占位符标记插入点，视觉网格与合并倍率决定特征行数；行数对齐、通道投影和语义对齐分别解决不同的问题。' },
      { topic: 'omni', question: '同一秒的视频和音频会产生不同数量的向量，模型怎样知道它们发生在同一时刻？', answer: '时间坐标描述同步，序列顺序决定因果可见性；语音输出还需要独立的生成和波形合成路径。' },
      { topic: 'mrope', question: '图片和视频的位置怎么放进 RoPE？', answer: 'M-RoPE 为每个位置分配时间、高度、宽度三种索引，把旋转维度分给这些轴。以 Qwen2-VL 为例，文字的三个索引相同；静态图像的时间索引固定，视频的时间索引随时间步递增。图像和视频的空间索引按块所在的行列取值。' },
      { topic: 'lm-head', question: '最后一层的向量怎么给整个词表打分？', answer: '输出投影把当前向量映射到词表大小，得到每个候选 token 的分数。输入 Embedding 和输出投影的矩阵形状可以对应，有些模型会共用同一套权重。' },
      { topic: 'sampling', question: '把温度调高，模型为什么更容易选到低分词？', answer: '采样时先用分数除以温度，再过 softmax。温度升高会压小分数之间的差距，通常会给原本概率较低的 token 留出更多机会；最终候选还受 top-p 等筛选影响。' },
    ],
  },
  {
    id: 'attention', title: '注意力机制',
    items: [
      { topic: 'attention-scaling', question: '注意力分数为什么要除以 √d？', answer: '在 q、k 的分量独立、均值为 0、方差为 1 的假设下，d 项点积的标准差是 √d。除以 √d 抵消维度带来的尺度增长，减少 softmax 在初始化时过早饱和的情况。', experiment: 'attention-scaling', featured: true },
      { topic: 'gqa', question: 'GQA 的 K、V 为什么不能直接取平均？', context: '将 Qwen3-0.6B-Base 各层的 8 组 K、V 两两平均为 4 组，合并后不补训，本站在 WikiText-2 上测得困惑度由 16.6 升至约 30 万。', answer: '平均可以作为合并初始化。各组 K、V 已经学成不同的表示；直接替换成平均值，会改变原有各个 query 头的打分和取回的内容。GQA 论文在合并之后继续训练，以适应新的分组。', featured: true },
      { topic: 'attention', question: 'q、k、v 都从一个词向量来，为什么要分三份？', answer: 'q 和 k 决定这个位置会从哪些词取信息，v 决定被取回的信息是什么。各自投影，让模型能分别学习查找条件和返回内容。', experiment: 'attention-roles' },
      { topic: 'mha', question: '一个宽注意力头，能替代多个小头吗？', answer: '把单个头做宽，输出仍只用一套权重。多头各算自己的权重，可以在同一步按不同方式从前文取信息，再把结果合起来。' },
      { topic: 'dsa', question: '稀疏注意力只看一部分前文，为什么还要留完整缓存？', answer: 'DSA 用轻量索引先挑出候选位置，再对选中的位置算注意力。不同 query 可以挑不同位置，因此在这种实现里，暂时没被选中的条目还得留给以后的 query。' },
    ],
  },
  {
    id: 'kv-cache', title: 'KV cache 与前缀复用',
    items: [
      { topic: 'kv-cache', question: 'KV cache 只缓存 K 和 V，为什么不缓存 Q？', answer: '因果注意力下，新增 token 不会改变旧 token 的 K、V。以后每步用新 token 的 Q 和前文的 K 打分，再读取前文的 V。旧 Q 在算自己的那一行时就已经用完。', experiment: 'kv-reuse', featured: true },
      { topic: 'mla', question: 'DeepSeek-V3 的 KV cache 为什么只要 8.6 GiB？', context: '换成 128 头、每头的 K 和 V 各 128 维的普通多头注意力，要 488 GiB。两者均按 128K、BF16、一条序列估算。MLA 存的是什么？', answer: 'MLA 每层每个 token 只存 512 个压缩向量元素，外加位置分支的 64 个 key 元素。按 61 层、131,072 token、每元素 2 字节估算，就是约 8.6 GiB。', experiment: 'mla-cost', featured: true },
      { topic: 'paged-attention', question: 'KV 缓存在显存里分散存放，解码时怎么找到它？', answer: '请求用连续的逻辑块索引表示自己的序列。内核查块表，把每个逻辑块映射到物理块。需要新空间时才分配实际的显存块。', experiment: 'paged-blocks' },
      { topic: 'radix-attention', question: '请求共享同一段前缀时，服务器省掉哪一步？', answer: '模型权重、适配器、位置和实际前缀输入相同时，服务器可以在缓存兼容的条件下复用这段前缀的 K、V，跳过对应的预填充；未命中的后缀和后续生成照常计算。' },
      { topic: 'hicache', question: '从内存或远端取回 KV，总比重新算快吗？', answer: '可以先用缓存大小除以链路的有效带宽，再加上调度和搬运开销，并与重新预填充的耗时比较。缓存大、链路慢或模型计算便宜时，直接重算有时会更快。' },
    ],
  },
  {
    id: 'ffn-and-moe', title: 'FFN、MoE 与残差',
    items: [
      { topic: 'moe', question: 'MoE 为什么参数很多，每个 token 却只用一部分？', answer: '同一层有多套专家 FFN，路由器为当前 token 选出少数几个。有些模型还让每个 token 经过共享专家。未选中的路由专家不参与该 token 的计算，但其权重仍要由推理系统保存。', featured: true },
      { topic: 'swiglu', question: 'SwiGLU 为什么要把两路结果相乘？', answer: '两路各自接受输入的投影，一路经 Swish 后作为门，与另一路逐元素相乘。这样一项特征可以依赖另一项特征的取值。这种乘法交互来自门控结构。' },
      { topic: 'moe-routing', question: '路由器如果老选同几个专家，会发生什么？', answer: '常被选中的专家接到更多 token，其他专家训练信号较少。多卡部署时，这还可能让部分设备排队。负载均衡可以通过辅助损失或调节选择时的偏置来缓解。', experiment: 'moe-balance' },
      { topic: 'expert-parallel', question: '专家放在不同 GPU 上时，一个 token 要走几趟？', answer: '常见做法先把 token 的隐藏向量分发给被选中的专家，再把专家输出汇集回来源设备做加权合并。这两次通信的成本取决于跨卡数据量、拓扑和负载。' },
      { topic: 'residual', question: '为什么每层要把输入加回去？', answer: '残差连接保留一条输入可直接传向下一层的路径，子层只需学习加在输入上的改动。在残差相加处，梯度也可以沿这条路径直接回传，有助于训练更深的模型。' },
    ],
  },
  {
    id: 'serving', title: '算子、调度与解码',
    items: [
      { topic: 'flash-attention', question: 'FlashAttention 多算了 13%，为什么反而更快？', context: '原论文图 2 用 GPT-2 medium 的配置，在 A100 上测注意力算子的前向加反向，用时从 41.7 ms 降到 7.3 ms。', answer: '分块和在线 softmax 让内核跳过完整注意力矩阵的显存写回。该测试中反向重算增加了浮点运算，但显存读写大幅减少，总耗时也下降。', experiment: 'flash-io', featured: true },
      { topic: 'speculative-decoding', question: '开了投机解码，小模型猜错的词会混进输出吗？', answer: '草稿候选可以被接受，接受概率由两种模型对候选的概率决定。一旦拒绝，就从校正后的分布重采样，后续草稿作废。这套规则保持目标模型逐词采样的输出分布。', featured: true },
      { topic: 'serving-metrics', question: '每秒输出的 token 更多，为什么达标的请求反而可能更少？', answer: '先按请求检查首 token 与生成间隔的约束，再按观测窗口计数；算力与带宽下界只能帮助定位瓶颈。' },
      { topic: 'parallelism', question: '同样是两张卡，何时拼接输出，何时必须先把部分结果相加？', answer: '切输出维得到不同特征，切归约维得到同一特征的部分和；数据并行和流水线并行则分别划分样本与层。' },
      { topic: 'training-memory', question: '模型状态分到四张卡上，为什么每张卡的峰值显存不会直接降到四分之一？', answer: '分片削减长期驻留的模型状态；层参数聚合、未释放的激活与通信缓冲决定瞬时峰值，重计算只针对其中一部分。' },
      { topic: 'continuous-batching', question: '同一批请求里，为什么短请求先返回后可以立刻补入新请求？', answer: '连续批处理在每次迭代结束后更新批次。完成的请求退出，排队的请求在显存、计算预算与调度策略允许时加入，其他请求可以继续解码。' },
      { topic: 'chunked-prefill', question: '为什么要把长提示词切成几块来预填充？', answer: '整段长提示如果占用一步，可能拉长同批解码的等待时间。把预填充切开，调度器就能按每步的 token 预算穿插解码。块大小也会影响首 token 延迟和计算效率。' },
      { topic: 'pd-disaggregation', question: '把预填充和解码分给不同的 GPU，代价是什么？', answer: '两个资源池可以独立配置，但预填充产生的 K、V 要传给解码侧。链路慢、两边卡数比例不合适或请求排队时，额外成本可能抵消分离带来的收益。', experiment: 'phase-split' },
    ],
  },
  {
    id: 'quantization', title: '量化与精度',
    items: [
      { topic: 'quantization', question: '把权重量化到 4 位，权重就只占原来的四分之一吗？', answer: '和 16 位相比，每个编码的位数是四分之一。实际还要存每组的缩放、可能的零点和对齐填充，有些张量也会保留较高精度。运行时显存还包括 KV cache、激活和工作区。', featured: true },
      { topic: 'gptq', question: '同样的量化格点，GPTQ 为什么能比直接取整更准？', answer: '它用校准输入估计权重改动对该层输出的影响。量化一列后，用尚未量化的列补偿误差，再继续往下量化。' },
      { topic: 'awq', question: 'AWQ 为什么先放大某些输入通道再量化？', answer: '激活较大的通道往往对输出更敏感。AWQ 放大对应权重、同时缩小输入激活，让浮点计算等价，再找一个缩放幅度，尽量减少量化带来的输出误差。' },
      { topic: 'smoothquant', question: 'SmoothQuant 怎么让激活更容易量化？', answer: '它把容易出现离群值的激活通道除以一个尺度，再把对应的权重乘以同一个尺度。浮点乘积不变，激活各通道的量级更接近，适合用较粗的格点表示。' },
      { topic: 'qat', question: '量化有取整，QAT 怎么反向传播？', answer: '训练时保留浮点权重，在前向里模拟取整到低精度。反向传播用直通估计近似传递梯度，让浮点权重能逐步适应量化带来的误差。' },
    ],
  },
  {
    id: 'training-signals', title: '后训练与监督信号',
    items: [
      { topic: 'reward-model', question: '比较数据能确定两个回答相差多少，能否确定其中一个回答值几分？', answer: '同一提示下的成对比较约束奖励差，不约束共同偏移；跨提示分数、置信度和真实任务成功率不能混用。' },
      { topic: 'ppo-gae', question: '最后一个动作才得到奖励，前面每一步的更新强度如何确定？', answer: 'GAE 从后向前累积时序差分残差，PPO 用旧策略概率比限制有利方向的收益；真正终止和采样截断需要不同处理。' },
      { topic: 'rloo', question: '用同一提示的其他回答估计基线时，为什么要剔除正在评分的回答？', answer: '独立同分布采样时，留一基线不依赖当前回答。把自身也放入均值只相差一个确定因子，但再除以组标准差就改变了组间权重。' },
      { topic: 'rlvr-prm', question: '最终答案通过验证，能否断定每一步推理都成立？', answer: '可验证性描述信号怎样得到，结果或过程监督描述信号落在哪里；步骤评分如何聚合还会改变长度偏好与候选排序。' },
      { topic: 'agent-rl', question: '工具返回的内容改变了后续决策，为什么不能把这些 token 也当作策略动作训练？', answer: '环境观察进入后续状态但不计入策略对数概率。多轮回报要遵守决策边界，区分成功终止、失败与采样超时。' },
      { topic: 'on-policy-distillation', question: '教师示范里从未出现的错误前缀，学生如何获得纠错信号？', answer: '采样策略决定在哪些前缀上学习，蒸馏目标决定匹配哪些事件。教师推理轨迹的硬标签监督与学生前缀的软分布匹配可以组合。' },
      { topic: 'sft', question: '不对提示词计算损失，为什么模型仍能学习指令？', answer: '损失掩码只排除提示词作为预测目标的那些项。回答仍以提示为条件，预测首个回答 token 的分数甚至来自提示的最后一个位置。' },
      { topic: 'dpo', question: '偏好损失降低，选中回答的生成概率一定上升吗？', answer: '不一定。固定参考策略时，DPO 关心两条回答的概率比。即使两条概率都下降，只要落选回答按比例下降得更多，选中回答的相对优势就会增大。' },
      { topic: 'grpo', question: '同组回答全部正确，GRPO 还能区分优劣吗？', answer: '如果奖励只看对错，组内同分就没有相对奖励信号。若还对格式、过程或其他指标打分，全部正确也可能有不同的奖励。' },
      { topic: 'distillation', question: '学生与教师的首选 token 相同，为什么蒸馏损失仍可能不为零？', answer: '逐 token 分布蒸馏比较整个候选分布。即使首选相同，尾部候选的概率差也会对学生的分数产生梯度。' },
    ],
  },
];

const all = questionGroups.flatMap((group) => group.items);
export const questionCount = all.length;

// Each source article maps to exactly one stable question anchor in the Q&A gallery, and a question's experiment must belong to that same article.
const topics = new Set<string>();
for (const item of all) {
  if (!partById[item.topic] || topics.has(item.topic) || (item.experiment && experiments[item.experiment].topic !== item.topic)) {
    throw new Error(`questions: check article and experiment links for ${item.topic}`);
  }
  topics.add(item.topic);
}
