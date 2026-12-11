# Follow-up to qwen_norm_probe.py: replacing RMSNorm with "divide by a fixed constant" or "no normalization" gives NaN perplexity. This traces which layer and which token overflow first.
# Runs only the first segment of 1024 tokens, float32. After each layer's output, records the trunk's max absolute value and the RMS of token 0 and of the other tokens.
# Usage: python3 trace_overflow.py <model dir> <test.parquet>
import sys, types
import torch, pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer

md, dp = sys.argv[1], sys.argv[2]
torch.set_grad_enabled(False)
tok = AutoTokenizer.from_pretrained(md)
text = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0][:1024][None]
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='sdpa').eval()
norms = []
for l in m.model.layers: norms += [l.input_layernorm, l.post_attention_layernorm]
rec = {}
def grab(i):
    def f(mod, inp, out): rec[i] = inp[0][0].detach()
    return f
hs = [n.register_forward_hook(grab(i)) for i, n in enumerate(norms)]
m(ids)
for h in hs: h.remove()
consts = [rec[i][1:].pow(2).mean(-1).sqrt().median().item() for i in range(len(norms))]

def make(kind, c):
    def fwd(self, x):
        y = x / c if kind == 'fixed' else x
        return self.weight * y
    return fwd
orig = [n.forward for n in norms]
for kind in ('fixed', 'none'):
    for n, c in zip(norms, consts): n.forward = types.MethodType(make(kind, c), n)
    outs = {}
    def lh(li):
        def f(mod, inp, out):
            h = out[0] if isinstance(out, tuple) else out
            outs[li] = h[0].detach()
        return f
    hs = [l.register_forward_hook(lh(li)) for li, l in enumerate(m.model.layers)]
    m(ids)
    for h in hs: h.remove()
    print('==', kind)
    for li in range(len(m.model.layers)):
        h = outs[li]
        fin = torch.isfinite(h)
        r = h.pow(2).mean(-1).sqrt()
        print(f'  layer {li + 1:2d} output: max abs {h[fin].abs().max().item() if fin.any() else float("nan"):.3g}, {int((~fin).sum())} non-finite values, '
              f'token 0 RMS {r[0].item():.3g}, median over other tokens {r[1:].nan_to_num(float("inf")).median().item():.3g}', flush=True)
        if not fin.all(): break
    for n, f in zip(norms, orig): n.forward = f
