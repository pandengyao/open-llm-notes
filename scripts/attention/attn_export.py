# Exports the interactive-figure data for the attention / MHA / attention-sink pages, and prints the statistics quoted in the text.
# Model: Qwen3-0.6B-Base (Qwen/Qwen3-0.6B-Base, 28 layers, 16 query heads, 8 KV groups, head_dim 128), float32, transformers 5.17, eager attention.
# Data: first 512 tokens of the WikiText-2 raw test set (Salesforce/wikitext, test parquet of wikitext-2-raw-v1).
# The sentence is prefixed with <|endoftext|> (Qwen3's document separator in pretraining) as its start: the sink lands on it, and the sentence's 8 words each get a column.
# The statistics use raw WikiText-2 text without a start marker (same measurement basis as the GQA page in scripts/gqa/: token 0 is the first token of the text).
# Usage: python3 -I attn_export.py <model dir> <test.parquet> <output json>
import sys, json, math, torch
import pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer

md, dp, outp = sys.argv[1], sys.argv[2], sys.argv[3]
tok = AutoTokenizer.from_pretrained(md)
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='eager').eval()
H, D, dm, NL = m.config.num_attention_heads, m.config.head_dim, m.config.hidden_size, m.config.num_hidden_layers

cap = {}
for i in range(NL):
    m.model.layers[i].self_attn.q_proj.register_forward_hook(lambda mo, inp, out, i=i: cap.__setitem__(i, inp[0].detach()))

def causal(T):
    return torch.triu(torch.full((T, T), float('-inf')), 1)

def run(ids):
    cap.clear()
    with torch.no_grad():
        o = m(ids, output_attentions=True)
    return o.attentions

# ---- 1) The 8-word sentence: for the interactive figure ----
text = '我昨天在书店买了一本小说'
ids = tok(text, return_tensors='pt').input_ids
ids = torch.cat([torch.tensor([[tok.convert_tokens_to_ids('<|endoftext|>')]]), ids], 1)
toks = [tok.decode([i]) for i in ids[0].tolist()]
att = run(ids)
T = ids.shape[1]
LAYERS = [0, 2, 5, 20]            # 0-based
layers = []
for L in LAYERS:
    h = cap[L][0]
    Wraw = torch.softmax((h @ h.T) / math.sqrt(dm) + causal(T), -1)
    Wh = att[L][0]
    layers.append({
        'layer': L,                       # 0-based; the page says "layer L+1"
        'raw': [round(float(x), 4) for x in Wraw[-1]],
        'avg': [round(float(x), 4) for x in Wh.mean(0)[-1]],
        'heads': [[round(float(x), 4) for x in Wh[i, -1]] for i in range(H)],
    })
# ---- 2) Statistics over 512 tokens ----
txt = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids2 = tok(txt, return_tensors='pt').input_ids[0][:512][None]
T2 = ids2.shape[1]
att2 = run(ids2)
stats = []
for L in range(NL):
    h = cap[L][0]
    Wraw = torch.softmax((h @ h.T) / math.sqrt(dm) + causal(T2), -1)
    Wh = att2[L][0]                       # [H, T, T]
    pos = torch.arange(1, T2)             # position 0 can only see itself, so it is excluded
    raw_top = float((Wraw.argmax(-1)[1:] == pos).float().mean())
    qkv_top = float((Wh.argmax(-1)[:, 1:] == pos[None]).float().mean())
    sink0 = float(Wh[:, 8:, 0].mean())        # from position 8 on, mean weight each head gives to token 0
    sink4 = float(Wh[:, 8:, :4].sum(-1).mean())
    stats.append({'layer': L, 'raw_self_top': round(raw_top, 4), 'qkv_self_top': round(qkv_top, 4),
                  'sink0': round(sink0, 4), 'sink4': round(sink4, 4)})
mean_sink0 = sum(s['sink0'] for s in stats) / NL
print('tokens', toks)
print('layer  raw_self_top  qkv_self_top(head×pos)  to token 0  to first 4')
for s in stats:
    print(f"{s['layer']+1:>3}    {s['raw_self_top']:.3f}         {s['qkv_self_top']:.3f}                   {s['sink0']:.3f}       {s['sink4']:.3f}")
print('mean over 28 layers, weight to token 0:', round(mean_sink0, 3))
json.dump({'model': 'Qwen3-0.6B-Base', 'text': text, 'tokens': toks, 'layers': layers, 'stats': stats,
           'n_tokens_stats': T2}, open(outp, 'w'), ensure_ascii=False)
