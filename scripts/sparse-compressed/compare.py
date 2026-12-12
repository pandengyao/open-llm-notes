#!/usr/bin/env python3
# One table for the merged article src/content/topics/zh/sparse-compressed.mdx: the four ways a DeepSeek attention
# layer handles distant context, at the same context length, on one measurement basis.
#   MLA  -- DeepSeek-V3: no selection, no compression (absorbed MLA, every token attended).
#   DSA  -- DeepSeek-V3.2: select 2048 tokens with the indexer, no compression.
#   HCA  -- DeepSeek-V4-Pro: compress every 128 tokens into one entry, attend to all of them, plus a 128-token window.
#   CSA  -- DeepSeek-V4-Pro: compress every 4 tokens into one entry, select 1024 of them, plus a 128-token window.
# The functions and the measurement basis are those of scripts/csa/csa_cost.py and scripts/hca/hca_cost.py
# (one layer, one generation step, only context-dependent multiply-adds, plus V3.2's fixed absorption cost; cache in
# BF16 for one sequence and one layer, without the fixed-size state cache). V3.2 supports at most 163,840 tokens, so
# its 1M column is the same formula extrapolated. Precision is not adjusted for (V3.2 indexer FP8, V4 indexer FP4).
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'csa'))
sys.path.insert(0, os.path.join(HERE, '..', 'hca'))
from csa_cost import dsa, csa, V32_MAIN, V32_FIXED, fmt_b  # noqa: E402
from hca_cost import hca  # noqa: E402


def mla(T):
    return dict(scored=0, attend=T, idx=0, att=T * V32_MAIN + V32_FIXED, cache=T * 576 * 2)


def row(r):
    return dict(scored=r.get('scored', 0), attend=r['attend'], macs=r.get('idx', 0) + r['att'], idx=r.get('idx', 0), cache=r['cache'])


def yi(x):
    return f'{x / 1e8:,.1f} 亿'


if __name__ == '__main__':
    for T in (8192, 131072, 1048576):
        print(f'== context {T:,} tokens (one layer, one generation step)')
        rows = (('MLA (V3)', mla(T)), ('DSA (V3.2)', dsa(T)), ('HCA (V4-Pro)', hca(T)), ('CSA (V4-Pro)', csa(T)))
        base = row(rows[0][1])
        for name, r in rows:
            r = row(r)
            share = f"indexer {r['idx'] / r['macs'] * 100:4.1f}%" if r['idx'] else 'no indexer'
            print(f"  {name:<13} scored {r['scored']:>9,}  attended {r['attend']:>9,}  MACs {yi(r['macs']):>10} ({r['macs'] / base['macs'] * 100:5.1f}% of MLA, {share})"
                  f"  cache {fmt_b(r['cache']):>10} ({r['cache'] / base['cache'] * 100:5.1f}% of MLA)")
