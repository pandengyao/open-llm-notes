# Open LLM Notes

[中文](README.md) | English

Open LLM Notes (开源大模型笔记) is an open collection of reproducible technical notes on model architecture, AI infrastructure and post-training. Follow a mechanism into a particular paper, checkpoint and implementation. A reported result, a local calculation and a teaching assumption are different kinds of evidence.

Sound in the math, faithful to the code, confirmed by experiments, clear in the visuals.

[Open the site](https://pandengyao.github.io/open-llm-notes/) · [English edition](https://pandengyao.github.io/open-llm-notes/en/) (written page by page, not machine-translated)

## Scope

- **LLM architecture**: which representative architectures the major model families adopted, what components each is built from, and why each is designed the way it is.
- **AI infrastructure**: serving metrics, caching, scheduling, kernels, quantization, distributed parallelism and training memory.
- **Post-training**: supervised fine-tuning, preference alignment, reinforcement learning and distillation.

## What's there now

52 Chinese articles cover 62 components, with [eight learning paths](https://pandengyao.github.io/open-llm-notes/paths/). Switch models in the architecture diagram or browse the illustrated index by subject and mechanism. Each article links to its worked example and Python calculation.

**[Investigations](https://pandengyao.github.io/open-llm-notes/paths/#investigations)** connect fundamentals, frontier implementations and technical evolution through one question. Compare [four vision configurations](https://pandengyao.github.io/open-llm-notes/vlm/#vision-grid), [cross a QSA block boundary](https://pandengyao.github.io/open-llm-notes/kv-cache/#qsa-cache) or [replace a zero reward with a missing score in GRPO](https://pandengyao.github.io/open-llm-notes/grpo/#experiment-grpo-missing). Every Chinese article links to scoped evidence and a correction form for each note.

The **[machine-readable index](https://pandengyao.github.io/open-llm-notes/knowledge.json)** is built from the same material. It links prerequisites, typed relations and their rationale, revisions, article anchors and replay instructions. It does not duplicate article bodies. Check the original scope before citing a claim. **[Format and maintenance](docs/knowledge-system.md)**.

- **25 architecture pages covering 34 components**: tokenization and embedding; RoPE, YaRN, M-RoPE, NoPE; attention and its variants (MHA, MQA, GQA, MLA, SWA, DSA, CSA, HCA, Gated DeltaNet, KDA, Mamba-2); SwiGLU, MoE, MoE routing, n-gram lookup; residual connections, RMSNorm, hyper-connections, QK-Norm; output layer, sampling, MTP; ViT, VLM alignment, Omni synchronization and speech output.
- **17 systems pages covering 18 components**: TTFT and goodput, continuous batching and chunked prefill, PD disaggregation, data/tensor/pipeline and expert parallelism, ZeRO and activation recomputation; KV cache, PagedAttention, RadixAttention, HiCache; FlashAttention, speculative decoding; quantization basics, GPTQ, AWQ, SmoothQuant, QAT.
- **[Models](https://pandengyao.github.io/open-llm-notes/models/) (Chinese edition)**: 22 profiles in four attention families. Select a legend entry to locate the matching layers. Start with the same featured models in the directory and sidebar, [browse by architecture](https://pandengyao.github.io/open-llm-notes/models/#archive), follow a component to its explanation, or [compare models](https://pandengyao.github.io/open-llm-notes/compare/). The directory, home diagram and KV cache calculator share one editorial selection, not a leaderboard. [**Selection evidence and versions**](docs/review/model-selection.md) · [**Card and mechanism audit**](docs/review/model-mechanisms.md).
- **10 post-training pages**: SFT and LoRA, reward modeling, DPO, PPO and GAE, RLOO, GRPO, RLVR and PRMs, agentic RL, knowledge distillation, on-policy and reasoning distillation.

**Pending review (TODO)**: [**Reading a model repository**](https://pandengyao.github.io/open-llm-notes/models/files/) traces four extra input tokens when thinking is disabled in a Qwen3-0.6B example. Compare the model card, chat template and sampling settings, inspect attention shapes, or jump to a file and try the single-file tokenizer. This Chinese preview is separate from the article and profile counts above.

**Standalone Chinese preview (TODO)**: [**Agent Loop**](https://pandengyao.github.io/open-llm-notes/agent/agent-loop/) follows a failed test into the next request using the real Codex runtime, scripted model responses and local Python tests. The [**offline replay**](public/examples/agent_loop.py) needs no API key. This preview is outside the article count.

In the [**tokenizer workbench**](https://pandengyao.github.io/open-llm-notes/tokenizer/#tokenizer-workbench), complete the Chinese phrase “我昨天买了一本” and compare token IDs before and after re-encoding, or try your own input.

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

`npm test` checks content, numbers, Python examples, provenance and color contrast in both themes offline. Before committing, run `npm run check`, `npm run build` and `python3 scripts/check-pages.py` as well. The [contributing guide](CONTRIBUTING.md#checks) describes optional PyTorch, upstream and browser checks.
