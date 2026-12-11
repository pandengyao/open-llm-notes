# Why MTP's second prediction head needs to know "what the next token is".
# Treating Qwen3-0.6B-Base's own distribution as "the true language", compare two idealized second heads:
#   parallel head (as in Gloeckle et al. 2024): sees only the representation at position i, not t[i+1]. At best it can output the marginal
#       m(b) = Σ_a P(a) · P(b | a), so its best chance of guessing t[i+2] is max_b m(b).
#   sequential module (as in DeepSeek-V3): its input includes the embedding of t[i+1], so at best it outputs the conditional P(b | a),
#       and its best chance of guessing right is Σ_a P(a) · max_b P(b | a).
# a ranges only over the K most likely next tokens (the probability C they cover is written to the output). Both numbers are conditioned on "the main model continues with one of these K":
#   P(a) is renormalized over these K (divided by C), and the marginal m is computed from the renormalized P(a), summing to 1.
#   These are conditional statistics, not the maximum accuracy under the full distribution; the full-distribution value lies in [truncated contribution, truncated contribution + 1 − C],
#   and the truncated contributions (values not divided by C) are stored separately as parRaw, seqRaw.
# Usage: python3 -I mtp_branch.py <model dir> <test.parquet> <output json>
# Dependencies: torch, transformers, pandas. float32; uses MPS if available.
import json
import sys

import pandas as pd
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

md, dp, out = sys.argv[1], sys.argv[2], sys.argv[3]
K, CTX, NPOS = 32, 64, 80
dev = 'mps' if torch.backends.mps.is_available() else 'cpu'
tok = AutoTokenizer.from_pretrained(md)
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32).to(dev).eval()
dec = lambda i: tok.decode([int(i)])


@torch.no_grad()
def branch(prefix):
    # prefix: 1-D token ids. Returns the top K of P(a), P(b|a) after each a, and the marginal
    # MPS doesn't support float64: move logits back to CPU first, then convert to float64 for softmax
    x = prefix[None].to(dev)
    pa = torch.softmax(m(x).logits[0, -1].cpu().double(), -1)
    va, ia = torch.topk(pa, K)
    xb = torch.cat([x.expand(K, -1), ia[:, None].to(dev)], 1)
    pb = torch.softmax(m(xb).logits[:, -1].cpu().double(), -1)  # [K, V]
    cov = va.sum()
    marg = ((va / cov)[:, None] * pb).sum(0)  # marginal conditioned on the top K branches, sums to 1
    return va, ia, pb, marg


def bounds(va, pb, marg):
    cov = float(va.sum())
    par = float(marg.max())
    seq = float((va * pb.max(1).values).sum()) / cov
    return par, seq, cov


# 1. A few prompts for the interactive figure
PROMPTS = ['我昨天在书店买了一本', '他打开冰箱，拿出一瓶', '会议推迟到了下', 'The cat sat on the']
rows = []
for text in PROMPTS:
    ids = tok(text, return_tensors='pt').input_ids[0]
    va, ia, pb, marg = branch(ids)
    par, seq, cov = bounds(va, pb, marg)
    mv, mi = torch.topk(marg, 6)
    a_rows = []
    for j in range(8):
        bv, bi = torch.topk(pb[j], 6)
        a_rows.append({'a': dec(ia[j]), 'p': round(float(va[j]), 4),
                       'next': [[dec(b), round(float(v), 4)] for v, b in zip(bv, bi)],
                       'pMargTop': round(float(pb[j, mi[0]]), 4)})  # conditional probability, within this branch, of the parallel head's best guess
    rows.append({'prompt': text, 'cover': round(cov, 4), 'par': round(par, 4), 'seq': round(seq, 4),
                 'parRaw': round(par * cov, 4), 'seqRaw': round(seq * cov, 4),
                 'marg': [[dec(b), round(float(v), 4)] for v, b in zip(mv, mi)], 'branches': a_rows})
    print(f'== {text}  top {K} branches cover {cov * 100:.1f}%')
    print(f'   conditioned on the top {K} branches: parallel head at most {par * 100:.1f}% correct (guessing {dec(mi[0])!r}), sequential module at most {seq * 100:.1f}%')
    for r in a_rows[:5]:
        print(f"   a = {r['a']!r} {r['p'] * 100:.1f}% → {[(w, round(p * 100, 1)) for w, p in r['next'][:3]]}")

# 2. Per-position statistics over a stretch of the WikiText-2 test set (each position sees only the preceding CTX tokens)
text = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0]
start = 2000
P, S, C, PR, SR = [], [], [], [], []
for n in range(NPOS):
    t = start + n * 7
    va, ia, pb, marg = branch(ids[t - CTX:t])
    par, seq, cov = bounds(va, pb, marg)
    P.append(par); S.append(seq); C.append(cov); PR.append(par * cov); SR.append(seq * cov)
    if n % 20 == 0:
        print('pos', n, round(par, 3), round(seq, 3), round(cov, 3), flush=True)
avg = lambda v: sum(v) / len(v)
print(f'WikiText-2, {NPOS} positions, conditioned on the top {K} branches: parallel head at most {avg(P) * 100:.1f}% correct on average, sequential module {avg(S) * 100:.1f}%, top {K} branches cover {avg(C) * 100:.1f}% on average')
json.dump({'model': 'Qwen/Qwen3-0.6B-Base', 'K': K, 'rows': rows,
           'wiki': {'positions': NPOS, 'ctx': CTX, 'par': round(avg(P), 4), 'seq': round(avg(S), 4), 'cover': round(avg(C), 4),
                    'parRaw': round(avg(PR), 4), 'seqRaw': round(avg(SR), 4)}},
          open(out, 'w'), ensure_ascii=False, indent=1)
