import sys, torch, pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer
md, dp = sys.argv[1], sys.argv[2]
tok = AutoTokenizer.from_pretrained(md)
text = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0][:512][None]
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='eager').eval()
H, KV = m.config.num_attention_heads, m.config.num_key_value_heads
with torch.no_grad(): out = m(ids, output_attentions=True)
same, cross, mass0 = [], [], []
for A in out.attentions:
    A = A[0][:, 16:, :]
    mass0.append(A[..., 0].mean().item())
    B = A[..., 1:]; B = B / B.sum(-1, keepdim=True).clamp(min=1e-9)
    for i in range(H):
        for j in range(i+1, H):
            tv = 0.5 * (B[i]-B[j]).abs().sum(-1).mean().item()
            (same if i//(H//KV)==j//(H//KV) else cross).append(tv)
print('TV without token 0: same group', round(sum(same)/len(same),3), 'cross group', round(sum(cross)/len(cross),3), 'pairs', len(same), len(cross))
print('mean attention weight on token 0 (all layers, heads, queries 17-512):', round(sum(mass0)/len(mass0),3))
