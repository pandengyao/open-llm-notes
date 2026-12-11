"""Weight-only quantization of the whole Qwen3-0.6B-Base model: WikiText-2 perplexity for RTN, GPTQ, and AWQ (simplified).

What matches the papers:
- Grid: asymmetric min-max per group (step Δ = (max − min) / (2^b − 1), integer zero point z = round(−min / Δ)),
  groups split along the input dimension, group 128; "per-row" means one group per output channel (row). GPTQ paper Section 5, AWQ paper Section 5.1.
- GPTQ: Algorithm 1 in Section 4 of the paper. H = 2XXᵀ, with damping of 1% of the mean diagonal added to the diagonal; the inverse Hessian's upper Cholesky factor is used,
  with a lazy batch update outside the block every 128 columns; with grouping, the grid for each group is set at its first column from the weights as compensated so far (as in the official gptq.py).
  Block-by-block: the 7 linear layers in a Transformer block share one set of block inputs for computing H; after quantization, the quantized block computes the next block's inputs (Section 5).
- AWQ: Eqs. (4)(5) in Section 3.2 of the paper. s = mean|X|^α (normalized by dividing by sqrt(max s · min s), as in the official auto_scale.py),
  with α searched over {0, 0.05, …, 0.95}, minimizing the squared output error of that group of linear layers. Linear layers sharing one input are scaled together:
  q/k/v (1/s folded into the preceding RMSNorm), gate/up (folded into the RMSNorm before the FFN), down (folded into the output rows of up_proj).
  o_proj is not scaled: Qwen3-0.6B's v_proj outputs 1024 dims while o_proj takes 2048, and the official implementation also skips it when shapes don't match.
  The official weight-clipping search (auto_clip) is not implemented, so this AWQ is somewhat weaker than the official version.
  AWQ block inputs come from the full-precision model (the official implementation likewise searches scales on the full-precision model first and quantizes everything at the end).

What differs from the papers (limited by the CPU of one M2 laptop):
- Calibration data: 32 random segments of 512 tokens each from the first shard of the C4 English validation set (the GPTQ paper uses 128 × 2048 from the C4 training set).
  The AWQ α search computes the error on only 4 of those segments (2048 tokens).
- Evaluation: the first 8 × 1024 tokens of the WikiText-2 raw test set (same measurement basis as this site's GQA page), float32.

Usage: python3 -I scripts/gptq/ptq_model.py <model dir> <wikitext test.parquet> <c4-validation.00000-of-00008.json.gz>
"""
import gzip
import json
import math
import random
import sys
import time

import pandas as pd
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL, WIKI, C4 = sys.argv[1], sys.argv[2], sys.argv[3]
NSEG, SEG = 32, 512
AWQ_SEG = 4
EVAL_SEQ, EVAL_NSEQ = 1024, 8
BATCH = 8
torch.manual_seed(0)
torch.set_grad_enabled(False)


# ---------- quantizers ----------
def qparams(w, bits):
    """w: (rows, cols). One set of asymmetric min-max parameters per row (min/max include 0, as in the official GPTQ/AWQ)."""
    maxq = 2 ** bits - 1
    lo = torch.clamp(w.min(dim=1, keepdim=True).values, max=0)
    hi = torch.clamp(w.max(dim=1, keepdim=True).values, min=0)
    scale = (hi - lo) / maxq
    scale = torch.where(scale == 0, torch.ones_like(scale), scale)
    zero = torch.round(-lo / scale)
    return scale, zero, maxq


def fake_q(w, scale, zero, maxq):
    q = torch.clamp(torch.round(w / scale) + zero, 0, maxq)
    return scale * (q - zero)


def rtn(w, bits, group):
    if group is None:
        return fake_q(w, *qparams(w, bits))
    out = torch.empty_like(w)
    for j in range(0, w.shape[1], group):
        sl = slice(j, j + group)
        out[:, sl] = fake_q(w[:, sl], *qparams(w[:, sl], bits))
    return out


