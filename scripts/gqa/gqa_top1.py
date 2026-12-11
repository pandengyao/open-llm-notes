import sys, torch, pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer
md, dp = sys.argv[1], sys.argv[2]
tok = AutoTokenizer.from_pretrained(md)
text = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0][:512][None]
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='eager').eval()
H, KV = m.config.num_attention_heads, m.config.num_key_value_heads
with torch.no_grad(): out = m(ids, output_attentions=True)
same, cross, sink = [], [], []
for A in out.attentions:
    A = A[0][:, 16:, :]            # skip first 16 query positions
    top = A.argmax(-1)             # [H, T]
    sink.append((top == 0).float().mean().item())
    for i in range(H):
        for j in range(i + 1, H):
            agree = (top[i] == top[j]) & (top[i] != 0)
            both = (top[i] != 0) | (top[j] != 0)
            r = (agree.sum() / both.sum().clamp(min=1)).item()
            (same if i // (H // KV) == j // (H // KV) else cross).append(r)
print('top-1 same token (excluding token-0 sink), same group:', round(sum(same)/len(same),3), 'cross group:', round(sum(cross)/len(cross),3))
print('share of (head,query) whose top-1 is token 0:', round(sum(sink)/len(sink),3))
