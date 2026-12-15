interface SourceNote {
  type: '原始论文' | '官方配置' | '官方实现' | '本站复算' | '教学示意';
  claim: string;
  link?: { title: string; url: string };
}

const paper = (title: string, id: string, claim: string): SourceNote => ({
  type: '原始论文', claim, link: { title, url: `https://arxiv.org/abs/${id}` },
});

export const topicEvidence: Record<string, SourceNote[]> = {
  vlm: [
    paper('Bai 等，2025 · Qwen2.5-VL', '2502.13923', '动态分辨率、视觉编码与位置坐标；具体投影形状见文中的 7B 指令版文件头。'),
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
    { type: '官方实现', claim: '仅监督回答是一种配置；损失针对哪些 token 取决于数据格式、模板和掩码。', link: { title: 'Hugging Face TRL · SFTTrainer', url: 'https://huggingface.co/docs/trl/sft_trainer' } },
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
  grpo: [paper('Shao 等，2024 · DeepSeekMath §4.1', '2402.03300', '组内奖励、代理目标与 KL 估计。本文算例取结果监督和总体标准差。')],
  distillation: [paper('Hinton 等，2015 · Distilling the Knowledge in a Neural Network §2', '1503.02531', '温度补偿的高温推导；逐 token 应用要求教师与学生的候选事件对齐。')],
  attention: [
    paper('Attention Is All You Need §3.2', '1706.03762', '缩放点积公式、多头投影以及通常使用的因果掩码。'),
    { type: '本站复算', claim: '投影对照取自 Qwen3-0.6B-Base 的同一输入和选定层。完整注意力还包含分头、归一化和位置旋转。', link: { title: '导出脚本', url: 'https://github.com/pandengyao/open-llm-notes/blob/d88d69e/scripts/attention/attn_export.py' } },
    { type: '教学示意', claim: '键值实验用四个词、二维 q 和 k、标量 v 分离变量。' },
  ],
  'attention-scaling': [
    paper('Attention Is All You Need §3.2.1', '1706.03762', '点积典型尺度随维度增大的推导依赖零均值、单位方差和独立假设。'),
    paper('Yang 等，2022 · μP 定义 4.1', '2203.03466', '以头维度而非其平方根为分母，是该参数化的一部分。'),
    { type: '教学示意', claim: '示例 A/B/C 固定分数形状。随机组按给定分布生成向量。敏感度是 softmax 雅可比的对角量，界线 10% 仅用于本实验。' },
  ],
  gqa: [
    paper('GQA §2–3', '2305.13245', '分组和从 MHA 转成 GQA 的补训练方案。推理时间及质量结果来自论文的 T5 系列设置。'),
    { type: '本站复算', claim: '容量演示采用 Qwen3-0.6B-Base 的 28 层、每头 128 维、32,768 token、一条序列和 BF16，组数由控件改变。', link: { title: '参考模型的配置', url: 'https://huggingface.co/Qwen/Qwen3-0.6B-Base/blob/da87bfb608c14b7cf20ba1ce41287e8de496c0cd/config.json' } },
  ],
  mla: [
    paper('DeepSeek-V2 §2.1', '2405.04434', 'MLA 的低秩表示、投影吸收和解耦 RoPE。表 1 的 MHA 对照每头 K、V 各 128 维。'),
    { type: '本站复算', claim: 'DeepSeek-V3 的 512 维压缩向量和 64 维位置 key 来自配置。128K、BF16、一条序列下只估算主要缓存载荷。', link: { title: 'DeepSeek-V3 配置', url: 'https://huggingface.co/deepseek-ai/DeepSeek-V3/blob/e815299b0bcbac849fa540c768ef21845365c9eb/config.json' } },
  ],
  'kv-cache': [
    paper('PagedAttention §2.2–2.3', '2309.06180', '逐步生成为什么重用前文的 K、V，以及多请求下的显存约束。'),
    { type: '教学示意', claim: '矩阵步骤图用于数重复计算。容量计算器按分项配置估算，默认一条序列、K/V 为 BF16，固定状态另计。' },
  ],
  'paged-attention': [
    paper('PagedAttention §4.3、图 6', '2309.06180', '块表实验沿用该图的分配示例。图中的块大小与真实内核设置可以不同。'),
  ],
  'radix-attention': [
    paper('SGLang §3、§6.3', '2312.07104', '基数树、共享 KV、引用计数和调度。命中率和吞吐收益来自论文给定的工作负载。'),
  ],
  hicache: [
    { type: '官方实现', claim: 'HiCache 的层次、共享后端以及两个公开性能案例，可在官方发布说明追溯。案例的硬件、模型和工作负载不同。', link: { title: 'SGLang HiCache 发布说明', url: 'https://lmsys.org/blog/2025-09-10-sglang-hicache/' } },
    { type: '教学示意', claim: '取回与重算的交叉点由带宽和有效算力推算，默认算力利用率是假设。' },
  ],
  'flash-attention': [
    paper('FlashAttention 图 2、定理 2', '2205.14135', '41.7 ms 到 7.3 ms 来自 A100 上 GPT-2 medium 的前向加反向，1024 token、16 个头、每头 64 维、batch 64。I/O 定理按元素计。'),
    paper('FlashAttention-2 §3', '2307.08691', '并行拆分和工作分工。当前图的字节数按固定 BF16、单头、单次前向的主导项估算。'),
    { type: '官方实现', claim: '可追到不同硬件和版本的实现入口。', link: { title: 'FlashAttention 官方代码', url: 'https://github.com/Dao-AILab/flash-attention' } },
  ],
  moe: [
    paper('DeepSeek-V3 技术报告', '2412.19437', '671B 总参数和 37B 激活参数按该报告的统计口径。专家调用数和专家参数规模还不能决定全部计算成本。'),
  ],
  'expert-parallel': [
    paper('DeepSeek-V3 技术报告 §3.4', '2412.19437', '预填充与解码的专家并行部署口径及通信路径；两阶段的专家映射和规模不同。'),
  ],
  'continuous-batching': [
    { type: '原始论文', claim: '迭代级调度的基本思路。', link: { title: 'Orca §4', url: 'https://www.usenix.org/conference/osdi22/presentation/yu' } },
    paper('Sarathi-Serve 图 3', '2403.02310', '吞吐曲线采用单张 A100 上的 Mistral-7B；扩大批大小的收益随工作负载变化。'),
  ],
  'chunked-prefill': [
    paper('Sarathi-Serve §4', '2403.02310', '分块预填充和混合批调度。解码延迟的对比有具体模型和负载设置。'),
  ],
  'pd-disaggregation': [
    paper('DistServe 图 1、§3.3', '2401.09670', '图 1 的服务容量针对 OPT-13B、A100、输入 512 / 输出 64 token 与给定时延目标。'),
    { type: '教学示意', claim: '8 张 GPU 的实验以单卡读数线性扩展，假设链路能跟上；Gbps 是当前请求速率所需的 KV 传输带宽，按每请求 KV 字节数乘每秒请求数，再乘 8。' },
    paper('Mooncake §4–5', '2407.00079', '用分离的资源池与 KV 管理进行调度，并比较带宽、资源与负载之间的约束。'),
  ],
  'speculative-decoding': [
    paper('Fast Inference from Transformers via Speculative Decoding §2', '2211.17192', '接受／拒绝以及校正分布的条件。分布保持是采样规则的性质，速度收益取决于接受率与目标、草稿的成本。'),
  ],
};
