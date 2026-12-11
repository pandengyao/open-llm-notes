"""Measured RTN vs. GPTQ (4-bit, group 128) on Qwen3-0.6B-Base: single-layer output error + whole-model perplexity.

GPTQ follows the algorithm in Section 4 of the paper (column-by-column quantization, compensating not-yet-quantized columns using the upper-triangular Cholesky factor of the inverse Hessian,
a lazy batch update outside the block every 128 columns, 1% damping added to the Hessian diagonal). Proceeds layer by layer: after one Transformer block is quantized,
the next block's inputs are recomputed with the already-quantized model, consistent with the block-by-block propagation in Section 5 of the paper.

Usage: python3 -I scripts/gptq/gptq_model.py <model dir> <test.parquet> [<train.parquet>]

Output:
1. Relative output error of RTN / GPTQ on layer 12 mlp.down_proj, at both per-row and g128 granularity;
2. WikiText-2 perplexity of the whole model after 4-bit quantization: RTN and GPTQ, at both granularities.
"""
import math
import sys
import time

import numpy as np
import pandas as pd
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL, DATA = sys.argv[1], sys.argv[2]
BITS = 4
GROUP = 128
CALIB_TOKENS = 512
EVAL_SEQ, EVAL_NSEQ = 1024, 4


def gptq(W, X, bits=BITS, group=None, damp=0.01, blocksize=128):
    """W: (out, in) float32; X: (tokens, in) float32. Symmetric narrow-range grid, zero point 0."""
    W = W.astype(np.float32).copy()
    out_dim, in_dim = W.shape
    k = 2 ** (bits - 1) - 1
    X = X.astype(np.float32)
    H = 2 * (X.T @ X)
    d = np.diag(H).copy()
    H[np.diag_indices_from(H)] += damp * d.mean()
    Hinv = np.linalg.cholesky(np.linalg.inv(H)).T   # upper triangular; carries the inverse-Hessian information
    Wq = np.zeros_like(W)
    Err = np.zeros_like(W)

    def scale_of(col_slice):
        if group:
            j0 = col_slice.start
            g = j0 // group
            sl = slice(g * group, min((g + 1) * group, in_dim))
            return np.maximum(np.abs(W[:, sl]).max(axis=1, keepdims=True), 1e-12) / k
        return np.maximum(np.abs(W).max(axis=1, keepdims=True), 1e-12) / k

    for i1 in range(0, in_dim, blocksize):
        i2 = min(i1 + blocksize, in_dim)
        W1 = W[:, i1:i2].copy()
        Err1 = np.zeros_like(W1)
        H1 = Hinv[i1:i2, i1:i2]
        for i in range(i2 - i1):
            col = i1 + i
            w = W1[:, i]
            step = scale_of(slice(col, col + 1))[:, 0]
            q = np.clip(np.rint(w / step), -k, k) * step
            Wq[:, col] = q
            e = (w - q) / H1[i, i]
            Err1[:, i] = e
            W1[:, i:] -= np.outer(e, H1[i, i:])
        Err[:, i1:i2] = Err1
        W[:, i2:] -= Err1 @ Hinv[i1:i2, i2:]
    return Wq, scale_of(slice(0, 1))[:, 0]


def rtn(W, bits=BITS, group=None):
    k = 2 ** (bits - 1) - 1
    W = W.astype(np.float32)
    if not group:
        step = np.maximum(np.abs(W).max(axis=1, keepdims=True), 1e-12) / k
        return np.clip(np.rint(W / step), -k, k) * step
    out = W.copy()
    for j in range(0, W.shape[1], group):
        sl = slice(j, min(j + group, W.shape[1]))
        step = np.maximum(np.abs(W[:, sl]).max(axis=1, keepdims=True), 1e-12) / k
        out[:, sl] = np.clip(np.rint(W[:, sl] / step), -k, k) * step
    return out


