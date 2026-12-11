# Real distributions for the sampling page's interactive figure (SamplingKnobs.svelte): Qwen3-0.6B-Base's next-token logits after two prompts.
# All 151,936 vocab tokens are kept: the top TOP are stored individually (token text and logit), and the rest are binned by logit with counts (bin width BIN);
# the figure treats each bin as "count tokens whose logit equals the bin center" when applying temperature and truncation.
# Usage: python3 -I real_dist.py <model dir> <output json>
# Dependencies: torch, transformers (same as scripts/gqa/). Computed in float32.
import json
import math
import sys

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

md, out = sys.argv[1], sys.argv[2]
TOP, BIN = 300, 0.02
PROMPTS = [('flat', '我昨天在书店买了一本'), ('sharp', '中国的首都是北京，美国的首都是')]
tok = AutoTokenizer.from_pretrained(md)
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32).eval()
res = {'model': 'Qwen/Qwen3-0.6B-Base', 'vocab': m.config.vocab_size, 'top': TOP, 'bin': BIN, 'ctx': []}
for key, text in PROMPTS:
    ids = tok(text, return_tensors='pt').input_ids
    with torch.no_grad():
        lg = m(ids).logits[0, -1].double()
    s, idx = torch.sort(lg, descending=True)
    top = [[tok.decode([int(i)]), round(float(v), 4)] for v, i in zip(s[:TOP], idx[:TOP])]
    rest = s[TOP:]
    b = torch.floor(rest / BIN).long()
    uniq, cnt = torch.unique(b, return_counts=True)
    hist = sorted(([int(u), int(c)] for u, c in zip(uniq, cnt)), reverse=True)  # [bin index, count], bin center = (bin index + 0.5) × BIN
    # error from binning: exact vs. binned total long-tail probability at temperature 1
    p = torch.softmax(lg, -1)
    exact_tail = float(p[idx[TOP:]].sum())
    z = torch.logsumexp(lg, 0)
    approx = sum(c * math.exp((u + 0.5) * BIN - float(z)) for u, c in hist)
    print(key, text, 'tokenized as', [tok.decode([int(i)]) for i in ids[0]])
    print('  top 10:', [(w, round(float(math.exp(v - float(z))) * 100, 2)) for w, v in top[:10]])
    print(f'  top 10 total {float(p[idx[:10]].sum()) * 100:.2f}%, beyond top {TOP} total {exact_tail * 100:.3f}% ({approx * 100:.3f}% after binning)')
    res['ctx'].append({'id': key, 'text': text, 'tokens': [tok.decode([int(i)]) for i in ids[0]], 'topTokens': top, 'hist': hist})
json.dump(res, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
