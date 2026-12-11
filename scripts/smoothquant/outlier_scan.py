"""How outlier-heavy the activations feeding each linear layer of Qwen3-0.6B-Base are, and the error of direct per-tensor W8A8 quantization.

Measures each layer's two kinds of input once each:
- the input to q/k/v_proj (output of the RMSNorm before attention, shared by the three projections)
- the input to down_proj (the SwiGLU output)
Output: the max / median of per-input-channel max|X|, and the relative output error of that path when only the activations are quantized (per-tensor symmetric INT8).
Used to choose which layer the SmoothQuant page's interactive figure uses.

Usage: python3 -I scripts/smoothquant/outlier_scan.py <model dir> <test.parquet>
"""
import sys

import numpy as np
import pandas as pd
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL, DATA = sys.argv[1], sys.argv[2]
TOKENS = 512


def q8(t):
    step = np.abs(t).max() / 127
    return np.clip(np.rint(t / step), -127, 127) * step


def rel(a, b):
    return float(np.linalg.norm(a - b) / np.linalg.norm(b))


def main():
    tok = AutoTokenizer.from_pretrained(MODEL)
    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
    text = '\n'.join(t for t in pd.read_parquet(DATA)['text'].tolist() if t.strip())
    ids = tok(text, return_tensors='pt').input_ids[0][:TOKENS]
    store, hooks = {}, []
    for li, layer in enumerate(model.model.layers):
        for name, mod in (('qkv', layer.self_attn.q_proj), ('down', layer.mlp.down_proj)):
            def grab(m, inp, out, key=(li, name)):
                store[key] = inp[0].detach().reshape(-1, inp[0].shape[-1]).double().numpy()
            hooks.append(mod.register_forward_hook(grab))
    with torch.no_grad():
        model(ids[None])
    for h in hooks:
        h.remove()
    print('L   input    max|X|   median ch max   max/median   W8A8 per-tensor output error (activations only / both sides)')
    for li, layer in enumerate(model.model.layers):
        for name, mod in (('qkv', layer.self_attn.q_proj), ('down', layer.mlp.down_proj)):
            x = store[(li, name)]
            w = mod.weight.detach().double().numpy()
            mx = np.abs(x).max(axis=0)
            ref = x @ w.T
            ea = rel(q8(x) @ w.T, ref)
            eb = rel(q8(x) @ q8(w).T, ref)
            print(f'{li:>2}  {name:<5} {mx.max():9.2f}  {np.median(mx):14.3f}  {mx.max() / np.median(mx):11.1f}   {ea:.4f} / {eb:.4f}')
            if mx.max() > 1000:
                big = np.argwhere(np.abs(x) > 100)
                print(f'      {len(big)} elements with |x| > 100, at tokens {sorted(set(big[:, 0].tolist()))}, channels {sorted(set(big[:, 1].tolist()))}; '
                      f'max channel max after removing these tokens {np.delete(np.abs(x), sorted(set(big[:, 0].tolist())), axis=0).max():.2f}')


if __name__ == '__main__':
    main()
