#!/usr/bin/env python3
# Where DSA saves: for one generation step and one layer, indexer scoring + main attention vs. main attention without selection (multiply-adds), plus the cache.
# Dimensions from config.json of deepseek-ai/DeepSeek-V3.2: index_n_heads 64, index_head_dim 128, index_topk 2048,
# otherwise the same as V3 (128 heads, kv_lora_rank 512, qk_rope_head_dim 64).
# Main attention is computed as absorbed MLA (V3.2 paper §2.1: DSA builds on MLA's MQA mode): each attended token costs 128 heads × (576 for scoring + 512 for values).
# Indexer: each scored token costs 64 heads × 128 dims (paper §2.1, Eq. 1), plus 64 head weights.
# Only multiply-adds are counted, regardless of precision: the indexer runs in FP8 (paper §2.1), so each of its multiply-adds is actually cheaper than main attention's BF16; this is not adjusted for here.
HI, DI, K = 64, 128, 2048
H, DC, DR = 128, 512, 64
main_per = H * ((DC + DR) + DC)       # 139,264
idx_per = HI * DI + HI                # 8,256
fixed = H * 128 * DC + H * DC * 128   # fixed absorption cost, present in both approaches
print(f'per context token: main attention {main_per:,} MACs, indexer scoring {idx_per:,} ({idx_per/main_per*100:.1f}%)')
for t in (2048, 8192, 32768, 131072, 163840):
    dense = fixed + t * main_per
    dsa = fixed + min(t, K) * main_per + t * idx_per
    print(f't={t:>7,}: no selection {dense/1e9:7.2f} G, DSA {dsa/1e9:6.2f} G (indexer {t*idx_per/1e9:5.2f} G), DSA is {dsa/dense*100:5.1f}% of no selection')
# crossover: how large t must be before DSA becomes cheaper than no selection
t = K
while fixed + min(t, K) * main_per + t * idx_per >= fixed + t * main_per: t += 1
print(f'savings start only beyond {t:,} tokens (before that, the indexer is pure overhead)')
# cache (kv.ts measurement basis, 61 layers, BF16)
GiB = 2 ** 30
for T in (131072,):
    v3, v32 = 61 * 576 * T * 2 / GiB, 61 * 704 * T * 2 / GiB
    print(f'128K cache: V3 {v3:.2f} GiB, V3.2 {v32:.2f} GiB ({(v32/v3-1)*100:.0f}% more)')
