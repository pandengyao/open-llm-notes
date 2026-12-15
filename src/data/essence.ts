// Each component's “essence”: one sentence that states plainly what it does, shown at the very top of the component page and at the start of the home-page architecture diagram's hover text.
// This is the soul of the product (see AGENTS.md, product principle 4). Rules:
// - text: what follows directly from math or code, written as a plain statement. Accuracy comes first: exposing the mechanism is not the same as making an analogy; use a metaphor only when it matches the mechanism point for point.
// - views: one interpretation from research, not the single settled conclusion; label it “一种解释” (one interpretation) and give the citation in source.
// - Division of labor with gists.ts: a gist answers the specific question on the card; the essence says what the component itself is.
// 2026-11-26: drafted, then checked entry by entry by an expert (AWQ against §3 of the paper).
// 2026-11-27: merged updates from each component page's writing report and content review.
// 2026-12-09: added “q 为什么不存” (why q is not cached) for kv-cache and shared blocks for paged-attention; pending review.
// 2026-12-12: added the family sentence for the merged article sparse-compressed (DSA, CSA, HCA; see articles.ts), linear-attention (Mamba-2, Gated DeltaNet, KDA) and kv-sharing (MQA, GQA, MLA); all pending review.
//   Merged articles show their own sentence at the top and each component's sentence, unchanged, at the start of its section.
// 2026-12-13: wording only, no change in meaning: linear-attention 逐步加料 → 的逐步扩展, mtp 扔掉 → 去掉, quantization 该盯 → 应该关注, moe-routing 路由塌缩 → 路由坍缩 (one word for “collapse” site-wide); pending review.
// 2026-12-13: added the family sentence for the merged article position-encoding (RoPE, YaRN, M-RoPE, NoPE); pending review.

export interface Essence {
  text: string;
  source?: string;
}

