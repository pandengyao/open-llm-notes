# What the residual stream does in a trained model: measurements on Qwen3-0.6B-Base.
# 1. How large each layer's update added back to the trunk is: ‖sublayer output‖ / ‖trunk‖, and the cosine of the trunk direction before and after a layer.
# 2. Two ablations, one layer at a time (one block = the attention and FFN sublayers), without retraining, measuring perplexity:
#    skip: the layer adds nothing, h_out = h_in (trunk only)
#    cut: the layer doesn't add back to the trunk, h' = Attn(Norm(h)), h_out = FFN(Norm(h')) (sublayers only, like a network without residuals)
# Data: first 4 × 1024 tokens of the WikiText-2 raw test set; float32; transformers 5.17.
# Usage: python3 qwen_skip_cut.py <model dir> <test.parquet> <output json>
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
L = m.config.num_hidden_layers

def ppl():
    nll = n = 0
    for c in chunks:
        o = m(c[None], labels=c[None]); nll += o.loss.item() * (len(c) - 1); n += len(c) - 1
    return math.exp(nll / n)

# ---- 1. Size of the updates (first 1024-token segment; token 0 is reported separately because it often has extremely large activations)
stats = []
def make_probe(li):
    layer = m.model.layers[li]
    def fwd(self, hidden_states, **kw):
        h = hidden_states
        a, _ = self.self_attn(hidden_states=self.input_layernorm(h), **kw)
        h1 = h + a
        f = self.mlp(self.post_attention_layernorm(h1))
        h2 = h1 + f
        def rel(x, base):  # per-token ‖x‖/‖base‖, median excluding token 0
            r = (x[0].norm(dim=-1) / base[0].norm(dim=-1))
            return r[1:].median().item(), r[0].item()
        cos = torch.nn.functional.cosine_similarity(h2[0], h[0], dim=-1)
        rms = h[0].pow(2).mean(-1).sqrt()
        stats.append({'layer': li + 1, 'attn_rel': rel(a, h)[0], 'ffn_rel': rel(f, h1)[0],
                      'cos_in_out': cos[1:].median().item(), 'rms_in': rms[1:].median().item(),
                      'rms_in_tok0': rms[0].item(), 'rms_out': h2[0].pow(2).mean(-1).sqrt()[1:].median().item()})
        return h2
    return fwd
orig = [l.forward for l in m.model.layers]
for li, l in enumerate(m.model.layers): l.forward = types.MethodType(make_probe(li), l)
m(chunks[0][None])
for li, l in enumerate(m.model.layers): l.forward = orig[li]
for s in stats:
    print(f"layer {s['layer']:2d}: attn {s['attn_rel']:.3f}  ffn {s['ffn_rel']:.3f}  cos(in,out) {s['cos_in_out']:.3f}  rms {s['rms_in']:.2f} (tok0 {s['rms_in_tok0']:.1f})", flush=True)

# ---- 2. Skip / cut, one layer at a time
base = ppl(); print('base', round(base, 3), flush=True)
def skip(self, hidden_states, **kw): return hidden_states
def cut(self, hidden_states, **kw):
    a, _ = self.self_attn(hidden_states=self.input_layernorm(hidden_states), **kw)
    return self.mlp(self.post_attention_layernorm(a))
res = []
for li in range(L):
    l = m.model.layers[li]
    l.forward = types.MethodType(skip, l); ps = ppl()
    l.forward = types.MethodType(cut, l); pc = ppl()
    l.forward = orig[li]
    res.append({'layer': li + 1, 'skip': ps, 'cut': pc})
    print(f'layer {li + 1:2d}: skip {ps:.2f}  cut {pc:.1f}', flush=True)
json.dump({'base': base, 'tokens': SEQ * NSEQ, 'stats': stats, 'ablate': res}, open(outp, 'w'), ensure_ascii=False, indent=1)
