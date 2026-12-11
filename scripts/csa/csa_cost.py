#!/usr/bin/env python3
# Where CSA saves: for one layer and one generation step (one query), the context-dependent multiply-adds, plus this layer's KV cache (BF16).
# Three approaches:
#   DSA             -- DeepSeek-V3.2: store every token, the indexer scores every token, and 2048 are selected for attention (same measurement basis as scripts/dsa/dsa_cost.py).
#   compress only   -- V4-Pro dimensions, every 4 tokens compressed into 1 entry, no selection; all compressed entries + the 128-token window take part in attention.
#   CSA             -- DeepSeek-V4-Pro: every 4 tokens compressed into 1 entry, the indexer scores every entry, 1024 are selected, plus a window of the most recent 128 tokens.
# Sources for dimensions:
#   V3.2 config.json: 128 heads, kv_lora_rank 512, qk_rope_head_dim 64, index_n_heads 64, index_head_dim 128, index_topk 2048.
#   V4-Pro config.json: num_attention_heads 128, head_dim 512 (K and V are the same entry), index_n_heads 64, index_head_dim 128,
#   index_topk 1024, sliding_window 128, 4 in compress_ratios = CSA. V4 technical report (arXiv 2606.19348) §2.3.1, §4.2.1.
# Measurement basis:
#   Main attention, per participating entry: heads × (score dim + value dim). V3.2 after absorption is 128 × (576 + 512); V4 is 128 × (512 + 512).
#   Indexer, per scored entry: 64 heads × 128 dims + 64 head weights (V3.2 paper Eq. 1; V4 report Eq. 16).
#   V3.2 also has a fixed absorption cost of 128 × 128 × 512 × 2 (independent of length; the table in dsa.mdx counts it too).
#   The q projection, the output projection, and the one entry the compressor computes each step do not depend on context length and are not counted. Only multiply-adds are counted, with no adjustment for precision:
#   the V3.2 indexer runs in FP8 and the V4 indexer in FP4 (report §2.3.4, §5.2.1), so in practice they are cheaper than the counts suggest.
#   Cache: V3.2 stores 576 + 128 per token; CSA stores 512 + 128 per entry, plus a 128 × 512 window; all at 2 bytes.
#   The incomplete trailing group is ignored (report §3.5.1: it is held in the state cache, which is fixed-size per layer).

IDX = 64 * 128 + 64                      # 8,256
V32_MAIN = 128 * (576 + 512)             # 139,264
V32_FIXED = 128 * 128 * 512 * 2          # 16,777,216
V4_MAIN = 128 * (512 + 512)              # 131,072
W = 128
GiB, MiB = 2 ** 30, 2 ** 20


def dsa(T, k=2048):
    idx = T * IDX
    att = min(k, T) * V32_MAIN + V32_FIXED
    return dict(scored=T, attend=min(k, T), idx=idx, att=att, cache=T * (576 + 128) * 2)


def comp_only(T, m=4):
    n = T // m
    return dict(scored=0, attend=n + min(T, W), idx=0, att=(n + min(T, W)) * V4_MAIN, cache=(n * 512 + min(T, W) * 512) * 2)


def csa(T, k=1024, m=4):
    n = T // m
    return dict(scored=n, attend=min(k, n) + min(T, W), idx=n * IDX, att=(min(k, n) + min(T, W)) * V4_MAIN,
                cache=(n * (512 + 128) + min(T, W) * 512) * 2)


def fmt_b(b):
    return f'{b / GiB:.2f} GiB' if b >= GiB else f'{b / MiB:.1f} MiB'


if __name__ == '__main__':
    for T in (8192, 32768, 131072, 524288, 1048576):
        print(f'== context of {T:,} tokens (one layer, one generation step)')
        rows = [('DSA (V3.2)', dsa(T)), ('compress only (m=4, no selection)', comp_only(T)), ('CSA (V4-Pro)', csa(T))]
        for name, r in rows:
            tot = r['idx'] + r['att']
            print(f"  {name:<33} scored {r['scored']:>9,}  attended {r['attend']:>7,}  MACs {tot / 1e9:7.3f} G"
                  f" (indexer {r['idx'] / tot * 100:4.1f}%)  cache {fmt_b(r['cache'])}")
        d, c = dsa(T), csa(T)
        print(f"  CSA / DSA: compute {(c['idx'] + c['att']) / (d['idx'] + d['att']) * 100:.1f}%, cache {c['cache'] / d['cache'] * 100:.1f}%")

    print('\n== changing CSA top-k from 1024 to other values (V4-Pro, one layer, one generation step)')
    for T in (8192, 1048576):
        base = csa(T)
        b = base['idx'] + base['att']
        for k in (512, 1024, 2048, 4096):
            r = csa(T, k)
            t = r['idx'] + r['att']
            print(f'  T={T:>9,} k={k:>5}: {t / 1e9:6.3f} G, {t / b * 100:5.1f}% of k=1024')

    print('\n== V4-Pro KV cache for one 1M-token sequence (BF16, 61 layers, same measurement basis as src/data/kv.ts, excluding compressor buffers)')
    T = 1048576
    csa_c = 30 * (T // 4) * 640 * 2
    hca_c = 31 * (T // 128) * 512 * 2
    win_c = 61 * W * 512 * 2
    v32 = 61 * T * 704 * 2
    print(f'  CSA 30 layers {fmt_b(csa_c)}, HCA 31 layers {fmt_b(hca_c)}, window 61 layers {fmt_b(win_c)}, total {fmt_b(csa_c + hca_c + win_c)}')
    print(f'  V3.2 at the same length {fmt_b(v32)}; V4-Pro / V3.2 = {(csa_c + hca_c + win_c) / v32 * 100:.1f}% (the 10% in report Fig. 1 uses its own storage precision)')
