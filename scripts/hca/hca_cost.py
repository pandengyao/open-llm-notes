#!/usr/bin/env python3
# HCA: for different compression ratios m', how many entries one layer attends to in one generation step, how many tokens each entry merges, and the resulting compute and cache.
# Dimensions from config.json of deepseek-ai/DeepSeek-V4-Pro: num_attention_heads 128, head_dim 512 (K and V are the same entry),
# sliding_window 128, 128 in compress_ratios = HCA; V4 technical report (arXiv 2606.19348) §2.3.2, §2.3.3, §4.2.1.
# Same measurement basis as scripts/csa/csa_cost.py: only context-dependent multiply-adds are counted, main attention costs 128 × (512 + 512) per entry; cache in BF16.
# HCA does no selection: all compressed entries + the window of the most recent 128 tokens take part in attention. The incomplete trailing group is ignored.
import os
import sys

sys.dont_write_bytecode = True

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'csa'))
from csa_cost import csa, IDX, V4_MAIN, W, fmt_b  # noqa: E402


def hca(T, m=128):
    n = T // m
    return dict(attend=n + min(T, W), att=(n + min(T, W)) * V4_MAIN, cache=(n + min(T, W)) * 512 * 2)


if __name__ == '__main__':
    T = 1048576
    full = T * V4_MAIN
    print(f'== context of {T:,} tokens, no selection, attend to everything, varying only the compression ratio m\' (one layer, one generation step)')
    for m in (1, 4, 16, 128, 1024, 8192):
        r = hca(T, m) if m > 1 else dict(attend=T, att=full, cache=T * 512 * 2)
        print(f"  m'={m:>5}: attended {r['attend']:>9,} ({m:>5} tokens per entry)  MACs {r['att'] / 1e9:8.3f} G"
              f" ({r['att'] / full * 100:6.2f}% of full)  cache {fmt_b(r['cache'])}")

    print('\n== same query token: CSA layer vs. HCA layer (V4-Pro, one layer, one generation step)')
    for T in (4096, 131072, 1048576):
        c, h = csa(T), hca(T)
        ct = c['idx'] + c['att']
        cover_c = min(1024, T // 4) * 8          # max original tokens covered by the selected entries (upper bound assuming no adjacency)
        print(f"  T={T:>9,}: CSA attends {c['attend']:>5,} entries, {ct / 1e9:.3f} G MACs, covers at most {min(cover_c, T):,} distant tokens ({min(cover_c, T) / T * 100:.2f}%); "
              f"HCA attends {h['attend']:>5,} entries, {h['att'] / 1e9:.3f} G MACs, covers everything; HCA / CSA = {h['att'] / ct * 100:.0f}%")

    print('\n== if HCA also used an indexer to select 1024 entries like CSA (hypothetical; V4 does not do this)')
    T = 1048576
    n = T // 128
    pick = n * IDX + (1024 + W) * V4_MAIN
    print(f'  1M: attend to all {hca(T)["att"] / 1e9:.3f} G, select 1024 {pick / 1e9:.3f} G ({pick / hca(T)["att"] * 100:.0f}%)')

    print('\n== if all 61 V4-Pro layers used a single type (1M, total MACs per step; cache BF16)')
    c, h = csa(T), hca(T)
    ct, ht = c['idx'] + c['att'], h['att']
    for name, nc, nh in (('actual: 30 CSA + 31 HCA', 30, 31), ('all CSA', 61, 0), ('all HCA', 0, 61)):
        print(f"  {name:<23} MACs {(nc * ct + nh * ht) / 1e9:6.1f} G  cache {fmt_b(nc * c['cache'] + nh * h['cache'])}")

    print('\n== short prompts: how many compressed entries an HCA layer sees')
    for T in (100, 127, 128, 4096):
        print(f'  T={T:>5}: {T // 128} compressed entries, window of {min(T, W)} tokens')
