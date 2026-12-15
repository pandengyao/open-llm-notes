# Open LLM Notes

[中文](README.md) | English

Open LLM Notes (开源大模型笔记) is an open-source set of technical notes on large language models: from model architecture through inference systems to post-training. Each page takes one idea: first one sentence on what it really does, then diagrams showing what problem it solves and why it takes this form.

Sound in the math, faithful to the code, confirmed by experiments, clear in the visuals.

[Open the site](https://pandengyao.github.io/open-llm-notes/) · [English edition](https://pandengyao.github.io/open-llm-notes/en/) (written page by page, not machine-translated)

## Scope

- **LLM architecture**: which representative architectures the major model families adopted, what components each is built from, and why each is designed the way it is.
- **AI infrastructure**: serving metrics, caching, scheduling, kernels, quantization, distributed parallelism and training memory.
- **Post-training**: supervised fine-tuning, preference alignment, reinforcement learning and distillation.

## What's there now

52 Chinese articles cover 62 components, with [eight learning paths](https://pandengyao.github.io/open-llm-notes/paths/). Browse the illustrated index or jump from any article header to its worked example and Python calculation.

- **25 architecture pages covering 34 components**: tokenization and embedding; RoPE, YaRN, M-RoPE, NoPE; attention and its variants (MHA, MQA, GQA, MLA, SWA, DSA, CSA, HCA, Gated DeltaNet, KDA, Mamba-2); SwiGLU, MoE, MoE routing, n-gram lookup; residual connections, RMSNorm, hyper-connections, QK-Norm; output layer, sampling, MTP; ViT, VLM alignment, Omni synchronization and speech output.
- **17 systems pages covering 18 components**: TTFT and goodput, continuous batching and chunked prefill, PD disaggregation, data/tensor/pipeline and expert parallelism, ZeRO and activation recomputation; KV cache, PagedAttention, RadixAttention, HiCache; FlashAttention, speculative decoding; quantization basics, GPTQ, AWQ, SmoothQuant, QAT.
- **22 popular models**: Qwen4, DeepSeek, Kimi, GLM, Amazon Ergo, gpt-oss and others, with layer-by-layer structure, their components, and side-by-side comparison.
- **10 post-training pages**: SFT and LoRA, reward modeling, DPO, PPO and GAE, RLOO, GRPO, RLVR and PRMs, agentic RL, knowledge distillation, on-policy and reasoning distillation.

Inspect actual repository screenshots, configuration excerpts, tensor metadata and Python output for [tokenization and chat templates](https://pandengyao.github.io/open-llm-notes/tokenizer/), [visual projection shards](https://pandengyao.github.io/open-llm-notes/vlm/) and [audio/video preprocessing](https://pandengyao.github.io/open-llm-notes/omni/). The **[source manifest](public/observations/sources.json)** pins repositories and revisions. These examples do not download weight payloads or present capacity estimates as performance measurements.

## Help improve it

The project is still growing, and contributions are welcome:

- Found an error or an unclear explanation? Open an [issue](https://github.com/pandengyao/open-llm-notes/issues) or send a pull request.
- Want to add a component, a model, or post-training content? Open an issue first to describe the plan.

## Run locally

```bash
npm ci && npm run dev
```

Then open http://localhost:4321/open-llm-notes/.

`npm test` checks content, numbers, Python examples and provenance offline. Before committing, run `npm run check`, `npm run build` and `python3 scripts/check-pages.py` as well. The [contributing guide](CONTRIBUTING.md#checks) describes optional PyTorch, upstream and browser checks.
