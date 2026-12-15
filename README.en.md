# Open LLM Notes

[中文](README.md) | English

Open LLM Notes (开源大模型笔记) is an open-source set of technical notes on large language models: from model architecture through inference systems to post-training. Each page takes one idea: first one sentence on what it really does, then diagrams showing what problem it solves and why it takes this form.

Sound in the math, faithful to the code, confirmed by experiments, clear in the visuals.

[Open the site](https://pandengyao.github.io/open-llm-notes/) · [English edition](https://pandengyao.github.io/open-llm-notes/en/) (written page by page, not machine-translated)

## Scope

- **LLM architecture**: which representative architectures the major model families adopted, what components each is built from, and why each is designed the way it is.
- **AI infrastructure**: caching, scheduling, kernels, faster decoding and quantization in inference serving.
- **Post-training**: supervised fine-tuning, preference alignment, reinforcement learning and distillation.

## What's there now

All 42 Chinese articles include worked examples, with a direct link from the page header to the diagram and calculation.

- **23 architecture pages covering 32 components**: tokenization, embedding, ViT; RoPE, YaRN, M-RoPE, NoPE; attention and its variants (MHA, MQA, GQA, MLA, SWA, DSA, CSA, HCA, Gated DeltaNet, KDA, Mamba-2); SwiGLU, MoE, MoE routing, n-gram lookup; residual connections, RMSNorm, hyper-connections, QK-Norm; output layer, sampling, MTP.
- **15 systems pages**: continuous batching, chunked prefill, PD disaggregation, expert parallelism; KV cache, PagedAttention, RadixAttention, HiCache; FlashAttention, speculative decoding; quantization basics, GPTQ, AWQ, SmoothQuant, QAT.
- **22 popular models**: Qwen4, DeepSeek, Kimi, GLM, Amazon Ergo, gpt-oss and others, with layer-by-layer structure, their components, and side-by-side comparison.
- **4 post-training pages**: supervised fine-tuning, DPO, GRPO and distillation, with training diagrams and loss derivations.

## Help improve it

The project is still growing, and contributions are welcome:

- Found an error or an unclear explanation? Open an [issue](https://github.com/pandengyao/open-llm-notes/issues) or send a pull request.
- Want to add a component, a model, or post-training content? Open an issue first to describe the plan.

## Run locally

```bash
npm ci && npm run dev
```

Then open http://localhost:4321/open-llm-notes/.