// 2026-12-15: the post-training entries and the revised article leads are pending human review.
export const essence: Record<string, Essence> = {
  // 2026-12-15: modality, systems and post-training additions pending human review.
  'request-scheduling': { text: '连续批处理决定每轮有哪些请求，分块预填充决定这一轮分给长提示多少 token，两者共同决定等待时间。' },
  'vlm': { text: '在拼接式视觉语言模型中，处理器把图像占位符展开成一段位置，视觉编码器与连接器为这些位置提供连续向量。' },
  'omni': { text: 'Qwen2.5-Omni 把音视频特征按时间段交错送入 Thinker，再由 Talker 根据理解结果生成语音码。' },
  'serving-metrics': { text: '推理服务要同时衡量开始输出的等待时间、后续生成节奏和单位时间内满足约束的请求数。' },
  'parallelism': { text: '并行策略决定哪一维由设备分担，也决定哪一步必须交换激活、部分和或梯度。' },
  'training-memory': { text: 'ZeRO 沿数据并行组拆分冗余状态，激活重计算则用额外前向换取更少的中间结果保存。' },
  'reward-model': { text: '奖励模型把同一提示下的回答偏好转为标量分数差的监督信号。' },
  'ppo-gae': { text: 'GAE 用价值预测和未来奖励估计逐步优势，PPO 再用裁剪代理目标更新策略。' },
  'rloo': { text: 'RLOO 用同一提示的其余回答估计当前回答的奖励基线，把整条生成序列视为一次动作。' },
  'rlvr-prm': { text: '结果验证器判断终点是否达标，过程奖励模型为中间步骤提供局部证据，两者都不能自动确定每一步的因果贡献。' },
  'agent-rl': { text: '智能体强化学习把模型动作与环境反馈交替组成轨迹，只对策略实际采样的动作分配更新信号。' },
  'on-policy-distillation': { text: '在策略蒸馏让学生访问自己的前缀，再由教师提供局部目标；推理轨迹蒸馏则把解题过程本身纳入监督。' },
  sft: { text: '监督微调用示范回答训练条件生成；仅监督回答时，提示仍参与前向计算，但提示 token 不作为损失目标。' },
  dpo: { text: 'DPO 把同一提示下的偏好判断转成二分类，让选中回答相对参考策略的对数概率增量高于落选回答。' },
  grpo: { text: '结果监督下的 GRPO 用同一提示下多份回答的相对奖励估计优势，不另训练价值模型。' },
  distillation: { text: '逐 token 分布蒸馏让学生在给定前缀下逼近教师的整个预测分布，非首选项也提供梯度。' },
  tokenizer: { text: '字节级 BPE 从字节符号开始，按训练得到的优先级合并相邻符号，再将结果映射到词表中的 token ID。' },
  embedding: { text: 'Embedding 为每个 token 保留一个可学习的向量，按 token ID 取出对应行，等价于用 one-hot 向量左乘嵌入矩阵。' },
  vit: { text: 'ViT 用共享投影把图像块变成有空间位置的向量序列，再由 Transformer 建立块间联系。' },
  rope: { text: 'RoPE 对查询和键的成对分量施加位置相关的旋转，使固定内容之间的点积只通过相对位置感知位移。' },
  yarn: { text: 'YaRN 按训练长度内的旋转圈数对不同频段调整位置尺度，并校正注意力分数的幅度。' },
  nope: { text: 'NoPE 不显式注入位置编码，因果掩码仍限制可见范围，网络可以利用这种不对称性推断顺序。', source: 'Kazemnejad 等，2023（arXiv 2305.19466，§5.1 定理 1、附录 C.1）；Haviv 等，2022（arXiv 2203.16634，§5、§6、表 4）' },
  mrope: { text: 'M-RoPE 把旋转维度分给时间、行和列三个轴，让图像与视频的位移按各自坐标进入注意力分数。' },
  attention: { text: '因果自注意力让每个位置按内容读取可见前缀：查询与键决定权重，返回的是值向量的加权平均。' },
  'attention-scaling': { text: '若初始化时查询与键的各分量独立、零均值且单位方差，按头维度的平方根缩放点积可使分数方差不随维度增长。' },
  'attention-sink': { text: 'Softmax 要分配全部概率质量；虚拟 sink 允许一部分概率不取回内容，而输出门控在聚合后调节写回量。', source: 'Xiao 等，2023，StreamingLLM（arXiv 2309.17453）§3.1；Qiu 等，2025，Gated Attention（arXiv 2505.06708）§4.3' },
  mha: { text: '多头注意力让同一位置并行使用多组独立归一化的权重，再把各头读出的向量拼接并投影回残差流。' },
  mqa: { text: 'MQA 为所有查询头只存一组键和值，在保留各头独立查询的同时减少每步要读取的 KV 数据。' },
  gqa: { text: 'GQA 把查询头分组，组内共用一套键和值，在缓存容量与各头独立表示之间取舍。' },
  mla: { text: 'MLA 用共享的低维表示保存各头的内容信息，解码时把键、值的展开投影移到查询与输出两侧，位置分量另存。' },
  swa: { text: '滑动窗口注意力限制每层直接读取的历史长度，更远的信息只能经多层中间位置传递。' },
  dsa: { text: 'DSA 用轻量索引器筛选历史位置，仅对入选 token 做完整的注意力计算，但未入选的键值仍要留给后续查询。' },
  csa: { text: 'CSA 先把历史分块压缩，再从压缩条目中筛选候选，同时用局部窗口保留近期细节。' },
  hca: { text: 'HCA 用更大的块压缩历史，让所有已完成的压缩条目参与注意力，同时保留近期窗口。' },
  'kv-sharing': { text: '减少 KV cache 有两条路径：MQA 和 GQA 减少独立键值头的数量，MLA 则压缩各头共同依赖的表示。' },
  'sparse-compressed': { text: '稀疏注意力减少每次查询参与计算的条目，压缩注意力减少需要保存的历史条目，两者可以组合使用。' },
  'position-encoding': { text: '位置编码让相同内容在不同距离或方向上得到不同的注意力分数；RoPE 用旋转后的相位差实现这一点。' },
  'linear-attention': { text: '递推层把历史写入大小固定的状态，不再逐个读取所有历史键值；不同更新规则决定哪些信息被遗忘、叠加或纠正。' },
  'gated-deltanet': { text: 'Gated DeltaNet 先衰减已有状态，再沿当前键方向写入目标值与预测值之间的误差。', source: 'Yang、Kautz、Hatamizadeh 2024，arXiv 2412.06464，§3.1 式 10' },
  kda: { text: 'KDA 把整头共享的衰减改成按键维度控制的衰减，使不同方向可以保留不同长度的历史。', source: 'Kimi Team 2025，Kimi Linear 技术报告，arXiv 2510.26692，§3 式 1' },
  mamba: { text: 'Mamba-2 让同一头内的状态共享一个随输入变化的衰减系数，使逐步递推与分块矩阵计算可以表示同一更新。', source: 'Gu、Dao 2023，arXiv 2312.00752，§2–3、定理 1；Dao、Gu 2024，arXiv 2405.21060，§2（离散化约定）、§2.4、§5' },
  swiglu: { text: 'SwiGLU 用一路经 SiLU 的投影逐通道调制另一路投影，在写回残差流前引入依赖输入的乘法交互。' },
  moe: { text: '混合专家模型为不同 token 选择不同的前馈网络，用稀疏激活把单次计算量与专家总容量部分解耦。' },
  'moe-routing': { text: '路由器决定每个 token 交给哪些专家及如何合并结果；负载均衡要避免少数专家成为整批计算的瓶颈。' },
  'ngram-embedding': { text: 'N-gram 嵌入用相邻 token 组合确定查表地址，让模型无需逐层计算就能读取局部模式的表示。', source: 'Cheng 等 2026，Engram，arXiv 2601.07372 §2；DeepSeek-V4.1-Flash 的 inference/engram.py、inference/model.py（Hugging Face revision 314113f）' },
  residual: { text: '残差连接把子层的修改量加回输入，为信息和梯度保留一条不必经过子层变换的路径。' },
  rmsnorm: { text: 'RMSNorm 按每个向量的均方根统一缩放，再施加逐维增益，控制幅度而不显式减去均值。', source: 'Zhang、Sennrich 2019，arXiv 1910.07467，§4（均值为 0 时与 LayerNorm 相同）' },
  'hyper-connections': { text: '多路残差连接把跨层表示扩展为多条流，mHC 用近似双随机矩阵约束流间混合，限制反复混合导致的放大。', source: 'DeepSeek 2025，arXiv 2512.24880，§4.1–4.2、§5.4' },
  'qk-norm': { text: 'QK-Norm 在注意力打分前分别归一化各头的查询与键，减弱投影幅度漂移对 Softmax 分布的影响。' },
  'lm-head': { text: '输出层将最终隐藏状态投影到词表，每行权重对应一个候选 token，投影结果是未归一化的分数。' },
  sampling: { text: '解码采样先把词表分数转为概率，再从可选 token 中抽取下一项；温度和截断分别调节概率集中度与候选范围。' },
  mtp: { text: '多 token 预测让共享主干在训练时接收来自更远位置的损失信号，部分架构还能在推理时用辅助模块起草候选。', source: 'DeepSeek-V3 技术报告（arXiv 2412.19437）§2.2；Gloeckle 等 2024（arXiv 2404.19737）§2' },
  'kv-cache': { text: '自回归推理复用前缀中不随追加而改变的键和值，只为新位置计算查询，从而避免反复前向计算整个前缀。' },
  'flash-attention': { text: 'FlashAttention 分块计算稠密注意力，在片上合并每行的归一化状态与加权和，避免向显存写回完整分数矩阵。' },
  'paged-attention': { text: 'PagedAttention 用块表把逻辑连续的历史映射到按需分配的物理块，避免为每条请求预留最长序列的连续显存。' },
  'radix-attention': { text: 'RadixAttention 以基数树索引已有的前缀 KV cache，让满足复用条件的请求跳过公共前缀的预填充。' },
  hicache: { text: 'HiCache 把前缀 KV cache 扩展到主机内存与外部存储，以回迁和预取开销换取更大的可复用容量。' },
  'speculative-decoding': { text: '投机解码先起草多个候选，再由目标模型并行验证；随机采样时用接受检验和拒绝后的校正保持目标分布。' },
  'continuous-batching': { text: '连续批处理在每次迭代边界移出已完成请求、接纳新请求，使短请求释放的槽位不必等整批结束再复用。' },
  'chunked-prefill': { text: '分块预填充把长提示拆到多次迭代中处理，为活跃解码请求留出预算，减少长输入造成的生成停顿。' },
  'pd-disaggregation': { text: '将预填充与解码部署到不同设备池，可分别调度两类负载，但必须交接请求的 KV cache。' },
  'expert-parallel': { text: '专家并行把专家分布到不同设备，将 token 按路由结果分发，再把专家输出汇合到原位置。' },
  quantization: { text: '量化以有限的离散值近似权重、激活或缓存，节省表示空间，同时引入取整和截断误差。' },
  gptq: { text: 'GPTQ 按列量化权重，利用校准输入的二阶信息调整尚未量化的列，尽量减小线性层的输出误差。', source: 'GPTQ：Frantar 等 2022，arXiv 2210.17323，第 3–4 节、算法 1' },
  awq: { text: 'AWQ 利用校准激活识别对输出敏感的输入通道，通过等价缩放调整它们在共享权重量化格点上的有效精度。', source: 'AWQ：Lin 等 2023，arXiv 2306.00978，第 3.2 节式 (2)–(5)、表 2' },
  smoothquant: { text: 'SmoothQuant 同时缩小激活的离群通道并放大相应权重，在不改变浮点线性变换的前提下重新分配量化难度。', source: 'SmoothQuant：Xiao 等 2022，arXiv 2211.10438，第 3–4 节、式 (3)(4)、表 2、表 7' },
  qat: { text: '量化感知训练在前向模拟低精度误差，在反向用近似梯度更新浮点权重，使模型适应部署时的离散表示。', source: 'Jacob 等 2017，arXiv 1712.05877，第 3 节；STE：Bengio 等 2013，arXiv 1308.3432，第 4 节' },
};

