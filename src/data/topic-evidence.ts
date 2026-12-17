export interface SourceNote {
  shortTitle?: string;
  type: '原始论文' | '官方配置' | '官方实现' | '本站复算' | '教学示意';
  claim: string;
  arxiv?: string;
  link?: { title: string; url: string };
  file?: { source: string; path: string; lines?: [number, number] };
}

const paper = (title: string, id: string, claim: string): SourceNote => ({
  type: '原始论文', claim, arxiv: id, link: { title, url: `https://arxiv.org/abs/${id}` },
});

// Resolve revisions through the same manifest as FileEvidence, never a floating branch.
const implementation = (source: string, path: string, lines: [number, number], claim: string): SourceNote =>
  ({ type: '官方实现', claim, file: { source, path, lines } });
const config = (source: string, claim: string): SourceNote =>
  ({ type: '官方配置', claim, file: { source, path: 'config.json' } });
const visionCode = (model: string, lines: [number, number], claim: string) =>
  implementation('vl-code', `src/transformers/models/${model}/modeling_${model}.py`, lines, claim);
const qsa = 'src/transformers/models/qwen4_moe/modeling_qwen4_moe.py';

export const topicEvidence: Record<string, SourceNote[]> = {
  tokenizer: [
    { shortTitle: 'BPE 论文', ...paper('Sennrich 等，2015 · Subword Units', '1508.07909', '把相邻符号合并用于子词建模。字节映射、预切分规则和对话模板要另查具体分词器。') },
    { type: '官方配置', shortTitle: 'Qwen3 词表', file: { source: 'text', path: 'tokenizer.json' }, claim: 'Qwen3-0.6B 的词表和合并顺序。词表中的 token ID 不是通用的合并优先级。' },
    { type: '官方实现', shortTitle: '分词器源码', claim: '构建 BPE 时，合并规则的优先级取自 merges，合并结果的 ID 取自 vocab。',
      link: { title: 'Hugging Face Tokenizers · serialization.rs', url: 'https://github.com/huggingface/tokenizers/blob/c5665e3c13f381d2cf619152d984951c3b2fa86e/tokenizers/tk-encode/src/models/bpe/serialization.rs#L138-L185' } },
  ],
  embedding: [
    config('text', '词表行数和每行宽度由这个检查点给出；配置并不能证明任意两个词的向量相似。'),
    paper('Vaswani 等，2017 · Transformer §3.4', '1706.03762', '原始 Transformer 的嵌入与权重共享。查表等于选取矩阵行，不要求真的构造独热向量。'),
  ],
  rope: [paper('Su 等，2021 · RoFormer', '2104.09864', '同频率平面内同时旋转查询和键，内积依赖相对位移；这不保证注意力随距离单调衰减。')],
  yarn: [paper('Peng 等，2023 · YaRN', '2309.00071', '按频段调整旋转速率并改变注意力尺度，外推效果仍取决于模型与训练条件。')],
  mrope: [paper('Wang 等，2024 · Qwen2-VL §2.1', '2409.12191', '时间、行、列三轴位置。不同版本的频率分配及视频时间索引需要分别核对。')],
  nope: [paper('Haviv 等，2022 · NoPE', '2203.16634', '在所测因果语言模型中可解码位置信息；没有显式位置编码不等于没有顺序线索。')],
  'attention-sink': [paper('Xiao 等，2023 · StreamingLLM', '2309.17453', '对论文测试的模型保留起始位置和最近窗口可改善流式推理；不等于恢复被移除的上下文。')],
  mha: [
    paper('Vaswani 等，2017 · Transformer §3.2.2', '1706.03762', '分头投影、分别聚合、拼接后输出投影。原论文的头维设置不是所有模型的约束。'),
    config('text', '该版本显式指定 head_dim。由隐藏宽度除以头数反推会与投影矩阵形状冲突。'),
  ],
  mqa: [paper('Shazeer，2019 · Multi-Query Attention', '1911.02150', '让多个查询头共享一组键和值，目标是减少增量解码的数据搬运，不是合并查询。')],
  swa: [paper('Jiang 等，2023 · Mistral 7B', '2310.06825', '固定窗口限制单层可见距离。多层间接传递不同于一层直接读取全部历史。')],
  dsa: [paper('DeepSeek-AI，2025 · DeepSeek-V3.2', '2512.02556', '先由索引器选择位置，再对候选做注意力。减少参与打分的位置不等于删掉未选中的缓存。')],
  csa: [paper('DeepSeek-AI，2026 · DeepSeek-V4', '2606.19348', 'CSA 在压缩后的历史记录上筛选候选，局部窗口另计。不要把压缩倍数和选择预算相乘当作加速比。')],
  hca: [paper('DeepSeek-AI，2026 · DeepSeek-V4', '2606.19348', 'HCA 对高倍压缩后的条目做注意力，压缩条目不等同于可逆保存原始 token。')],
  mamba: [paper('Dao、Gu，2024 · Transformers are SSMs', '2405.21060', '结构化状态空间对偶给出递推与分块矩阵两种计算路径；别把标量教学状态当作整层形状。')],
  'gated-deltanet': [paper('Yang 等，2024 · Gated Delta Networks', '2412.06464', '状态衰减和按预测误差写入是两个不同的操作。固定状态大小不保证无损记忆。')],
  kda: [paper('Kimi Team，2025 · Kimi Linear §3', '2510.26692', 'KDA 把衰减细化到通道；本文按列对应 key 维度书写状态矩阵。')],
  swiglu: [paper('Shazeer，2020 · GLU Variants', '2002.05202', '两条输入投影逐元素相乘，再投影回主干。比较参数量时要固定主干宽度并说明中间宽度。')],
  'moe-routing': [paper('Wang 等，2024 · Auxiliary-Loss-Free Load Balancing', '2408.15664', '用偏置改变选择集合，混合权重仍来自原始打分。页面中的负载曲线是模拟，不是模型训练日志。')],
  'ngram-embedding': [paper('Cheng 等，2026 · Engram', '2601.07372', '以连续 token 组合查表构造条件记忆。哈希、冲突处理和融合方式只适用于相应实现。')],
  residual: [paper('He 等，2015 · Deep Residual Learning', '1512.03385', '残差映射与恒等捷径的历史出处。原论文测的是视觉网络，不是本站语言模型的消融。')],
  rmsnorm: [paper('Zhang、Sennrich，2019 · RMSNorm', '1910.07467', '按均方根缩放而不减均值。稳定项、计算精度和可学习比例仍影响具体结果。')],
  'hyper-connections': [
    paper('Zhu 等，2024 · Hyper-Connections', '2409.19606', '多条残差流的读、混合与写回，流数不是子层宽度的倍数。'),
    paper('Xie 等，2025 · mHC', '2512.24880', '对残差混合矩阵施加约束；有限次迭代只给出近似结果。'),
  ],
  'qk-norm': [paper('Henry 等，2020 · Query-Key Normalization', '2010.04245', '原方案使用单位长度向量与可学习尺度，应与逐头 RMSNorm 的实现区分。')],
  'lm-head': [paper('Press、Wolf，2016 · Output Embedding', '1608.05859', '共享输入嵌入与输出权重可减少参数。词表和宽度相同只说明形状允许，不证明实际共享。')],
  sampling: [
    paper('Holtzman 等，2019 · Nucleus Sampling', '1904.09751', '用累计概率确定候选集；保留多少项取决于当前分布。'),
    { type: '官方配置', file: { source: 'text', path: 'generation_config.json' }, claim: '检查点提供生成默认值与停止标记，服务端或单次请求仍可覆盖。' },
  ],
  mtp: [paper('Gloeckle 等，2024 · Multi-token Prediction', '2404.19737', '对多个未来位置提供训练信号。训练目标本身不保证推理时能直接接受多个草稿。')],
  vit: [paper('Dosovitskiy 等，2020 · ViT §3.1', '2010.11929', '固定尺寸的块共享投影。分类 token、缩放、裁剪与空间合并需按具体模型另计。')],
  quantization: [paper('Jacob 等，2017 · Integer-Arithmetic-Only Inference', '1712.05877', '仿射量化的尺度、零点与整数范围；实际存储开销还包含分组参数与填充。')],
  gptq: [paper('Frantar 等，2022 · GPTQ', '2210.17323', '用校准激活近似重建误差，逐步补偿未量化权重。整数打包轴不是算法定义。')],
  awq: [paper('Lin 等，2023 · AWQ', '2306.00978', '根据校准激活保护敏感通道；浮点等价缩放改变的是量化后的误差。')],
  smoothquant: [paper('Xiao 等，2022 · SmoothQuant', '2211.10438', '沿输入通道把量化难度从激活迁移到权重；缩放过强也会扩大权重的动态范围。')],
  qat: [
    paper('Jacob 等，2017 · 量化感知训练', '1712.05877', '在训练前向模拟量化，部署时的整数算子与训练时的模拟算子应分别验证。'),
    paper('Bengio 等，2013 · Straight-Through Estimator', '1308.3432', '直通估计是反向传播的替代规则，不是取整函数的真实导数。'),
  ],
  vlm: [
    paper('Wang 等，2024 · Qwen2-VL', '2409.12191', '动态分辨率与空间合并。视觉内部宽度在该配置中叫 embed_dim。'),
    paper('Bai 等，2025 · Qwen2.5-VL', '2502.13923', '动态分辨率、视觉编码与位置坐标；具体投影形状见文中的 7B 指令版文件头。'),
    paper('Bai 等，2025 · Qwen3-VL §2.2、表 12', '2511.21631', '多层视觉特征注入；表 12 的消融来自内部预训练模型，不是 8B 指令版评测。'),
    visionCode('qwen2_vl', [652, 665], 'embed_dim 是编码宽度，合并器输出取自视觉配置里的 hidden_size。'),
    visionCode('qwen2_5_vl', [417, 463], '窗口重排后，按层索引切换图像和窗口边界，合并后恢复原顺序。'),
    visionCode('qwen3_vl', [737, 753], '提取中间层特征，分别调用专用合并器。'),
    visionCode('qwen3_vl', [862, 883], '语言模型在对应视觉位置相加，不是把三批 token 接到序列末尾。'),
    implementation('qwen4', 'processing_qwen4.py', [164, 169], '从图像网格和空间合并倍率计算图像标记重复次数。'),
    implementation('hybrid-code', qsa, [1999, 2021], '该视觉前向在最后一个块之后调用合并器；不能据此推断所有后续检查点。'),
    paper('Liu 等，2023 · LLaVA', '2304.08485', '连接器预训练与视觉指令微调。'),
    paper('Alayrac 等，2022 · Flamingo', '2204.14198', '交叉注意力路径与序列内插入图像行的区别。'),
  ],
  omni: [paper('Xu 等，2025 · Qwen2.5-Omni', '2503.20215', '时间对齐与 Thinker、Talker 分工。分块示例用给定的有效长度，不是对视频的实测转录。')],
  'serving-metrics': [
    paper('Zhong 等，2024 · DistServe', '2401.09670', '在首个输出和后续生成时延约束下统计服务容量。'),
    paper('Agrawal 等，2024 · Sarathi-Serve', '2403.02310', '混合批的生成间隔；单次最慢间隔与整条请求的平均间隔不可互换。'),
    paper('Pope 等，2022 · Efficiently Scaling Transformer Inference', '2211.05102', '带宽与算力的约束，本文的假设带宽不是设备跑分。'),
  ],
  parallelism: [
    paper('Shoeybi 等，2019 · Megatron-LM', '1909.08053', '注意力和前馈网络的层内矩阵切分。'),
    paper('Narayanan 等，2021 · Megatron-LM', '2104.04473', '不同并行维度的组合；图中只计算等时前向流水线。'),
  ],
  'training-memory': [
    paper('Rajbhandari 等，2019 · ZeRO', '1910.02054', '逐级切分优化器、梯度和参数，分片后的常驻字节不代表峰值。'),
    paper('Chen 等，2016 · Training Deep Nets with Sublinear Memory Cost', '1604.06174', '保存部分中间结果，在反向时重算其余激活。'),
  ],
  sft: [
    implementation('trl-1', 'trl/trainer/sft_config.py', [267, 288], 'TRL v1.20.0 的补全掩码和助手掩码适用于不同数据格式。不能从 SFT 这个名称判断哪些位置参与损失。'),
    paper('Hu 等，2021 · LoRA', '2106.09685', '用两个低秩因子的乘积表示权重增量。'),
    paper('Dettmers 等，2023 · QLoRA', '2305.14314', '在冻结的量化主干上训练适配器，区别于直接更新整数码。'),
  ],
  'reward-model': [paper('Ouyang 等，2022 · InstructGPT', '2203.02155', '由同一提示下的成对偏好拟合奖励。四票的例子仅用于推导。')],
  'ppo-gae': [
    paper('Schulman 等，2015 · GAE', '1506.02438', '时序差分残差的加权和与自举边界。'),
    paper('Schulman 等，2017 · PPO', '1707.06347', '代理目标如何按优势符号裁剪；不保证每个概率比都在区间内。'),
  ],
  rloo: [paper('Ahmadian 等，2024 · RLOO', '2402.14740', '将整条回答视为动作，同一提示下其余回答的回报作为基线。')],
  'rlvr-prm': [
    paper('Lambert 等，2024 · Tülu 3', '2411.15124', '利用可验证结果训练策略。'),
    paper('Lightman 等，2023 · Let’s Verify Step by Step', '2305.20050', '在 MATH 上比较过程与结果监督；步骤分数的乘积未必是校准过的成功概率。'),
  ],
  'agent-rl': [paper('Luo 等，2025 · Agent Lightning', '2508.03680', '从多轮执行中提取训练转移。文中的 token 掩码是对决策边界的教学实现。')],
  'on-policy-distillation': [
    paper('Agarwal 等，2023 · On-Policy Distillation', '2306.13649', '学生采样改变前缀分布，条件分布之间的散度另行选择。'),
    paper('DeepSeek-AI，2025 · DeepSeek-R1', '2501.12948', '筛选推理轨迹做监督微调的对照。'),
  ],
  dpo: [paper('Rafailov 等，2023 · DPO §3–4', '2305.18290', '带 KL 约束的奖励目标与成对偏好损失之间的关系。')],
  grpo: [
    paper('Shao 等，2024 · DeepSeekMath §4.1', '2402.03300', '组内奖励、代理目标与 KL 估计。本文算例取结果监督和总体标准差。'),
    implementation('trl', 'trl/trainer/grpo_trainer.py', [1438, 1462], 'TRL v0.23.1 先用 nansum 汇总奖励，再算组均值。只复算 group 分支的算术，不运行训练器。'),
    implementation('trl-1', 'trl/trainer/grpo_trainer.py', [2971, 3027], 'TRL v1.20.0 的 sum_then_normalize 分支先排除全部奖励都缺失的回答，最后把无效优势置零。'),
    implementation('trl-1', 'trl/trainer/utils.py', [1100, 1107], 'nanstd 只计入有效值，并使用贝塞尔校正。'),
    { type: '官方实现', claim: 'PyTorch 2.11 的 std 默认 correction 为 1。', link: { title: 'PyTorch 2.11 · torch.std', url: 'https://docs.pytorch.org/docs/2.11/generated/torch.std.html' } },
  ],
  distillation: [paper('Hinton 等，2015 · Distilling the Knowledge in a Neural Network §2', '1503.02531', '温度补偿的高温推导；逐 token 应用要求教师与学生的候选事件对齐。')],
  attention: [
    paper('Vaswani 等，2017 · Attention Is All You Need §3.2', '1706.03762', '缩放点积公式、多头投影以及通常使用的因果掩码。'),
    { type: '本站复算', claim: '投影对照取自 Qwen3-0.6B-Base 的同一输入和选定层。完整注意力还包含分头、归一化和位置旋转。', link: { title: '导出脚本', url: 'https://github.com/pandengyao/open-llm-notes/blob/bc4b6854cb99e3d562e759145ecd8cabfe772245/scripts/attention/attn_export.py' } },
    { type: '教学示意', claim: '键值实验用四个词、二维 q 和 k、标量 v 分离变量。' },
  ],
  'attention-scaling': [
    paper('Vaswani 等，2017 · Attention Is All You Need §3.2.1', '1706.03762', '点积典型尺度随维度增大的推导依赖零均值、单位方差和独立假设。'),
    paper('Yang 等，2022 · μP 定义 4.1', '2203.03466', '以头维度而非其平方根为分母，是该参数化的一部分。'),
    { type: '教学示意', claim: '示例 A/B/C 固定分数形状。随机组按给定分布生成向量。敏感度是 softmax 雅可比的对角量，界线 10% 仅用于本实验。' },
  ],
  gqa: [
    paper('Ainslie 等，2023 · GQA §2–3', '2305.13245', '分组和从 MHA 转成 GQA 的补训练方案。推理时间及质量结果来自论文的 T5 系列设置。'),
    { type: '本站复算', claim: '容量演示采用 Qwen3-0.6B-Base 的 28 层、每头 128 维、32,768 token、一条序列和 BF16，组数由控件改变。', link: { title: '参考模型的配置', url: 'https://huggingface.co/Qwen/Qwen3-0.6B-Base/blob/da87bfb608c14b7cf20ba1ce41287e8de496c0cd/config.json' } },
  ],
  mla: [
    paper('DeepSeek-AI，2024 · DeepSeek-V2 §2.1', '2405.04434', 'MLA 的低秩表示、投影吸收和解耦 RoPE。表 1 的 MHA 对照每头 K、V 各 128 维。'),
    { type: '本站复算', claim: 'DeepSeek-V3 的 512 维压缩向量和 64 维位置 key 来自配置。128K、BF16、一条序列下只估算主要缓存载荷。', link: { title: 'DeepSeek-V3 配置', url: 'https://huggingface.co/deepseek-ai/DeepSeek-V3/blob/e815299b0bcbac849fa540c768ef21845365c9eb/config.json' } },
  ],
  'kv-cache': [
    config('qwen4', 'text_config.layer_types 描述主干层型；索引预算并非缓存容量上限。'),
    implementation('hybrid-code', qsa, [1181, 1244], '完整组参与筛选，不足一组的有效尾部可在预算外加入。'),
    implementation('hybrid-code', qsa, [1445, 1468], '先写入主 K、V，再用索引器构造可见位置，不能据此宣称内核一定减少了显存访问。'),
    paper('Kwon 等，2023 · PagedAttention §2.2–2.3', '2309.06180', '逐步生成为什么重用前文的 K、V，以及多请求下的显存约束。'),
    { type: '教学示意', claim: '矩阵步骤图用于数重复计算。容量计算器按分项配置估算，默认一条序列、K/V 为 BF16，固定状态另计。' },
  ],
  'paged-attention': [
    paper('Kwon 等，2023 · PagedAttention §4.3、图 6', '2309.06180', '块表实验沿用该图的分配示例。图中的块大小与真实内核设置可以不同。'),
  ],
  'radix-attention': [
    paper('Zheng 等，2023 · SGLang §3、§6.3', '2312.07104', '基数树、共享 KV、引用计数和调度。命中率和吞吐收益来自论文给定的工作负载。'),
  ],
  hicache: [
    { type: '官方实现', claim: 'HiCache 的层次、共享后端以及两个公开性能案例，可在官方发布说明追溯。案例的硬件、模型和工作负载不同。', link: { title: 'SGLang HiCache 发布说明', url: 'https://lmsys.org/blog/2025-09-10-sglang-hicache/' } },
    { type: '教学示意', claim: '取回与重算的交叉点由带宽和有效算力推算，默认算力利用率是假设。' },
  ],
  'flash-attention': [
    paper('Dao 等，2022 · FlashAttention 图 2、定理 2', '2205.14135', '41.7 ms 到 7.3 ms 来自 A100 上 GPT-2 medium 的前向加反向，1024 token、16 个头、每头 64 维、batch 64。I/O 定理按元素计。'),
    paper('Dao，2023 · FlashAttention-2 §3', '2307.08691', '并行拆分和工作分工。当前图的字节数按固定 BF16、单头、单次前向的主导项估算。'),
    implementation('flash', 'csrc/flash_attn/src/flash_fwd_kernel.h', [348, 367], '前向内核在块循环里重标定累积输出。这里定位的是一个实现分支，不是所有硬件上的实际调度。'),
  ],
  moe: [
    paper('DeepSeek-AI，2024 · DeepSeek-V3 技术报告', '2412.19437', '671B 总参数和 37B 激活参数按该报告的统计口径。专家调用数和专家参数规模还不能决定全部计算成本。'),
  ],
  'expert-parallel': [
    paper('DeepSeek-AI，2024 · DeepSeek-V3 技术报告 §3.4', '2412.19437', '预填充与解码的专家并行部署口径及通信路径；两阶段的专家映射和规模不同。'),
  ],
  'continuous-batching': [
    { type: '原始论文', claim: '迭代级调度的基本思路。', link: { title: 'Yu 等，2022 · Orca §4', url: 'https://www.usenix.org/conference/osdi22/presentation/yu' } },
    paper('Agrawal 等，2024 · Sarathi-Serve 图 3', '2403.02310', '吞吐曲线采用单张 A100 上的 Mistral-7B；扩大批大小的收益随工作负载变化。'),
  ],
  'chunked-prefill': [
    paper('Agrawal 等，2024 · Sarathi-Serve §4', '2403.02310', '分块预填充和混合批调度。解码延迟的对比有具体模型和负载设置。'),
  ],
  'pd-disaggregation': [
    paper('Zhong 等，2024 · DistServe 图 1、§3.3', '2401.09670', '图 1 的服务容量针对 OPT-13B、A100、输入 512 / 输出 64 token 与给定时延目标。'),
    { type: '教学示意', claim: '8 张 GPU 的实验以单卡读数线性扩展，假设链路能跟上；Gbps 是当前请求速率所需的 KV 传输带宽，按每请求 KV 字节数乘每秒请求数，再乘 8。' },
    paper('Qin 等，2024 · Mooncake §4–5', '2407.00079', '用分离的资源池与 KV 管理进行调度，并比较带宽、资源与负载之间的约束。'),
  ],
  'speculative-decoding': [
    paper('Leviathan 等，2022 · Fast Inference from Transformers via Speculative Decoding §2', '2211.17192', '接受／拒绝以及校正分布的条件。分布保持是采样规则的性质，速度收益取决于接受率与目标、草稿的成本。'),
  ],
};
