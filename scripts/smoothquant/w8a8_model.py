"""Whole-model W8A8 on Qwen3-0.6B-Base: direct quantization vs. SmoothQuant, WikiText-2 perplexity.

Quantization: the weights of all 28 × 7 linear layers use per-tensor symmetric INT8; the input activations of the linear layers use per-tensor dynamic symmetric INT8
(the step is set on every forward pass as max|x| / 127 of the current tensor, corresponding to the W8A8 baseline and the O2 level in SmoothQuant paper Table 2).
The two matmuls inside attention (QKᵀ, AV) are not quantized, which is more lenient than the paper's setup.

SmoothQuant: s_j = max|X_j|^α / max|W_j|^(1−α) (paper Eq. 4), with max|X_j| collected on C4 calibration data.
Linear layers sharing one input (q/k/v, gate/up) compute max|W_j| from their concatenated weights. Mathematically 1/s can be folded into the preceding RMSNorm
(q/k/v, gate/up) or into the output rows of up_proj (down_proj); here the input is divided by s directly, with the same result.
The official smoothquant repo smooths only q/k/v and gate/up for Llama-style models; results are given both for "smooth only these two" and "also smooth down_proj".

Usage: python3 -I scripts/smoothquant/w8a8_model.py <model dir> <wikitext test.parquet> <c4-validation.00000-of-00008.json.gz>
"""
import gzip
import json
import math
import random
import sys

import pandas as pd
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL, WIKI, C4 = sys.argv[1], sys.argv[2], sys.argv[3]
NSEG, SEG = 16, 512
EVAL_SEQ, EVAL_NSEQ = 1024, 8
torch.set_grad_enabled(False)


def q8(t):
    step = t.abs().max().clamp(min=1e-8) / 127
    return torch.clamp(torch.round(t / step), -127, 127) * step


def groups(layer):
    a, m = layer.self_attn, layer.mlp
    return {'qkv': [a.q_proj, a.k_proj, a.v_proj], 'o': [a.o_proj], 'gate_up': [m.gate_proj, m.up_proj], 'down': [m.down_proj]}


def load(tok):
    text = '\n'.join(t for t in pd.read_parquet(WIKI)['text'].tolist() if t.strip())
    ids = tok(text, return_tensors='pt').input_ids[0]
    evals = [ids[i * EVAL_SEQ:(i + 1) * EVAL_SEQ] for i in range(EVAL_NSEQ)]
    docs = []
    with gzip.open(C4, 'rt') as f:
        for line in f:
            docs.append(json.loads(line)['text'])
            if len(docs) >= 5000:
                break
    rng = random.Random(1)
    segs = []
    while len(segs) < NSEG:
        d = tok(docs[rng.randrange(len(docs))], return_tensors='pt').input_ids[0]
        if len(d) > SEG:
            j = rng.randrange(len(d) - SEG)
            segs.append(d[j:j + SEG])
    return evals, segs


def ppl(model, evals):
    nll, n = 0.0, 0
    for c in evals:
        nll += model(c[None], labels=c[None]).loss.item() * (len(c) - 1)
        n += len(c) - 1
    return math.exp(nll / n)


def act_max(model, segs):
    mx, hooks = {}, []
    for li, layer in enumerate(model.model.layers):
        for g, mods in groups(layer).items():
            def f(m, inp, key=(li, g)):
                v = inp[0].reshape(-1, inp[0].shape[-1]).abs().amax(dim=0)
                mx[key] = torch.maximum(mx[key], v) if key in mx else v
            hooks.append(mods[0].register_forward_pre_hook(f))
    for s in segs:
        model(s[None])
    for h in hooks:
        h.remove()
    return mx


def run(model, evals, mx, smooth, alpha):
    hooks = []
    for li, layer in enumerate(model.model.layers):
        for g, mods in groups(layer).items():
            s = None
            if g in smooth:
                mw = torch.cat([m.weight for m in mods], dim=0).abs().amax(dim=0).clamp(min=1e-5)
                s = (mx[(li, g)].clamp(min=1e-5) ** alpha / mw ** (1 - alpha)).clamp(min=1e-5)
            for m in mods:
                m.weight.data = q8(m.weight.data * s) if s is not None else q8(m.weight.data)

            def f(m, inp, s=s):
                x = inp[0] / s if s is not None else inp[0]
                return (q8(x),)
            for m in mods:
                hooks.append(m.register_forward_pre_hook(f))
    p = ppl(model, evals)
    for h in hooks:
        h.remove()
    return p


def main():
    tok = AutoTokenizer.from_pretrained(MODEL)
    evals, segs = load(tok)
    fresh = lambda: AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
    model = fresh()
    print(f'16-bit baseline: {ppl(model, evals):.3f}', flush=True)
    mx = act_max(model, segs)
    del model
    print(f'direct W8A8 (per-tensor weights + per-tensor dynamic activations): {run(fresh(), evals, mx, (), 0):.3f}', flush=True)
    for alpha in (0.5, 0.75):
        print(f'SmoothQuant α={alpha}, smoothing q/k/v and gate/up: {run(fresh(), evals, mx, ("qkv", "gate_up"), alpha):.3f}', flush=True)
        print(f'SmoothQuant α={alpha}, also smoothing down_proj: {run(fresh(), evals, mx, ("qkv", "gate_up", "down"), alpha):.3f}', flush=True)


if __name__ == '__main__':
    main()