// One interpretation from research, not the single settled conclusion; the page labels it “一种解释” (one interpretation)
export const views: Record<string, Essence> = {
  embedding: { text: '一种解释（分布假设）：用法和上下文相近的 token，训练后往往有相近的表示。本页在训练好的 Qwen3-0.6B-Base 上看到：“猫”和“狗”的余弦是 0.44，“猫”最近的是繁体“貓”和英文 cat。这是训练结束后的相似度，没有测梯度或训练轨迹，不能据此确认这些向量是怎么形成的。', source: '分布假设：Harris 1954；最终权重的相似度见 scripts/embedding/emb_sim.py' },
  attention: { text: '一种解释：注意力负责在词与词之间搬运信息，FFN 负责在每个词内部用存在参数里的知识加工它。回忆一条事实时，常见的过程是：前面层的 FFN 先往主语上补充相关属性，后面层的注意力再把需要的那一条取到要预测的位置。', source: 'Elhage 等，2021，“A Mathematical Framework for Transformer Circuits”（前半句）；Geva 等，2023，“Dissecting Recall of Factual Associations”（arXiv 2304.14767）' },
  'attention-sink': { text: '一种解释：开头的 token 对后面每个词都可见，所以最容易被学成放多余权重的去处。', source: 'Xiao 等，2023，StreamingLLM（arXiv 2309.17453）§3.1' },
  kda: { text: '一种解释：各维衰减快慢不同，作用类似 RoPE 的多种频率，所以 KDA 层能替不加位置编码的 MLA 层提供词序。它给的是远近和新旧，不是精确的相对相位。', source: 'Kimi Team 2025，Kimi Linear 技术报告（arXiv 2510.26692）§6.1' },
  swiglu: { text: '一种解释：FFN 像一组键值记忆。每个中间单元是一对键和值：键是第一层权重的一行（按 PyTorch 的存法），对输入里的某种模式起反应；值是第二层权重对应的一列，按反应强度加进输出，常常是推高某些下一个词。在事实回忆的实验里，改中间几层 FFN 的权重就能改掉一条事实，但知识在模型里具体怎么分布还没有定论。', source: 'Geva 等，2021（arXiv 2012.14913，研究对象是 ReLU FFN）；Meng 等，2022，ROME（arXiv 2202.05262）；Hase 等，2023（arXiv 2301.04213）' },
  moe: { text: '一种解释：如果把 FFN 看成键值记忆，MoE 就是把一个大记忆库分成很多个小库，每个 token 只翻几个。这只是类比。实证上，Mixtral 8×7B 的路由分析没有看到明显按主题分配专家，观察到一些和句法相关的规律，相邻 token 常选同一个专家。', source: 'Geva 等 2021，arXiv 2012.14913（类比）；Jiang 等 2024，Mixtral of Experts，arXiv 2401.04088 §5（实证）' },
  'moe-routing': { text: '一种解释：不加约束训练时，门控网络常收敛到总给同几个专家大权重的状态；这种不均会自我强化，被选得多的专家训练得更快、更擅长这些 token，于是更常被选中，其余专家收不到训练信号（DeepSeek-V3 报告称之为路由坍缩）。这是训练中观察到的现象和作者的解释，不是 top-k 在数学上必然推出的过程。', source: 'Shazeer 等 2017，arXiv 1701.06538 §4；DeepSeek-V3 技术报告（arXiv 2412.19437）§2.1.2' },
  'ngram-embedding': { text: '一种解释：固定搭配直接查表取出来，省掉了前几层靠矩阵乘法把这些搭配重新拼出来的工作。', source: 'Cheng 等 2026，Engram，arXiv 2601.07372 §6.1' },
  mtp: { text: '一种解释：多出来的损失让主模型的表示更多地考虑后面几步，相当于逼它提前为后面的词做准备。', source: 'DeepSeek-V3 技术报告（arXiv 2412.19437）§2.2；Gloeckle 等 2024（arXiv 2404.19737）§5' },
};
