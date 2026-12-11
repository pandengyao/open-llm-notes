# RMSNorm in a trained model: measurements on Qwen3-0.6B-Base.
# 1. The vectors fed into RMSNorm (two per layer, before attention and before the FFN, 56 in total): how large their RMS is, how large the mean is relative to the RMS,
#    and, for the same vector, how much the output directions of LayerNorm (mean subtracted) and RMSNorm differ (cosine) before the learnable per-dimension scale γ is applied.
#    After multiplying by the per-dimension γ the inner product becomes Σ γ_j² a_j b_j, so the cosine generally changes; that is not measured here.
#    All RMS values in this part exclude ε: rms = sqrt(mean(x²)).
# 2. Replace the 56 RMSNorms plus the final one with other schemes, without retraining, and measure perplexity (q_norm and k_norm untouched):
#    layernorm: subtract the mean, then divide by the std (same γ, no bias)
#    fixed: not computed per token; every token is divided by the same number (the median RMS at that position over the calibration text)
#    none: no normalization, multiply by γ only
# Data: first 4 × 1024 tokens of the WikiText-2 raw test set; statistics use the first segment, and so do the fixed constants (which overlaps with the perplexity text and favors the fixed scheme).
# Usage: python3 qwen_norm_probe.py <model dir> <test.parquet> <output json>
import sys, math, json, types
import torch, pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer

md, dp, outp = sys.argv[1], sys.argv[2], sys.argv[3]
torch.set_grad_enabled(False)
tok = AutoTokenizer.from_pretrained(md)
text = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0]
SEQ, NSEQ = 1024, 4
chunks = [ids[i * SEQ:(i + 1) * SEQ] for i in range(NSEQ)]
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='sdpa').eval()

def ppl():
    nll = n = 0
    for c in chunks:
        o = m(c[None], labels=c[None]); nll += o.loss.item() * (len(c) - 1); n += len(c) - 1
    return math.exp(nll / n)

norms = []
for li, l in enumerate(m.model.layers):
    norms.append((f'L{li + 1}.attn', l.input_layernorm)); norms.append((f'L{li + 1}.ffn', l.post_attention_layernorm))
norms.append(('final', m.model.norm))
eps = m.config.rms_norm_eps

# ---- 1. Statistics
rec = {}
def grab(name):
    def f(mod, inp, out): rec[name] = inp[0][0].detach()
    return f
hs = [mod.register_forward_hook(grab(n)) for n, mod in norms]
m(chunks[0][None])
for h in hs: h.remove()
stats = []
q = lambda t, p: torch.quantile(t, p).item()
for n, _ in norms:
    x = rec[n]                       # [T, d]
    rms = x.pow(2).mean(-1).sqrt()
    mu = x.mean(-1)
    ratio = (mu.abs() / rms)
    xc = x - mu[:, None]
    # Before γ and without bias, LayerNorm's output points along x − μ and RMSNorm's along x (ε only multiplies each side by a positive number),
    # so what is compared here is the cosine between x − μ and x. Directions after the per-dimension γ are outside this measurement basis.
    cos = torch.nn.functional.cosine_similarity(xc, x, dim=-1)
    r = rms[1:]
    # output fields: rms_* is the RMS without ε; mean_ratio_* is |μ| / rms; cos_ln_rms_* and cos_tok0 are the cosines between the two output directions before γ
    stats.append({'name': n, 'rms_med': r.median().item(), 'rms_p05': q(r, 0.05), 'rms_p95': q(r, 0.95), 'rms_tok0': rms[0].item(),
                  'mean_ratio_med': ratio[1:].median().item(), 'mean_ratio_p99': q(ratio[1:], 0.99), 'mean_ratio_tok0': ratio[0].item(),
                  'cos_ln_rms_min': cos[1:].min().item(), 'cos_ln_rms_med': cos[1:].median().item(), 'cos_tok0': cos[0].item()})
    s = stats[-1]
    print(f"{n:9s} rms {s['rms_med']:8.2f} [{s['rms_p05']:.2f}, {s['rms_p95']:.2f}] tok0 {s['rms_tok0']:9.1f} | |mean|/rms med {s['mean_ratio_med']:.4f} p99 {s['mean_ratio_p99']:.4f} tok0 {s['mean_ratio_tok0']:.4f} | cos(LN,RMS) min {s['cos_ln_rms_min']:.5f}", flush=True)
consts = {n: s['rms_med'] for n, s in zip([n for n, _ in norms], stats)}

# ---- 2. Replace the normalization
def make(kind, name):
    def fwd(self, x):
        x32 = x.to(torch.float32)
        if kind == 'layernorm':
            xc = x32 - x32.mean(-1, keepdim=True)
            y = xc * torch.rsqrt(xc.pow(2).mean(-1, keepdim=True) + eps)
        elif kind == 'fixed':
            y = x32 / consts[name]
        elif kind == 'none':
            y = x32
        return self.weight * y.to(x.dtype)
    return fwd
orig = {n: mod.forward for n, mod in norms}
out = {'tokens': SEQ * NSEQ, 'stats': stats}
out['base'] = ppl(); print('base', round(out['base'], 3), flush=True)
for kind in ['layernorm', 'fixed', 'none']:
    for n, mod in norms: mod.forward = types.MethodType(make(kind, n), mod)
    try: p = ppl()
    except Exception as e: p = float('nan'); print('error', e)
    for n, mod in norms: mod.forward = orig[n]
    out[kind] = p; print(kind, p, flush=True)
# replace only the final one (right before the output layer) with LayerNorm / only the 56 in the blocks, measured separately
for label, sel in [('layernorm_final_only', ['final']), ('layernorm_blocks_only', [n for n, _ in norms if n != 'final'])]:
    for n, mod in norms:
        if n in sel: mod.forward = types.MethodType(make('layernorm', n), mod)
    p = ppl()
    for n, mod in norms: mod.forward = orig[n]
    out[label] = p; print(label, p, flush=True)
json.dump(out, open(outp, 'w'), ensure_ascii=False, indent=1)