def rel(a, b):
    return float(np.linalg.norm(a - b) / np.linalg.norm(b))


def linear_modules(model):
    for layer in model.model.layers:
        a = layer.self_attn
        m = layer.mlp
        yield from (a.q_proj, a.k_proj, a.v_proj, a.o_proj, m.gate_proj, m.up_proj, m.down_proj)


def main():
    t0 = time.time()
    tok = AutoTokenizer.from_pretrained(MODEL)
    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
    text = '\n'.join(t for t in pd.read_parquet(DATA)['text'].tolist() if t.strip())
    ids = tok(text, return_tensors='pt').input_ids[0]
    chunks = [ids[i * EVAL_SEQ:(i + 1) * EVAL_SEQ] for i in range(EVAL_NSEQ)]
    calib = ids[CALIB_TOKENS:CALIB_TOKENS * 2]

    @torch.no_grad()
    def ppl(label, mdl):
        nll, n = 0.0, 0
        for c in chunks:
            out = mdl(c[None], labels=c[None])
            nll += out.loss.item() * (len(c) - 1)
            n += len(c) - 1
        v = math.exp(nll / n)
        print(f'  perplexity {label}: {v:.3f}', flush=True)
        return v

    print('full-precision baseline', flush=True)
    ppl('16-bit', model)

    # single-layer comparison
    lin = model.model.layers[12].mlp.down_proj
    store = {}
    def grab_in(m, inp, out):
        store.setdefault('x', inp[0].detach().reshape(-1, inp[0].shape[-1]).float())

    hook = lin.register_forward_hook(grab_in)
    with torch.no_grad():
        model(calib[None])
    hook.remove()
    X = store['x'].numpy().astype(np.float32)
    W = lin.weight.detach().float().numpy()
    ref = W @ X.T
    print('\nlayer 12 mlp.down_proj (%d × %d, %d calibration tokens)' % (W.shape[0], W.shape[1], X.shape[0]))
    for gran in (None, GROUP):
        name = 'per-row' if gran is None else f'g{GROUP}'
        t1 = time.time()
        wq_g, _ = gptq(W, X, group=gran)
        print(f'  {name}: RTN {rel(rtn(W, group=gran) @ X.T, ref):.4f}  GPTQ {rel(wq_g @ X.T, ref):.4f}'
              f'  (GPTQ took {time.time() - t1:.1f} s)', flush=True)

    # whole model: quantize block by block and propagate
    for gran in (None, GROUP):
        name = 'per-row' if gran is None else f'g{GROUP}'
        model2 = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
        mods = list(linear_modules(model2))
        for li in range(len(model2.model.layers)):
            block = mods[li * 7:(li + 1) * 7]
            store = {}
            hooks = []
            for mi, mm in enumerate(block):
                def grab(m, inp, out, key=f'{li}-{mi}'):
                    store.setdefault(key, inp[0].detach().reshape(-1, inp[0].shape[-1]).float())
                hooks.append(mm.register_forward_hook(grab))
            with torch.no_grad():
                model2(calib[None])
            for h in hooks:
                h.remove()
            for mi, mm in enumerate(block):
                Xb = store[f'{li}-{mi}'].numpy().astype(np.float32)
                Wh = mm.weight.detach().float().numpy()
                wq, _ = gptq(Wh, Xb, group=gran)
                mm.weight.data = torch.from_numpy(wq.astype(np.float32)).to(mm.weight.dtype)
        ppl(f'GPTQ 4-bit {name} ({time.time() - t0:.0f} s)', model2)
        del model2

        model3 = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
        for mm in linear_modules(model3):
            Wh = mm.weight.detach().float().numpy()
            mm.weight.data = torch.from_numpy(rtn(Wh, group=gran).astype(np.float32)).to(mm.weight.dtype)
        ppl(f'RTN 4-bit {name}', model3)
        del model3


if __name__ == '__main__':
    main()
