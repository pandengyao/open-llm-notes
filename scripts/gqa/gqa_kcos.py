# How similar are the k vectors from the two original K groups that end up in one merged group (KV head groups 2i and 2i+1, which are averaged when merging to 4 groups):
# for each layer, take 512 tokens, compute the cosine similarity between the two groups' k on the same token, and average over tokens and groups.
# Usage: python3 gqa_kcos.py <model dir> <test.parquet>
import sys, torch, pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer
md, dp = sys.argv[1], sys.argv[2]
tok = AutoTokenizer.from_pretrained(md)
text = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0][:512][None]
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='eager').eval()
KV, D = m.config.num_key_value_heads, m.config.head_dim
ks = {}
def hook(li):
    def f(mod, inp, out): ks[li] = out.detach()
    return f
for li, layer in enumerate(m.model.layers):
    layer.self_attn.k_proj.register_forward_hook(hook(li))
with torch.no_grad(): m(ids)
vals = []
for li in range(len(m.model.layers)):
    k = ks[li][0].view(-1, KV, D)          # [T, KV, D], output of k_proj (before k_norm and RoPE)
    a, b = k[:, 0::2], k[:, 1::2]           # the two groups that get averaged pairwise
    cos = torch.nn.functional.cosine_similarity(a, b, dim=-1).mean().item()
    vals.append(cos)
    print(f'layer {li + 1}: {cos:+.3f}')
print('min', round(min(vals), 3), 'max', round(max(vals), 3))
