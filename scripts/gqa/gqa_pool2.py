# Follow-up: which part of the merge breaks the model? K only, V only, one layer only.
import sys, math, copy
import torch
import pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer

model_dir, data_path = sys.argv[1], sys.argv[2]
tok = AutoTokenizer.from_pretrained(model_dir)
df = pd.read_parquet(data_path)
text = '\n'.join(t for t in df['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0]
SEQ, NSEQ = 1024, int(sys.argv[3]) if len(sys.argv) > 3 else 4  # third argument: number of 1024-token segments to use
chunks = [ids[i * SEQ:(i + 1) * SEQ] for i in range(NSEQ)]
base = AutoModelForCausalLM.from_pretrained(model_dir, dtype=torch.float32, attn_implementation='eager').eval()
H, KV, D = base.config.num_attention_heads, base.config.num_key_value_heads, base.config.head_dim

@torch.no_grad()
def ppl(m):
    nll, n = 0.0, 0
    for c in chunks:
        out = m(c[None], labels=c[None]); nll += out.loss.item() * (len(c) - 1); n += len(c) - 1
    return math.exp(nll / n)

def pool_inplace(m, layers, which):
    # keep 8 kv heads in the cache layout, but make heads 2i and 2i+1 identical (= their mean) -> same as GQA-4
    for li in layers:
        a = m.model.layers[li].self_attn
        for name in which:
            W = getattr(a, name).weight.data.view(KV // 2, 2, D, -1)
            W[:] = W.mean(1, keepdim=True)

print('base', ppl(base), flush=True)
for label, layers, which in [
    ('K only, all layers', range(28), ('k_proj',)),
    ('V only, all layers', range(28), ('v_proj',)),
    ('K+V, layer 0 only', [0], ('k_proj', 'v_proj')),
    ('K+V, layer 13 only', [13], ('k_proj', 'v_proj')),
    ('K+V, layer 27 only', [27], ('k_proj', 'v_proj')),
    ('K+V, layers 0-6', range(7), ('k_proj', 'v_proj')),
]:
    m = copy.deepcopy(base); pool_inplace(m, layers, which)
    print(label, round(ppl(m), 2), flush=True); del m
