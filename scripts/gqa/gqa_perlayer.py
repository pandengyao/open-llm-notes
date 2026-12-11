import sys, math, torch, pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer
md, dp = sys.argv[1], sys.argv[2]
tok = AutoTokenizer.from_pretrained(md)
text = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0]
chunks = [ids[i*1024:(i+1)*1024] for i in range(4)]
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='sdpa').eval()
KV, D = m.config.num_key_value_heads, m.config.head_dim
@torch.no_grad()
def ppl():
    nll=n=0
    for c in chunks:
        o=m(c[None],labels=c[None]); nll+=o.loss.item()*(len(c)-1); n+=len(c)-1
    return math.exp(nll/n)
print('base', round(ppl(),3), flush=True)
for li in range(m.config.num_hidden_layers):
    a=m.model.layers[li].self_attn
    saved={k:getattr(a,k).weight.data.clone() for k in ('k_proj','v_proj')}
    for k in ('k_proj','v_proj'):
        W=getattr(a,k).weight.data.view(KV//2,2,D,-1); W[:]=W.mean(1,keepdim=True)
    print('layer', li+1, round(ppl(),3), flush=True)
    for k,v in saved.items(): getattr(a,k).weight.data.copy_(v)