def gptq(w, H, bits, group, blocksize=128, damp=0.01):
    W = w.clone().float()
    H = H.clone()
    cols = W.shape[1]
    dead = torch.diag(H) == 0
    H[dead, dead] = 1
    W[:, dead] = 0
    H += damp * torch.mean(torch.diag(H)) * torch.eye(cols)
    Hinv = torch.linalg.cholesky(torch.cholesky_inverse(torch.linalg.cholesky(H)), upper=True)
    Q = torch.zeros_like(W)
    params = qparams(W, bits) if group is None else None
    for i1 in range(0, cols, blocksize):
        i2 = min(i1 + blocksize, cols)
        W1 = W[:, i1:i2].clone()
        Q1 = torch.zeros_like(W1)
        Err1 = torch.zeros_like(W1)
        H1 = Hinv[i1:i2, i1:i2]
        for i in range(i2 - i1):
            if group is not None and (i1 + i) % group == 0:
                params = qparams(W[:, i1 + i:i1 + i + group] if i == 0 else
                                 torch.cat([W1[:, i:], W[:, i2:]], dim=1)[:, :group], bits)
            wcol = W1[:, i]
            q = fake_q(wcol[:, None], *params)[:, 0]
            Q1[:, i] = q
            err = (wcol - q) / H1[i, i]
            W1[:, i:] -= err[:, None] @ H1[i, i:][None, :]
            Err1[:, i] = err
        Q[:, i1:i2] = Q1
        W[:, i2:] -= Err1 @ Hinv[i1:i2, i2:]
    return Q


def awq_scale_search(ws, x_full, x_loss, bits, group):
    """ws: weight matrices that share one input; x_full: (n, in) all calibration inputs; x_loss: the subset used for the error. Returns the best s and α."""
    sx = x_full.abs().mean(dim=0)
    W = torch.cat(ws, dim=0)
    ref = x_loss @ W.T
    best = (float('inf'), None, None)
    for i in range(20):
        a = i / 20
        s = sx.pow(a).clamp(min=1e-4)
        s = s / (s.max() * s.min()).sqrt()
        weff = rtn(W * s, bits, group) / s
        loss = (x_loss @ weff.T - ref).pow(2).mean().item()
        if loss < best[0]:
            best = (loss, s, a)
    return best[1], best[2]


# ---------- data ----------
def load_data(tok):
    text = '\n'.join(t for t in pd.read_parquet(WIKI)['text'].tolist() if t.strip())
    ids = tok(text, return_tensors='pt').input_ids[0]
    evals = [ids[i * EVAL_SEQ:(i + 1) * EVAL_SEQ] for i in range(EVAL_NSEQ)]
    docs = []
    with gzip.open(C4, 'rt') as f:
        for line in f:
            docs.append(json.loads(line)['text'])
            if len(docs) >= 20000:
                break
    rng = random.Random(0)
    segs = []
    while len(segs) < NSEG:
        d = tok(docs[rng.randrange(len(docs))], return_tensors='pt').input_ids[0]
        if len(d) > SEG:
            j = rng.randrange(len(d) - SEG)
            segs.append(d[j:j + SEG])
    return evals, torch.stack(segs)


def ppl(model, evals):
    nll, n = 0.0, 0
    for c in evals:
        out = model(c[None], labels=c[None])
        nll += out.loss.item() * (len(c) - 1)
        n += len(c) - 1
    return math.exp(nll / n)


# ---------- block-by-block propagation ----------
class Stop(Exception):
    pass


def block_inputs(model, calib):
    """Capture block 0's inputs (the embeddings) and call arguments."""
    layer0 = model.model.layers[0]
    caught = {}

    def pre(mod, args, kwargs):
        caught.setdefault('h', []).append(args[0] if args else kwargs['hidden_states'])
        caught['kw'] = {k: v for k, v in kwargs.items() if k != 'hidden_states'}
        raise Stop

    h = layer0.register_forward_pre_hook(pre, with_kwargs=True)
    for b in range(0, len(calib), BATCH):
        try:
            model(calib[b:b + BATCH], use_cache=False)
        except Stop:
            pass
    h.remove()
    return torch.cat(caught['h']), caught['kw']


def run_layer(layer, hs, kw):
    outs = []
    for b in range(0, len(hs), BATCH):
        o = layer(hs[b:b + BATCH], **kw)
        outs.append(o[0] if isinstance(o, tuple) else o)
    return torch.cat(outs)


