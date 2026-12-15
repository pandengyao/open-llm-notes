# Open LLM Notes · 开源大模型笔记

中文 | [English](README.en.md)

一份开源的大模型技术笔记，从模型结构讲到推理系统，再到后训练。一页讲一个知识点：先用一句话点明它的本质，再用图讲清它解决什么问题、为什么这样设计。

数学上讲得通，代码里对得上，实验中看得到，视觉上看得懂。

[打开网站](https://pandengyao.github.io/open-llm-notes/) · [英文版](https://pandengyao.github.io/open-llm-notes/en/)（逐页撰写中，非机翻）

## 内容

- **大模型结构**：主流模型家族采用了哪些有代表性的架构，各由哪些组件搭成，每个组件为什么这样设计。
- **AI Infra**：推理服务里的缓存、调度、算子、解码加速和量化。
- **后训练**：监督微调、偏好对齐、强化学习、蒸馏。

## 已有内容

42 篇中文文章均有手算示例，可从页首直接定位到图解和计算步骤。

- **模型结构 23 页，覆盖 32 个组件**
  - 输入：分词、Embedding、ViT
  - 位置编码：RoPE、YaRN、M-RoPE、NoPE
  - 注意力：Attention、缩放点积、门控与 Attention Sink、MHA、MQA、GQA、MLA、SWA、DSA、CSA、HCA、Gated DeltaNet、KDA、Mamba-2
  - 前馈网络（FFN）：SwiGLU、MoE、MoE 路由、N-gram 查表
  - 残差与归一化：残差连接、RMSNorm、残差流加宽、QK-Norm
  - 输出：输出层、采样、MTP
- **工程实现 15 页**
  - 调度：连续批处理、分块预填充、PD 分离、专家并行
  - KV cache 管理：KV cache、PagedAttention、RadixAttention、HiCache
  - 算子与解码：FlashAttention、投机解码
  - 量化：量化基础、GPTQ、AWQ、SmoothQuant、QAT
- **22 个热门模型**：Qwen4、DeepSeek、Kimi、GLM、Amazon Ergo、gpt-oss 等，逐层梳理模型结构及其组件，支持并排比较。
- **后训练 4 页**：监督微调、DPO、GRPO、蒸馏，配有训练流程图和损失推导。

## 一起完善

项目还在持续建设，欢迎一起写：

- 发现错误或讲得不清楚的地方，提 [Issue](https://github.com/pandengyao/open-llm-notes/issues) 或直接提 PR。
- 想补充新组件、新模型，或者扩展后训练的内容，可以先开个 Issue 说说打算。

## 本地运行

```bash
npm ci && npm run dev
```

然后打开 http://localhost:4321/open-llm-notes/。
