"""Measurements for the quantization page: output error of Qwen3-0.6B-Base layer 12 down_proj at different bit widths and granularities.

See README.md for a way to run this without downloading the data. Here the model directory and WikiText-2's test.parquet are assumed to be passed as command-line arguments.

Usage: python3 -I scripts/quantization/bits_ladder.py <model dir> <test.parquet>

Output:
1. One real weight row (16 values) and one real activation (16 input channels of the same token), for the interactive figure;
2. Relative output error of the whole matrix (1024 × 3072) at 2/3/4/8 bits, at per-tensor / per-row / group granularity.
"""
import json
import sys

import numpy as np
import pandas as pd
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL, DATA = sys.argv[1], sys.argv[2]
LAYER, PROJ = 12, 'mlp.down_proj'
TOKENS = 512


def relative(a, b):
    return float(np.linalg.norm(a - b) / np.linalg.norm(b))


def q_sym(t, bits, axis=None):
    """Symmetric narrow range: grid -K..K, K = 2^(b-1)-1, zero point 0. axis=None means the whole tensor shares one set of parameters."""
    k = 2 ** (bits - 1) - 1
    mx = np.abs(t).max() if axis is None else np.abs(t).max(axis=axis, keepdims=True)
    step = np.maximum(mx / k, 1e-12)
    return np.clip(np.rint(t / step), -k, k) * step, step


def q_group(w, bits, group):
    """Split each row along the input dimension into blocks of size group, one set of parameters per block (the g128 commonly used by AWQ / GPTQ)."""
    k = 2 ** (bits - 1) - 1
    out = w.copy()
    for j in range(0, w.shape[1], group):
        sl = slice(j, min(j + group, w.shape[1]))
        step = np.maximum(np.abs(w[:, sl]).max(axis=1, keepdims=True) / k, 1e-12)
        out[:, sl] = np.clip(np.rint(w[:, sl] / step), -k, k) * step
    return out


def main():
    tok = AutoTokenizer.from_pretrained(MODEL)
    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
    text = '\n'.join(t for t in pd.read_parquet(DATA)['text'].tolist() if t.strip())
    ids = tok(text, return_tensors='pt').input_ids[0][:TOKENS]

    captured = {}
    mod = model.model.layers[LAYER]
    for part in PROJ.split('.'):
        mod = getattr(mod, part)
    def grab(m, inp, out):
        # record only this layer's input; the hook returns None, so the original output is not replaced
        captured.setdefault('x', inp[0].detach().reshape(-1, inp[0].shape[-1]).float())

    hook = mod.register_forward_hook(grab)
    with torch.no_grad():
        model(ids[None], labels=ids[None])
    hook.remove()

    x = captured['x'].numpy().astype(np.float64)          # 512 × 3072
    w = mod.weight.detach().float().numpy().astype(np.float64)   # 1024 × 3072
    ref = w @ x.T                                         # 1024 × 512

    print(f'weights {w.shape}, activations {x.shape} ({TOKENS} tokens)')
    print('bits  granularity  rel. output err  rel. weight err')
    rows = []
    for bits in (2, 3, 4, 8):
        for name, wq in (
            ('per-tensor', q_sym(w, bits, None)[0]),
            ('per-row', q_sym(w, bits, 1)[0]),
            ('group 128', q_group(w, bits, 128)),
        ):
            out_err = relative((wq @ x.T).ravel(), ref.ravel())
            w_err = relative(wq.ravel(), w.ravel())
            rows.append({'bits': bits, 'granularity': name, 'output': out_err, 'weight': w_err})
            print(f'{bits:>4}  {name:<12} {out_err:15.4f}  {w_err:15.4f}')

    # The weight row for the interactive figure: input channels 1608..1623 of row 20 (the row whose 4-bit per-row error is closest to the median over all rows).
    # These 16 channels fall within the 12th 128-column group, and the group's maximum is among them.
    row, j0 = 20, 1608
    w16 = w[row, j0:j0 + 16]
    print('\ninteractive figure data (row %d, input channels %d..%d)' % (row, j0, j0 + 15))
    print('W:', json.dumps([round(float(v), 6) for v in w16]))
    g = j0 // 128
    print('max|w| at the three granularities: whole matrix %.8f, this row %.8f, group %d of this row %.8f'
          % (np.abs(w).max(), np.abs(w[row]).max(), g, np.abs(w[row, g * 128:(g + 1) * 128]).max()))
    errs = {b: [] for b in (2, 3, 4, 8)}
    for b in errs:
        for i in range(w.shape[0]):
            wq = q_sym(w[i], b, None)[0]
            errs[b].append(relative(wq @ x.T, w[i] @ x.T))
    print('per-row relative output error computed row by row: median / row %d' % row)
    for b in errs:
        print('  %d-bit: %.4f / %.4f' % (b, np.median(errs[b]), errs[b][row]))

    print('\nmagnitude of this layer\'s input channels (max |X| per channel): max %.2f, median %.2f, max/median %.1f'
          % (np.abs(x).max(), np.median(np.abs(x).max(axis=0)), np.abs(x).max() / np.median(np.abs(x).max(axis=0))))


if __name__ == '__main__':
    main()
