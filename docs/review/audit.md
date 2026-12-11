# Component audit report

Date: 2026-12-09 · Scope: the 47 component pages · Verdict: **no page needs a rewrite; 20 pages need strengthening, 27 can stay as they are.**

This round was an audit only: no article text was changed, no files were deleted, nothing was published. Line numbers refer to the pages as of 2026-12-09; later edits (e.g. on the tokenizer page) have shifted some of them.

## 1. Overview

- **All 47 components are live.** `catalog.ts` covers 47/47, every route exists, and no component is unpublished.
- **Recommendations**: keep 27, strengthen 20, rewrite 0, merge or delete 0.
- **No fabricated numbers were found.** Every spot-checked and recomputed calculation matches (see the “可核” (verifiable) notes per page); the problems are about sources, measurement basis and consistency within a page, not arithmetic errors.

### Three systemic problems

1. **Numbers are right, sources are missing.** Layer counts, dimensions, memory and throughput can generally be recomputed, but they don't point to a config, revision or script. Only 15 pages have a source block in `topic-evidence.ts`; the other 32 have none, including all five quantization pages (quantization, gptq, awq, smoothquant, qat).
2. **The same fact is stated two ways.** paged-attention cites two different sources for 96.3% on lines 21 and 101; hyper-connections gives 0.027 (the table 1 ablation) and 0.021 (§5.2, full training) without saying which experiment each comes from; awq's 12.10% in the body and 12.91% in the table use two different measurement bases.
3. **Strong claims about papers have no anchor.** flash-attention claims a formula in the FA2 paper is misprinted; moe-routing's MMLU/MBPP numbers are not in the table it cites; vit's vision config can't be verified within the repository. Claims like these must point to an equation number, table number or revision; if they can't, downgrade them to pending verification.

## 2. Per-page findings

“Completeness” rates whether the page covers four links: motivation, what happens without it, trade-offs and evidence. “Recommendation” is one of keep / strengthen / rewrite / merge or delete.

### Attention and linear attention (17)

