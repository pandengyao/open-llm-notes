# How attention differs when the same vector is used directly as q, k and v, versus three independent projections.
# Model: Qwen3-0.6B-Base (Qwen/Qwen3-0.6B-Base), float32, transformers 5.17.
# Measured: the vector h after input_layernorm (the input to the q/k/v projections); real multi-head weights come from output_attentions (eager).
# Usage: python3 attn_raw_vs_qkv.py <model dir> [layer index, 0-based]
import sys, json, math, torch
from transformers import AutoModelForCausalLM, AutoTokenizer

md = sys.argv[1]
layer = int(sys.argv[2]) if len(sys.argv) > 2 else 8
tok = AutoTokenizer.from_pretrained(md)
text = '我昨天在书店买了一本小说，今天想再去看看别的'
ids = tok(text, return_tensors='pt').input_ids
toks = [tok.decode([i]) for i in ids[0].tolist()]

m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='eager').eval()
H, D, dm = m.config.num_attention_heads, m.config.head_dim, m.config.hidden_size
KV = m.config.num_key_value_heads

cap = {}
lay = m.model.layers[layer]
def grab(mod, inp, out):
    cap['h'] = inp[0].detach()      # return None; otherwise the hook would replace this layer's output
lay.self_attn.q_proj.register_forward_hook(grab)
with torch.no_grad():
    out = m(ids, output_attentions=True)
h = cap['h'][0]                      # [T, d_model]
T = h.shape[0]
Wh = out.attentions[layer][0]        # [H, T, T]

def softmax_causal(s):
    mask = torch.triu(torch.full((s.shape[-1], s.shape[-1]), float('-inf')), 1)
    return torch.softmax(s + mask, dim=-1)

Sraw = (h @ h.T) / math.sqrt(dm)     # same vector: the score is just h·h/√d_model
Wraw = softmax_causal(Sraw)
Wavg = Wh.mean(0)
Wmax = Wh.max(0).values

def q_of(x): return lay.self_attn.q_norm(lay.self_attn.q_proj(x).view(T, H, D)).transpose(0, 1)
def k_of(x): return lay.self_attn.k_norm(lay.self_attn.k_proj(x).view(T, KV, D)).transpose(0, 1)
with torch.no_grad():
    q, k = q_of(h), k_of(h)
# Asymmetry of the real scores: difference between score (i, j) and score (j, i) within one head (head 0)
Sq = (q[0] @ k[0].T) / math.sqrt(D)
tri = torch.tril(torch.ones(T, T), -1).bool()
sym_qkv = float((Sq - Sq.T).abs()[tri].max())

def summarize(W):
    diag = torch.diagonal(W).mean().item()
    self_top = sum(int(torch.argmax(W[i, :i + 1]).item()) == i for i in range(T))
    ent = float((-(W.clamp_min(1e-12).log() * W).sum(-1)).mean())
    return dict(self_w=round(diag, 4), self_top=f'{self_top}/{T}', entropy=round(ent, 3))

pairs = [(i, j) for i in range(H) for j in range(i + 1, H)]
tv = [float(0.5 * (Wh[i, -1] - Wh[j, -1]).abs().sum()) for i, j in pairs]
tops = [int(torch.argmax(Wh[i, -1]).item()) for i in range(H)]

def group_loss(groups):
    per = H // groups
    vals = []
    for g in range(groups):
        mem = Wh[g * per:(g + 1) * per, -1]
        avg = mem.mean(0)
        for kk in range(per):
            vals.append(float(0.5 * (avg - mem[kk]).abs().sum()))
    return round(sum(vals) / len(vals), 3), round(max(vals), 3)

res = {
    'model': 'Qwen3-0.6B-Base', 'layer': layer, 'text': text, 'tokens': toks, 'T': T,
    'd_model': dm, 'heads': H, 'head_dim': D, 'kv_heads': KV,
    'raw': summarize(Wraw), 'qkv_avg': summarize(Wavg), 'qkv_max': summarize(Wmax),
    'sym_raw_maxdiff': float((Sraw - Sraw.T).abs().max()), 'sym_qkv_maxdiff': sym_qkv,
    'head_tv': {'min': round(min(tv), 3), 'mean': round(sum(tv) / len(tv), 3), 'max': round(max(tv), 3)},
    'head_tops': tops, 'distinct_tops': len(set(tops)),
    'group_loss': {g: group_loss(g) for g in (1, 2, 4, 8)},
    'Wraw_last': [round(float(x), 4) for x in Wraw[-1]],
    'Wavg_last': [round(float(x), 4) for x in Wavg[-1]],
    'Wh_last': [[round(float(x), 4) for x in Wh[i, -1]] for i in range(H)],
    'Wraw': [[round(float(x), 4) for x in row[:i + 1]] for i, row in enumerate(Wraw)],
    'Wavg': [[round(float(x), 4) for x in row[:i + 1]] for i, row in enumerate(Wavg)],
}
print(json.dumps(res, ensure_ascii=False))
