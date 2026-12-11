"""SmoothQuant measurements: sweep of the migration strength α under per-tensor W8A8 for one linear layer (or a group of linear layers sharing an input) of Qwen3-0.6B-Base.

Same method as Section 4 of the paper: s_j = max|X_j|^α / max|W_j|^(1-α); first apply the equivalent transform (X/s)·(W·s)ᵀ, then quantize both sides with
per-tensor symmetric INT8 (grid -127..127, step = max|·| over the whole tensor / 127). The activation step is set from the actual maximum over this batch of tokens
(equivalent to per-tensor dynamic quantization). No operator fusion (mathematically equivalent; computed directly on the matrices here).

When a group of linear layers shares one input (q/k/v share the output of the RMSNorm before attention, gate/up share the output of the RMSNorm before the FFN),
max|W_j| is the maximum over input channel j of the concatenated weight matrices, consistent with the official implementation smooth_ln_fcs.

Usage:
  python3 -I scripts/smoothquant/alpha_sweep.py <model dir> <test.parquet> <layer index> <qkv|gate_up|down> [--json]
Without a layer index, sweeps several candidate layers and prints only a summary.
"""
import json
import sys

import numpy as np
import pandas as pd
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL, DATA = sys.argv[1], sys.argv[2]
TOKENS = 512
ALPHAS = [round(0.05 * i, 2) for i in range(21)]


def q8(t):
    """Symmetric, per-tensor, INT8: one step for the whole tensor, zero point 0."""
    step = np.abs(t).max() / 127
    return np.clip(np.rint(t / step), -127, 127) * step


def rel(a, b):
    return float(np.linalg.norm(a - b) / np.linalg.norm(b))


def tok_rel(a, b):
    """Relative error per token, then the median: keeps a few tokens with huge magnitudes from dominating the overall norm."""
    return float(np.median(np.linalg.norm(a - b, axis=1) / np.linalg.norm(b, axis=1)))


def mods_of(layer, kind):
    if kind == 'qkv':
        a = layer.self_attn
        return [a.q_proj, a.k_proj, a.v_proj]
    if kind == 'gate_up':
        return [layer.mlp.gate_proj, layer.mlp.up_proj]
    return [layer.mlp.down_proj]


def sweep(x, w):
    ref = x @ w.T
    mx = np.abs(x).max(axis=0)
    mw = np.maximum(np.abs(w).max(axis=0), 1e-8)
    base = {'act_max': float(mx.max()), 'w_max': float(mw.max()),
            'act_err': rel(q8(x), x), 'w_err': rel(q8(w), w),
            'out_err': rel(q8(x) @ q8(w).T, ref), 'out_tok': tok_rel(q8(x) @ q8(w).T, ref)}
    rows = []
    for a in ALPHAS:
        s = mx ** a / mw ** (1 - a)
        xs, ws = x / s, w * s
        xq, wq = q8(xs), q8(ws)
        out = xq @ wq.T
        rows.append({'alpha': a, 'act_max': float(np.abs(xs).max()), 'w_max': float(np.abs(ws).max()),
                     'act_err': rel(xq * s, x), 'w_err': rel(wq / s, w),
                     'out_err': rel(out, ref), 'out_tok': tok_rel(out, ref)})
    return mx, mw, base, rows


def main():
    tok = AutoTokenizer.from_pretrained(MODEL)
    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
    text = '\n'.join(t for t in pd.read_parquet(DATA)['text'].tolist() if t.strip())
    ids = tok(text, return_tensors='pt').input_ids[0][:TOKENS]

    if len(sys.argv) > 4:
        targets = [(int(sys.argv[3]), sys.argv[4])]
    else:
        targets = [(li, k) for li in (3, 7, 12, 17, 22, 26) for k in ('qkv', 'gate_up', 'down')]
    store, hooks = {}, []
    for li, kind in targets:
        m = mods_of(model.model.layers[li], kind)[0]
        def grab(mod, inp, out, key=(li, kind)):
            store[key] = inp[0].detach().reshape(-1, inp[0].shape[-1]).double().numpy()
        hooks.append(m.register_forward_hook(grab))
    with torch.no_grad():
        model(ids[None])
    for h in hooks:
        h.remove()

    for li, kind in targets:
        x = store[(li, kind)]
        w = np.concatenate([m.weight.detach().double().numpy() for m in mods_of(model.model.layers[li], kind)], axis=0)
        mx, mw, base, rows = sweep(x, w)
        best = min(rows, key=lambda r: r['out_err'])
        r05 = rows[10]
        print(f'layer {li:>2} {kind:<7} activation channel max, max/median {mx.max() / np.median(mx):6.1f}  '
              f'output error: unsmoothed {base["out_err"]:.4f} (per-token median {base["out_tok"]:.4f}), '
              f'α=0.5 {r05["out_err"]:.4f} ({r05["out_tok"]:.4f}), best α={best["alpha"]:.2f} {best["out_err"]:.4f}  '
              f'α=0 {rows[0]["out_err"]:.4f}  α=1 {rows[-1]["out_err"]:.4f}', flush=True)
        if len(targets) == 1:
            print('\n  alpha   act max   w max     act err   w err     out err   per-token median')
            print(f'  none  {base["act_max"]:8.3f} {base["w_max"]:8.4f}  {base["act_err"]:.4f}    {base["w_err"]:.4f}    {base["out_err"]:.4f}    {base["out_tok"]:.4f}')
            for r in rows:
                print(f'  {r["alpha"]:5.2f} {r["act_max"]:8.3f} {r["w_max"]:8.4f}  {r["act_err"]:.4f}    {r["w_err"]:.4f}    {r["out_err"]:.4f}    {r["out_tok"]:.4f}')
            # channels for the interactive figure: the 4 with the largest activations + 12 taken evenly by activation-magnitude quantile (sorted from largest to smallest)
            order = np.argsort(-mx)
            n = len(mx)
            pick = list(order[:4]) + [order[int(q * (n - 1))] for q in np.linspace(0.08, 0.97, 12)]
            print('\n  median activation max %.4f; median weight max %.4f' % (np.median(mx), np.median(mw)))
            if '--json' in sys.argv:
                print('  ch:', json.dumps([int(c) for c in pick]))
                print('  mX:', json.dumps([round(float(mx[c]), 4) for c in pick]))
                print('  mW:', json.dumps([round(float(mw[c]), 5) for c in pick]))
                print('  rows:', json.dumps([{k: (round(v, 5) if isinstance(v, float) else v) for k, v in r.items()} for r in [dict(base, alpha=None)] + rows], ensure_ascii=False))


if __name__ == '__main__':
    main()
