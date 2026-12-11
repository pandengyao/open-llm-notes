# Small-scale reproduction of a StreamingLLM-style experiment: Qwen3-0.6B-Base on WikiText-2, perplexity and per-layer deviation with and without keeping the first few tokens in sliding-window attention.
# Method: a 4D additive mask implements "each token sees only the most recent W (including itself), plus the first s", computed in a single forward pass (equivalent to keeping only these tokens' K, V in each layer's cache;
#       the retained tokens' K, V are themselves computed under the same mask, matching what the cache holds during step-by-step generation).
# Differences from StreamingLLM: RoPE here still uses the original position indices, with no renumbering inside the cache (the paper renumbers, §3.2); the model is much smaller, and the text is WikiText-2.
# Deviation: relative L2 error ‖Δh‖/‖h‖ of each layer's output hidden states versus "full context", averaged over tokens from position START on.
# Usage: python3 -I sink_window_ppl.py <model dir> <test.parquet> <output json> [total length=2048] [window=256]
import sys, math, json, torch
import pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer

md, dp, outp = sys.argv[1], sys.argv[2], sys.argv[3]
T = int(sys.argv[4]) if len(sys.argv) > 4 else 2048
W = int(sys.argv[5]) if len(sys.argv) > 5 else 256
tok = AutoTokenizer.from_pretrained(md)
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='eager').eval()
txt = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(txt, return_tensors='pt').input_ids[0][:T][None]
T = ids.shape[1]

def mask(sinks, window):
    i = torch.arange(T)[:, None]; j = torch.arange(T)[None]
    ok = (j <= i) & ((i - j < window) | (j < sinks))
    out = torch.zeros(T, T); out[~ok] = float('-inf')
    return out[None, None]

START = 512
def run(sinks, window):
    with torch.no_grad():
        o = m(ids, attention_mask=mask(sinks, window), output_hidden_states=True)
    nll = torch.nn.functional.cross_entropy(o.logits[0][START - 1:-1], ids[0, START:], reduction='mean')
    return math.exp(float(nll)), [h[0, START:] for h in o.hidden_states[1:]]   # outputs of the 28 layers

ppl_full, hs_full = run(0, T)
res = [{'sinks': None, 'window': None, 'label': '全部前文', 'ppl': round(ppl_full, 2), 'dev': [0.0] * len(hs_full)}]
print(f'tokens={T}, scored positions {START}..{T-1}, window W={W}')
print(f'full context               perplexity {ppl_full:.2f}')
for s in (0, 1, 2, 4, 8):
    p, hs = run(s, W - s)
    dev = [float(((h - f).norm(dim=-1) / f.norm(dim=-1)).mean()) for h, f in zip(hs, hs_full)]
    print(f'first {s} + most recent {W - s:<4} perplexity {p:,.2f}   per-layer deviation: layer 1 {dev[0]:.3f}, layer 14 {dev[13]:.3f}, layer 28 {dev[-1]:.3f}')
    res.append({'sinks': s, 'window': W - s, 'label': f'开头 {s} + 最近 {W - s}', 'ppl': round(p, 2), 'dev': [round(x, 4) for x in dev]})
json.dump({'model': 'Qwen3-0.6B-Base', 'tokens': T, 'start': START, 'window': W, 'runs': res}, open(outp, 'w'), ensure_ascii=False)
