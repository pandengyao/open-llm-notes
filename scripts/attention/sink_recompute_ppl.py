# Control: for each position, recompute from scratch using only the most recent W tokens ("sliding window with re-computation", StreamingLLM Fig. 1(c)).
# Each window is numbered from position 0, so its first token naturally becomes the window's "start" and is unaffected by the sink being evicted;
# its gap to "first s + most recent W − s" approximates the information that is lost anyway when relying only on tokens inside the window.
# Uses the same text as sink_window_ppl.py (first T tokens of the WikiText-2 test set) and likewise only scores positions from START on.
# Usage: python3 -I sink_recompute_ppl.py <model dir> <test.parquet> <output json of sink_window_ppl.py> [total length=2048] [window=256]
#   The result is written back into the "recompute" field of that json.
import sys, math, json, torch
import pandas as pd
from transformers import AutoModelForCausalLM, AutoTokenizer

md, dp, jp = sys.argv[1], sys.argv[2], sys.argv[3]
T = int(sys.argv[4]) if len(sys.argv) > 4 else 2048
W = int(sys.argv[5]) if len(sys.argv) > 5 else 256
START = 512
tok = AutoTokenizer.from_pretrained(md)
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32, attn_implementation='sdpa').eval()
txt = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(txt, return_tensors='pt').input_ids[0][:T]

# Predict token t (t = START..T-1): the input is tokens t-W .. t-1, and we read the output at the last position
nll, n, B = 0.0, 0, 64
targets = list(range(START, T))
with torch.no_grad():
    for i in range(0, len(targets), B):
        ts = targets[i:i + B]
        x = torch.stack([ids[t - W:t] for t in ts])
        logits = m(x, logits_to_keep=1).logits[:, -1]   # compute logits only for the last position, to save memory
        y = torch.tensor([int(ids[t]) for t in ts])
        nll += float(torch.nn.functional.cross_entropy(logits, y, reduction='sum')); n += len(ts)
ppl = math.exp(nll / n)
print(f'recompute each step with only the most recent {W} tokens: perplexity {ppl:.2f} ({n} tokens)')
d = json.load(open(jp))
d['recompute'] = {'window': W, 'ppl': round(ppl, 2)}
json.dump(d, open(jp, 'w'), ensure_ascii=False)