def linears(layer):
    a, m = layer.self_attn, layer.mlp
    return {'q': a.q_proj, 'k': a.k_proj, 'v': a.v_proj, 'o': a.o_proj,
            'gate': m.gate_proj, 'up': m.up_proj, 'down': m.down_proj}


def collect(layer, hs, kw, want_x=False):
    """Run this block once, accumulating H = 2XXᵀ / n for each linear layer; with want_x, also keep the inputs (for AWQ)."""
    mods = linears(layer)
    H = {k: torch.zeros(m.in_features, m.in_features) for k, m in mods.items()}
    cnt = {k: 0 for k in mods}
    xs = {k: [] for k in mods}
    hooks = []
    for k, m in mods.items():
        def f(mod, inp, out, k=k):
            x = inp[0].reshape(-1, inp[0].shape[-1]).float()
            n = x.shape[0]
            H[k] *= cnt[k] / (cnt[k] + n)
            cnt[k] += n
            x2 = math.sqrt(2 / cnt[k]) * x
            H[k] += x2.T @ x2
            if want_x and k in ('q', 'gate', 'down'):
                xs[k].append(x)
        hooks.append(m.register_forward_hook(f))
    out = run_layer(layer, hs, kw)
    for h in hooks:
        h.remove()
    return H, ({k: torch.cat(v) for k, v in xs.items() if v} if want_x else None), out


def quantize_model(method, bits, group, calib, evals):
    t0 = time.time()
    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
    if method == 'rtn':
        for layer in model.model.layers:
            for m in linears(layer).values():
                m.weight.data = rtn(m.weight.data, bits, group)
        return ppl(model, evals), time.time() - t0, None
    hs, kw = block_inputs(model, calib)
    alphas = []
    for li, layer in enumerate(model.model.layers):
        mods = linears(layer)
        if method == 'gptq':
            H, _, _ = collect(layer, hs, kw)
            for k, m in mods.items():
                m.weight.data = gptq(m.weight.data, H[k], bits, group)
            hs = run_layer(layer, hs, kw)          # the quantized block computes the next block's inputs
        else:  # awq
            _, X, out_fp = collect(layer, hs, kw, want_x=True)
            nl = AWQ_SEG * SEG
            for names in (('q', 'k', 'v'), ('gate', 'up'), ('down',)):
                xf = X[names[0]]
                s, a = awq_scale_search([mods[n].weight.data for n in names], xf, xf[:nl], bits, group)
                alphas.append(a)
                for n in names:
                    w = mods[n].weight.data
                    mods[n].weight.data = rtn(w * s, bits, group) / s   # = Q(W·s)·diag(1/s), equivalent to folding 1/s into the preceding operator
            mods['o'].weight.data = rtn(mods['o'].weight.data, bits, group)
            hs = out_fp                             # the full-precision block's output is the next block's input
        print(f'    block {li} done ({time.time() - t0:.0f} s)', flush=True)
    return ppl(model, evals), time.time() - t0, alphas


def main():
    tok = AutoTokenizer.from_pretrained(MODEL)
    evals, calib = load_data(tok)
    base = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32, attn_implementation='eager').eval()
    print(f'16-bit baseline perplexity: {ppl(base, evals):.3f}', flush=True)
    del base
    configs = [(4, 128), (3, 128), (4, None), (3, None)]
    for bits, group in configs:
        gname = 'per-row' if group is None else f'g{group}'
        for method in ('rtn', 'gptq', 'awq'):
            if method == 'awq' and group is None:
                continue
            p, dt, alphas = quantize_model(method, bits, group, calib, evals)
            extra = ''
            if alphas:
                extra = '  median α %.2f (q/k/v %.2f, gate/up %.2f, down %.2f)' % (
                    sorted(alphas)[len(alphas) // 2],
                    sorted(alphas[0::3])[len(alphas[0::3]) // 2], sorted(alphas[1::3])[len(alphas[1::3]) // 2],
                    sorted(alphas[2::3])[len(alphas[2::3]) // 2])
            print(f'{bits}-bit {gname:<8} {method.upper():<5} perplexity {p:10.3f} ({dt:.0f} s){extra}', flush=True)


if __name__ == '__main__':
    main()
