# GQA measurement scripts

The numbers on the GQA page for "what happens if you hard-merge trained KV heads" come from these scripts (2026-11-26, research round 7).

- Model: Qwen3-0.6B-Base (Qwen/Qwen3-0.6B-Base on Hugging Face), loaded in float32, transformers 5.17.
- Data: WikiText-2 raw test set (Salesforce/wikitext, test parquet of wikitext-2-raw-v1).
- Usage: `python3 gqa_pool.py <model dir> <test.parquet>`. The model and data are not in the repo; download them yourself.

| Script | What it computes |
|---|---|
| gqa_pool.py | Average the 8 KV groups down to 4 / 2 / 1, replicate back to 16 groups, compute perplexity |
| gqa_pool2.py | Merge only K, or only V |
| gqa_top1.py | Where each head's highest-attention position falls: top-1 agreement between two heads in the same group, and the fraction landing on token 0 (perplexity for "keep only the first head" is in gqa_pool.py) |
| gqa_skip1.py | Leave layer 1 untouched, merge the other layers |
| gqa_perlayer.py | Merge one layer at a time |
| gqa_tv2.py | How much the attention distributions of two query heads differ, same group vs. different groups (total variation distance, token 0 removed) |

Each was run only once; there are no error bars.

## 2026-11-26 rerun (gqa_pool.py, 8 × 1024 tokens)

| Method | Perplexity |
|---|---|
| Original model, 8 groups | 16.59 |
| Replicated to 16 groups | 16.59 (unchanged) |
| Averaged to 4 / 2 / 1 groups | 302,024 / 4,349,827 / 7,575,216 |
| Keep only the first head, 4 / 2 / 1 groups | 3,097,495 / 45,895,052 / 52,985,919 |

Matches the numbers from the research round. Note the two measurement bases for "how much attention distributions differ": the total variation distance in gqa_pool.py includes token 0 (same group 0.38, different groups 0.48); gqa_tv2.py removes token 0 and renormalizes (same group 0.51, different groups 0.66). The page uses the latter and states that the sink is removed.

## 2026-11-26 rerun of gqa_pool2.py with 8 × 1024 tokens (`python3 gqa_pool2.py <model> <parquet> 8`)

Baseline 16.59. Merge only K: 1,975; merge only V: 642; merge only layer 1 (K+V): 662; only layer 14: 17.27; only layer 28: 17.72; layers 1-7: 1,425. The page's "merge only K or V" tab uses this set, with the same baseline as the other tabs.

## gqa_kcos.py (2026-11-26)

Cosine similarity between the k vectors of two K groups that share a merged group (groups 2i and 2i+1, which are averaged when merging to 4 groups) on the same token, over 512 tokens, taken from the k_proj output (before k_norm and RoPE). The per-layer mean across the 28 layers ranges from −0.061 to +0.127: essentially uncorrelated. This is the data behind the page's statement that "the k vectors computed by two heads in the same group are almost uncorrelated".
