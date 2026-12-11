# Mean-pool / first-head conversion of Qwen3-0.6B-Base KV heads (8 -> 4 -> 2 -> 1), no retraining.
# Measures perplexity on WikiText-2 test, and how differently the two q heads sharing a KV head attend.
import sys, math, json, copy
import torch
import pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer

model_dir, data_path = sys.argv[1], sys.argv[2]
torch.manual_seed(0)
dev = 'cpu'
tok = AutoTokenizer.from_pretrained(model_dir)
df = pd.read_parquet(data_path)
text = '\n'.join(t for t in df['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0]
SEQ, NSEQ = 1024, 8
chunks = [ids[i * SEQ:(i + 1) * SEQ] for i in range(NSEQ)]
print('tokens used', SEQ * NSEQ, flush=True)

base = AutoModelForCausalLM.from_pretrained(model_dir, torch_dtype=torch.float32, attn_implementation='eager').to(dev).eval()
cfg = base.config
H, KV, D = cfg.num_attention_heads, cfg.num_key_value_heads, cfg.head_dim
print('heads', H, 'kv', KV, 'head_dim', D, 'layers', cfg.num_hidden_layers, flush=True)

@torch.no_grad()
def ppl(m):
    nll, n = 0.0, 0
    for c in chunks:
        out = m(c[None].to(dev), labels=c[None].to(dev))
        nll += out.loss.item() * (len(c) - 1); n += len(c) - 1
    return math.exp(nll / n)

def convert(m, new_kv, how):
    m = copy.deepcopy(m)
    g = KV // new_kv
    for layer in m.model.layers:
        a = layer.self_attn
        for name in ('k_proj', 'v_proj'):
            lin = getattr(a, name)
            W = lin.weight.data.view(KV, D, -1)  # [kv, d, hidden]
            W = W.view(new_kv, g, D, -1)
            W = W.mean(1) if how == 'mean' else W[:, 0]
            new = torch.nn.Linear(lin.in_features, new_kv * D, bias=False)
            new.weight.data = W.reshape(new_kv * D, -1).contiguous()
            setattr(a, name, new)
        a.num_key_value_groups = H // new_kv
        if hasattr(a, 'config'): pass
    m.config.num_key_value_heads = new_kv
    return m

res = {}
res['kv8 original'] = ppl(base); print(res, flush=True)
for kv in (4, 2, 1):
    for how in ('mean', 'first'):
        m = convert(base, kv, how)
        res[f'kv{kv} {how}'] = ppl(m); print(f'kv{kv} {how}', res[f'kv{kv} {how}'], flush=True)
        del m
# duplicate to 16 kv heads (MHA form): should be identical
def dup(m):
    m = copy.deepcopy(m)
    for layer in m.model.layers:
        a = layer.self_attn
        for name in ('k_proj', 'v_proj'):
            lin = getattr(a, name)
            W = lin.weight.data.view(KV, 1, D, -1).expand(KV, H // KV, D, -1).reshape(H * D, -1)
            new = torch.nn.Linear(lin.in_features, H * D, bias=False); new.weight.data = W.contiguous()
            setattr(a, name, new)
        a.num_key_value_groups = 1
    m.config.num_key_value_heads = H
    return m
res['kv16 duplicated'] = ppl(dup(base)); print('kv16 dup', res['kv16 duplicated'], flush=True)

# attention-pattern difference between q heads sharing a KV head vs heads in different groups
@torch.no_grad()
def tv_stats(m):
    c = chunks[0][:512][None].to(dev)
    out = m(c, output_attentions=True)
    same, cross = [], []
    per_layer = []
    for li, A in enumerate(out.attentions):  # [1, H, T, T]
        A = A[0]
        s_l, c_l = [], []
        for i in range(H):
            for j in range(i + 1, H):
                tv = 0.5 * (A[i] - A[j]).abs().sum(-1)[16:].mean().item()  # skip first 16 query positions
                (s_l if i // (H // KV) == j // (H // KV) else c_l).append(tv)
        same += s_l; cross += c_l
        per_layer.append((li, sum(s_l) / len(s_l), sum(c_l) / len(c_l)))
    return sum(same) / len(same), sum(cross) / len(cross), per_layer
s, c, pl = tv_stats(base)
res['tv same-group'] = s; res['tv cross-group'] = c
print('TV same-group', s, 'cross-group', c)
print('layers where same >= cross:', [l for l, a, b in pl if a >= b])
print(json.dumps(res, indent=1))
