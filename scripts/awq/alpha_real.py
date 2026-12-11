"""Measured AWQ mechanism on one real layer: Qwen3-0.6B-Base layer 12 mlp.down_proj (1024 × 3072), groups of 128, symmetric absmax grid.

1. Following AWQ paper Table 2: pick the 1% of input channels (31) with the largest mean calibration-activation magnitude, scale only those by s,
   and report (a) the fraction of groups whose step Δ changed, (b) the mean Δ'/Δ over those groups, (c) the mean Δ'/(Δ·s) (ratio of the salient channels' error bound),
   (d) the layer's relative output error. Once each for 3 and 4 bits.
2. AWQ's search space: s = mean|X|^α, normalized by dividing by sqrt(max s · min s) (official auto_scale.py), with α swept from 0 to 1.

Quantization rule: symmetric narrow range, K = 2^(b−1) − 1, Δ = max|w| in the group / K, round to nearest grid point; no clipping search.
Input: the real inputs to this layer for the first 512 tokens of the WikiText-2 test set. This layer is only one example and does not represent the whole model.

Usage: python3 -I scripts/awq/alpha_real.py <model dir> <test.parquet>
"""
import sys

import numpy as np
import pandas as pd
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL, DATA = sys.argv[1], sys.argv[2]
LAYER = 12
TOKENS = 512
GROUP = 128


def steps_of(w, bits):
    k = 2 ** (bits - 1) - 1
    g = w.reshape(w.shape[0], -1, GROUP)
    return np.maximum(np.abs(g).max(axis=2) / k, 1e-12)       # (rows, groups)


def q_group(w, bits):
    k = 2 ** (bits - 1) - 1
    st = steps_of(w, bits)
    g = w.reshape(w.shape[0], -1, GROUP)
    return (np.clip(np.rint(g / st[:, :, None]), -k, k) * st[:, :, None]).reshape(w.shape)


def rel(a, b):
    return float(np.linalg.norm(a - b) / np.linalg.norm(b))


def main():
    tok = AutoTokenizer.from_pretrained(MODEL)
    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
    text = '\n'.join(t for t in pd.read_parquet(DATA)['text'].tolist() if t.strip())
    ids = tok(text, return_tensors='pt').input_ids[0][:TOKENS]
    mod = model.model.layers[LAYER].mlp.down_proj
    store = {}
    def grab(m, inp, out):
        # record the input only; return None so the layer's output is not replaced
        store.setdefault('x', inp[0].detach().reshape(-1, inp[0].shape[-1]))

    h = mod.register_forward_hook(grab)
    with torch.no_grad():
        model(ids[None])
    h.remove()
    x = store['x'].double().numpy()
    w = mod.weight.detach().double().numpy()
    ref = w @ x.T                                  # (out, tokens)
    sx = np.abs(x).mean(axis=0)
    n_sal = int(round(0.01 * w.shape[1]))
    sal = np.argsort(-sx)[:n_sal]
    print(f'layer {LAYER} down_proj: weight {w.shape}, {TOKENS} tokens; mean|X| median {np.median(sx):.3f}, '
          f'max {sx.max():.2f}; {n_sal} salient channels (top 1% by mean|X|)')

    for bits in (3, 4):
        st0 = steps_of(w, bits)
        touched = np.zeros(st0.shape, bool)
        touched[:, np.unique(sal // GROUP)] = True
        print(f'\n{bits}-bit, g{GROUP}: scale only the 1% salient channels by s (as in AWQ Table 2)')
        print('  s     Δ changed   mean Δ\'/Δ (those)   mean Δ\'/(Δ·s)   rel. output err')
        for s in (1, 1.25, 1.5, 2, 4, 8):
            sv = np.ones(w.shape[1])
            sv[sal] = s
            ws = w * sv
            st = steps_of(ws, bits)
            ratio = (st / st0)[touched]
            changed = float((ratio > 1 + 1e-9).mean())
            out = rel((q_group(ws, bits) / sv) @ x.T, ref)
            print(f'  {s:<5} {changed * 100:8.1f}%   {ratio.mean():17.3f}   {(ratio / s).mean():14.3f}   {out:15.4f}')

    print('\nAWQ search space: s = mean|X|^α (normalized), sweeping α (4-bit, 3-bit)')
    print('  alpha   4-bit out err   3-bit out err')
    for i in range(21):
        a = i / 20
        s = np.maximum(sx, 1e-4) ** a
        s = s / np.sqrt(s.max() * s.min())
        e4 = rel((q_group(w * s, 4) / s) @ x.T, ref)
        e3 = rel((q_group(w * s, 3) / s) @ x.T, ref)
        print(f'  {a:5.2f}   {e4:13.4f}   {e3:13.4f}')


if __name__ == '__main__':
    main()
