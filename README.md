# Open LLM Notes · 开源大模型笔记

中文 | [English](README.en.md)

一份可以复算、查源和纠错的大模型技术笔记。按模型结构、工程实现和后训练组织，从一个机制出发，对照具体版本的论文、配置与实现，区分作者报告的结果、本站复算和教学假设。

数学上讲得通，代码里对得上，实验中看得到，视觉上看得懂。

[打开网站](https://pandengyao.github.io/open-llm-notes/) · [英文版](https://pandengyao.github.io/open-llm-notes/en/)（逐页撰写中，非机翻）

## 内容

- **大模型结构**：主流模型家族采用了哪些有代表性的架构，各由哪些组件搭成，每个组件为什么这样设计。
- **AI Infra**：推理服务的指标、缓存、调度、算子与量化，以及分布式并行与训练显存。
- **后训练**：监督微调、偏好对齐、强化学习、蒸馏。

## 已有内容

52 篇中文文章、62 个技术组件、[8 条学习路径](https://pandengyao.github.io/open-llm-notes/paths/)。首页可切换模型，沿结构图进入原理，也可按专题分组浏览文章缩略图；每篇文章均可从页首跳至手算示例和 Python 复算代码。

**[从原理到实证](https://pandengyao.github.io/open-llm-notes/paths/#investigations)** 将经典基础、前沿解析和技术演进放在同一问题下。试试对照 [四份视觉配置](https://pandengyao.github.io/open-llm-notes/vlm/#vision-grid)、[跨过 QSA 的索引块边界](https://pandengyao.github.io/open-llm-notes/kv-cache/#qsa-cache)，或把 [GRPO 的零分改成缺失](https://pandengyao.github.io/open-llm-notes/grpo/#experiment-grpo-missing)。每篇文章的“查证依据”可定位原始出处、适用条件和纠错入口。

**[结构化知识索引](https://pandengyao.github.io/open-llm-notes/knowledge.json)** 由构建生成，包含前置知识、关联理由、版本、原文锚点和复算入口。索引不是全文副本，引用时请回到原文核对范围。**[格式与维护约定](docs/knowledge-system.md)**。

- **模型结构 25 页，覆盖 34 个组件**
  - 输入：分词、Embedding
  - 位置编码：RoPE、YaRN、M-RoPE、NoPE
  - 注意力：Attention、缩放点积、门控与 Attention Sink、MHA、MQA、GQA、MLA、SWA、DSA、CSA、HCA、Gated DeltaNet、KDA、Mamba-2
  - 前馈网络（FFN）：SwiGLU、MoE、MoE 路由、N-gram 查表
  - 残差与归一化：残差连接、RMSNorm、残差流加宽、QK-Norm
  - 输出：输出层、采样、MTP
  - 多模态：ViT、VLM 图文对齐、Omni 音视频时间坐标与语音输出
- **工程实现 17 页，覆盖 18 个组件**
  - 性能与调度：首 token 时延与有效吞吐、连续批处理与分块预填充、PD 分离
  - 并行与训练显存：DP、TP、PP、专家并行、ZeRO 与激活重计算
  - KV cache 管理：KV cache、PagedAttention、RadixAttention、HiCache
  - 算子与解码：FlashAttention、投机解码
  - 量化：量化基础、GPTQ、AWQ、SmoothQuant、QAT
- **[热门模型](https://pandengyao.github.io/open-llm-notes/models/)**：22 份档案，按四类注意力架构归档。点图例可在层条上定位该机制出现的位置。正文与侧栏优先显示同一批精选模型，可切换到[按架构浏览](https://pandengyao.github.io/open-llm-notes/models/#archive)，沿组件回到原理，或[并排比较](https://pandengyao.github.io/open-llm-notes/compare/)。精选与首页、KV cache 计算器共用一份名单，不是排行榜。[**选取依据与版本核对**](docs/review/model-selection.md) · [**组件卡片与机制核对**](docs/review/model-mechanisms.md)。
- **后训练 10 页**：SFT 与 LoRA、奖励建模、DPO、PPO 与 GAE、RLOO、GRPO、RLVR 与 PRM、Agentic RL、知识蒸馏、在策略与推理蒸馏。

**待审阅（TODO）**：[**读懂模型仓库**](https://pandengyao.github.io/open-llm-notes/models/files/)从 Qwen3-0.6B 关闭思考后多出的 4 个输入 token 出发，对照模型卡、对话模板与实际采样设置，再从配置读出注意力结构。保留按文件名查阅和单文件分词实验。专题预览不计入上面的文章或档案数。

**独立试读（TODO）**：[**Agent Loop：一条消息如何触发多轮模型调用？**](https://pandengyao.github.io/open-llm-notes/agent/agent-loop/) 用真实 Codex 调度、手写的模型端回复和本地 Python 测试，追踪一次失败怎样进入下一次请求。[**离线回放**](public/examples/agent_loop.py)无需 API Key。试读不计入正式文章数。

在[**分词实验**](https://pandengyao.github.io/open-llm-notes/tokenizer/#tokenizer-workbench)里给「我昨天买了一本」补字，对比重新切分前后的 token ID，再输入自己的句子。

从[分词与对话模板](https://pandengyao.github.io/open-llm-notes/tokenizer/)到[视觉投影的分片索引](https://pandengyao.github.io/open-llm-notes/vlm/)和[音视频预处理](https://pandengyao.github.io/open-llm-notes/omni/)，可核对真实仓库截图、配置节选、张量元数据和 Python 输出。**[来源清单](public/observations/sources.json)** 固定仓库与提交；本组案例不下载模型权重，不将容量推算当作性能实测。

## 一起完善

项目还在持续建设，欢迎一起写：

- 发现错误或讲得不清楚的地方，提 [Issue](https://github.com/pandengyao/open-llm-notes/issues) 或直接提 PR。
- 想补充新组件、新模型，或者扩展后训练的内容，可以先开个 Issue 说说打算。

## 本地运行

```bash
npm ci && npm run dev
```

然后打开 http://localhost:4321/open-llm-notes/。

`npm test` 离线检查内容、数值、Python 算例、来源摘要和明暗主题配色对比度。提交前还需运行 `npm run check`、`npm run build` 和 `python3 scripts/check-pages.py`。可选的 PyTorch 复算、上游核对与浏览器检查见[贡献指南](CONTRIBUTING.md#checks)。
