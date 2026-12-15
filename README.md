# Open LLM Notes · 开源大模型笔记

中文 | [English](README.en.md)

一份开源的大模型技术笔记，从模型结构讲到推理系统，再到后训练。一页讲一个知识点：先用一句话点明它的本质，再用图讲清它解决什么问题、为什么这样设计。

数学上讲得通，代码里对得上，实验中看得到，视觉上看得懂。

[打开网站](https://pandengyao.github.io/open-llm-notes/) · [英文版](https://pandengyao.github.io/open-llm-notes/en/)（逐页撰写中，非机翻）

## 内容

- **大模型结构**：主流模型家族采用了哪些有代表性的架构，各由哪些组件搭成，每个组件为什么这样设计。
- **AI Infra**：推理服务的指标、缓存、调度、算子与量化，以及分布式并行与训练显存。
- **后训练**：监督微调、偏好对齐、强化学习、蒸馏。

## 已有内容

52 篇中文文章、62 个技术组件、[8 条学习路径](https://pandengyao.github.io/open-llm-notes/paths/)。首页按专题展示结构图与文章缩略图；每篇文章均可从页首跳至手算示例和 Python 复算代码。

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
- **22 个热门模型**：Qwen4、DeepSeek、Kimi、GLM、Amazon Ergo、gpt-oss 等，逐层梳理模型结构及其组件，支持并排比较。
- **后训练 10 页**：SFT 与 LoRA、奖励建模、DPO、PPO 与 GAE、RLOO、GRPO、RLVR 与 PRM、Agentic RL、知识蒸馏、在策略与推理蒸馏。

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

`npm test` 离线检查内容、数值、Python 算例和来源摘要。提交前还需运行 `npm run check`、`npm run build` 和 `python3 scripts/check-pages.py`。可选的 PyTorch 复算、上游核对与浏览器检查见[贡献指南](CONTRIBUTING.md#checks)。
