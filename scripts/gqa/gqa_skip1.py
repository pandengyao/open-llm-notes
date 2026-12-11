import sys, math, copy, torch, pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer
md, dp = sys.argv[1], sys.argv[2]
tok = AutoTokenizer.from_pretrained(md)
text = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0]
chunks = [ids[i*1024:(i+1)*1024] for i in range(8)]
base = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='sdpa').eval()
KV, D = base.config.num_key_value_heads, base.config.head_dim
@torch.no_grad()
def ppl(m):
    nll=n=0
    for c in chunks:
        o=m(c[None],labels=c[None]); nll+=o.loss.item()*(len(c)-1); n+=len(c)-1
    return math.exp(nll/n)
def pool(m, layers, g):
    for li in layers:
        a=m.model.layers[li].self_attn
        for k in ('k_proj','v_proj'):
            W=getattr(a,k).weight.data.view(KV//g,g,D,-1); W[:]=W.mean(1,keepdim=True)
print('base 8 groups', round(ppl(base),2), flush=True)
for g,label in [(2,'4 groups'),(8,'1 group')]:
    for layers,ln in [(range(1,28),'layers 2-28'),(range(28),'all 28 layers')]:
        m=copy.deepcopy(base); pool(m,layers,g); print(label, ln, round(ppl(m),2), flush=True); del m