| Component | Completeness | Technical accuracy risk | Recommendation |
|---|---|---|---|
| attention | High | The 64%/80%/95% on line 36, the 0.5%–47% on line 37 and “七成多” (over 70%) on line 40 don't point to a script or data file (other pages on the site cite `scripts/...`), so readers can't check them; the two columns on line 36 use different bases (positions in one layer vs. 16 heads × positions) and need a sentence of explanation | Strengthen |
| attention-scaling | High | Line 28, “DeepSeek-V4 是 512” (DeepSeek-V4 uses 512), has no config; the variance derivation, the consequence of dividing by d, and the μP statement are all complete | Keep |
| attention-sink | High | `attn_sink` on line 49 and `self_attn.sinks` on line 68 give only file names, not repository paths or revisions; the ERNIE config field on line 80 has no revision; the difference in the experiment (line 35) is explained clearly | Strengthen |
| mha | High | Table 3 numbers come from the original paper; Qwen3 shapes match `models.ts` | Keep |
| mqa | High | Interactive values are marked as estimates; Falcon-7B's 71 heads have no config source | Keep |
| gqa | High | The perplexity of about 300,000 has a script; the anomaly in layer 1 is openly marked as not yet understood; tables are consistent across pages | Keep |
| mla | High | Official code, script and config all present; the one incompatibility with qk-norm is explained thoroughly | Keep |
| swa | High | Cache numbers have a script; the V4 report section number on line 42 needs checking | Keep |
| dsa | High | Config fields and the multiply-accumulate script are complete; third-party benchmarks are marked as secondhand | Keep |
| csa | High | Behavior of the official code checked down to `overlap_transform`; benchmark scores are explicitly not attributed to the mechanism | Keep |
| hca | High | The explanation of the alternating layout is labeled as inferred from the structure with no experimental support, as the “一种解释” rule requires | Keep |
| gated-deltanet | High | The missing-term formula is checked numerically by a script; the capacity-limit conclusion agrees with section 1 of the paper | Keep |
| kda | High | Tables have table numbers; the state precision is labeled “本站推测” (this site's guess) | Keep |
| mamba | High | Paper table numbers complete; `config` fields and measurement basis are clear | Keep |
| qk-norm | High | Code paths, script and the γ upper-bound derivation are complete, and the page says the bound isn't tight | Keep |
| residual | High | The ablation experiment has a script; the figure's conclusion is labeled as not establishing causation | Keep |
| rmsnorm | High | Scripts complete; the conditions for the LayerNorm comparison and the caveat that the model was trained with RMSNorm are both stated | Keep |

### Architecture and FFN (15)

| Component | Completeness | Technical accuracy risk | Recommendation |
|---|---|---|---|
| tokenizer | High | The `Predict` import on line 7 is never used (now removed); 151,387 on line 90 has no source; the `aaaaa` example on line 64 isn't in `tokenizer-figures.json`. Correction: the first version of this report said “`fig1` is never used and the page lacks figure 1”, which was wrong — `fig1` is rendered by `src/pages/[...slug].astro` as the lead figure (then titled “先看结果”) | Strengthen |
| embedding | High | The 猫/狗 (cat/dog) IDs on line 11 have no checkable table; the heatmap has no color-scale legend, and negative values are drawn in the same color as 0 | Keep |
| vit | Medium | The vision config on line 72 (27 layers / 1152 dims / patch 16 / merge 2) can't be verified within the repository and has no revision; the link “how image tokens and text tokens meet in attention” is missing | Strengthen |
| rope | High | “32K” on line 62 and the 40,960 in Qwen3's config use different bases that aren't reconciled; line 79 puts the paper's illustrative fit and real perplexity side by side, which reads as one experiment | Strengthen |
| yarn | High | Lines 75/78, “只降 0.12 / 反而升 0.48” (drops only 0.12 / actually rises 0.48), don't say what is compared over which window; where s = 40 comes from isn't explained | Strengthen |
| mrope | High | “后来的研究” (later research) on line 72 has no authors, year or arXiv ID; the Qwen3-VL section on line 39 needs checking | Keep |
| nope | High | Three config claims on lines 63–64 have no revision; line 57 doesn't say whether “2 倍” (2×) is the paper's number or a reading of the chart | Keep |
| hyper-connections | High | 0.027 on line 36 and 0.021 on line 76 aren't labeled as ablation vs. full training; the reference of mHC on line 12 is unclear; the code on line 66 has no path or revision | Strengthen |
| swiglu | High | `swiglu_limit = 10` on line 98 has no record in the repository; “15 个参数” (15 parameters) on line 32 doesn't match the slider budget of 17; the takeaway skips the counterexample where Swish is better at 65,536 steps | Keep |
| moe | High | The takeaway's “参数多的稀疏模型效果更好” (sparse models with more parameters do better) lacks the condition “at equal compute per token” and a source; expert parallelism is only linked, not quantified | Keep |
| moe-routing | High | MMLU 68.3/67.2 and MBPP 36.6/35.8 on line 85 are not in the cited table 5 and need a table number or deletion; the Wang et al. 2024 ID on line 60 needs checking; the line chart's y-axis is truncated at 4× without saying so | Strengthen |
| ngram-embedding | High | “48 行” (48 rows) and “24 行” (24 rows) on lines 20–23 sit side by side, so the two-layer total reads like a single layer; the breakdown of “5 个向量” (5 vectors) only appears on line 50 | Strengthen |
| lm-head | High | Mistral's `final_logit_softcapping` on line 88 has no record in the repository; the two bar charts are each normalized to their own leader and the axes aren't labeled | Keep |
| sampling | High | HF version 5.17 on line 71 needs checking; the three consecutive zeros for min-p on line 78 need a sentence of explanation; presence penalty isn't covered | Keep |
| mtp | High | 11.5 + 0.9 + 0.9 = 13.3B on line 58 vs. “14B” leaves 0.7B unexplained; some config fields on lines 100–103 have no record | Strengthen |

### Infrastructure (15)

| Component | Completeness | Technical accuracy risk | Recommendation |
|---|---|---|---|
| kv-cache | High | 24,576 on line 48 doesn't point to a config, and 192 = qk_nope 128 + qk_rope 64 isn't explained; the 55.6 GB checkpoint and 3.35 TB/s on line 96 have no source; line 89's “V4 把远处几个 token 压成一条” (V4 compresses several distant tokens into one entry) doesn't match CSA's every 4 and HCA's every 128 | Strengthen |
| paged-attention | High | Two sources for 96.3% on lines 21 and 101; “16 到 64 差不多” (16 to 64 is about the same) on line 95 needs checking; `PagedTable` uses block size 4 while the body's default is 16, and the figure doesn't say so | Keep |
| radix-attention | High | “延迟降低 1.7 倍” (latency reduced 1.7×) on line 84 is ambiguous in Chinese; `RadixTree` and `RadixSchedule` aren't wrapped in `Experiment` and have no reset | Keep |
| hicache | Medium | The five mechanism points come from documentation rather than a paper; line 49 puts “the docs say three parts, the code reads two” into the article, and the commit reference will go stale; `topic-evidence.ts:40` says “两个案例” (two cases) while the page has three rows | Strengthen |
| flash-attention | High, overloaded | Line 68 claims a formula in the FA2 paper is misprinted without an equation number; the FA4 performance numbers on line 106 can't be verified in the repository; the FA1 derivation and the “which bottleneck did it solve” treatment of FA2–4 mix two depths on one page | Strengthen (suggest splitting out “the next three generations”) |
| speculative-decoding | High | Hardware/batch settings for Chen et al. table 1 on line 88 need checking; two figures aren't wrapped in `Experiment`; the family of tree / multi-head drafts (EAGLE, Medusa and similar) is missing | Keep |
| quantization | High | The down_proj statistics on line 97 have no script name or measurement basis; the table on lines 113–124 duplicates the four method pages; no `topic-evidence` entry | Strengthen |
| gptq | High | README numbers on line 114 have no commit or date; “固定顺序几乎不掉效果” (a fixed order loses almost nothing) on line 56 lacks the scale condition | Strengthen |
| awq | High | 12.10% on line 106 (scaling all channels) and the table on line 104 (scaling only the top 1% of channels) use two bases that aren't separated; lines 71 and 89 disagree on whether α includes the endpoint 1 | Strengthen |
| smoothquant | High | Line 103 states “token 0 is related to the sink” as an inference rather than as “一种解释”, with no source; the table number on line 89 needs checking | Strengthen |
| qat | High | 0.5008/0.4961 on line 107 doesn't say which learning-rate path it is; alternatives to STE get only one sentence | Strengthen |
| continuous-batching | Medium | 36.9× on line 40 doesn't say it is the combined effect of all of Orca's changes; the vLLM section number is doubtful; the arithmetic for “why one step's time is nearly independent of batch size” is missing | Strengthen |
| chunked-prefill | High | “O(N²) 块的 KV” (O(N²) blocks of KV) on line 56 reads, dimensionally, as if KV reads grow with the square of prompt length; section / algorithm line numbers on lines 12 and 38 need checking | Keep |
| pd-disaggregation | High | OPT-66B's 90 Gbps on line 57 and the 8-GPU figure's 94 Gbps (OPT-13B) sit in adjacent sentences without labels; the formula “bandwidth = KV per request × handoff rate” is missing | Strengthen |
| expert-parallel | High | “再加上共享专家的输出” (plus the shared expert's output) on line 44 reads as a local computation; only all-to-all byte counts are given, not the order of magnitude of the time | Keep |

## 3. The five pages most worth re-reviewing first

1. **flash-attention** — the only page that claims an erratum in a published paper (an FA2 formula misprinted) without giving the equation number, and a batch of FA4 performance numbers can't be verified in the repository. This is where “every fact points to a source” is easiest for an outside reader to puncture, and it is the most-cited infrastructure page on the site.
2. **kv-cache** — a foundational page that nearly every other page links to. The q dimension on line 48 and the description of V4's compression granularity on line 89 don't match other pages on the site; errors here cost the most.
3. **hyper-connections** — the two improvement values on the page (0.027 / 0.021) aren't tied to experiments, so readers will see a contradiction; three config/code claims have no revision. It is a page about a new concept, where readers are least able to judge for themselves.
4. **awq** — 12.10% in the body and 12.91% in the table come from different settings; mixed together they lead to a wrong conclusion about the optimal α. smoothquant has one problem of the same kind.
5. **moe-routing** — the MMLU/MBPP numbers aren't in the cited table. If they are correct, it is the textbook case of a number without a source; if not, it is a factual error to fix immediately.

## 4. Suggested batches

- **Batch 1 (the five pages above)**: only add sources, unify measurement bases and split up flash-attention; don't change the structure of the explanations.
- **Batch 2 (the other 10 infrastructure pages)**: unify how numbers point to config / revision / script, and extend `topic-evidence` from 15 pages to every infrastructure page; at the same time add a reset to every interactive figure not wrapped in `Experiment`.
- **Batch 3 (the 15 architecture and FFN pages)**: the tokenizer's figure 1 and unused import, vit's vision config, ngram's 48/24, the moe takeaway's condition, mtp's 14B accounting.
- **Batch 4 (the 17 attention pages)**: the most solid group; only two things — point attention's and attention-sink's numbers to scripts, and unify how config claims cite revisions across pages.

## 5. Site-wide items

- **Interaction reset**: the interactive figures on radix-attention, speculative-decoding, quantization, gptq, awq, smoothquant, qat, hicache, paged-attention (`PagedAlloc`), continuous-batching, chunked-prefill and expert-parallel aren't wrapped in `Experiment`, so after playing with them there is no one-click return to the default.
- **Browser checks pending (couldn't be confirmed from the terminal in this round)**:
  - At 375 px: embedding's 12×12 grid, awq's 8 tick columns, yarn's 32 bars, mrope's index labels, hca's log axis, vit's slider and token strip.
  - Dynamics: whether flash-attention's y-axis rescales while dragging Br, the min-p bin jumps in sampling, whether moe-routing's line gets clipped flat, whether qk-norm's score readout changes monotonically while dragging.
  - Reset: whether “恢复默认” (restore defaults) resets multiple controls at once in all of the above.
- **Colors and symbols**: the RoPE page uses `--c-query` / `--c-key`, consistent with the attention pages as far as this round found; the missing color-scale legend on embedding's heatmap is the only clear violation.

## 6. Method and limits

- The 17 attention pages were read in full by this agent; the 15 architecture/FFN pages and 15 infrastructure pages were read page by page by three read-only subagents, which reported findings with line numbers. This agent spot-checked the 6 most specific claims (kv-cache:48, the double source for paged-attention's 96.3%, flash-attention:68, the tokenizer's unused import, hyper-connections' 0.027/0.021, swiglu's counterexample); all held up.
- Recomputed arithmetic includes DeepSeek-V3's 656.5B/23.0B/36.6B, n-gram's 196.6B, MLA's 488 GiB and 8.58 GiB, CSA's 26%/23%, mha's 4×512², awq's 5.457/0.585 and the statistics around gqa's perplexity of about 300,000; all match the pages.
- **Not done**: every visual judgment that needs a browser (see above), re-running all scripts under `scripts/`, and re-checking every number on all 47 pages against configs. This round says where to look first, not that everything has been checked.
