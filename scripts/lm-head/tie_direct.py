# One consequence of sharing the input table and output head (tie_word_embeddings): if the layers in between did nothing, the model would predict "repeat the previous token".
# For Qwen3-0.6B-Base (input table and output head are the same tensor), compare two paths:
#   skip all layers: h = final RMSNorm(e_x), logits = E · h (e_x is token x's input vector, E is the same table)
#   full model: input the single token x, run all 28 layers, and see which next token it predicts
# Statistics are over tokens that occur in the WikiText-2 test set; additionally exports the top 5 for a few tokens for the interactive figure.
# Usage: python3 -I tie_direct.py <model dir> <test.parquet> <output json>
# Dependencies: torch, transformers, pandas (same as scripts/gqa/).
import json
import sys

import pandas as pd
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

md, dp, out = sys.argv[1], sys.argv[2], sys.argv[3]
tok = AutoTokenizer.from_pretrained(md)
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32).eval()
E = m.model.embed_tokens.weight.data
assert m.lm_head.weight.data_ptr() == E.data_ptr(), 'input table and output head are not the same tensor'
norm = m.model.norm

text = '\n'.join(t for t in pd.read_parquet(dp)['text'].tolist() if t.strip())
ids = tok(text, return_tensors='pt').input_ids[0]
uniq = torch.unique(ids)
print('WikiText-2 test set tokens', len(ids), 'distinct tokens', len(uniq))
# how common "the next token equals this one" is in real text
print('fraction of immediately repeated tokens in real text %.2f%%' % ((ids[1:] == ids[:-1]).float().mean() * 100))


@torch.no_grad()
def direct(x):  # x: [n] token ids → [n, V] logits
    return norm(E[x]) @ E.T


@torch.no_grad()
def full(x):  # feed each token on its own and take the logits for the next position
    return m(x[:, None]).logits[:, -1]


def stats(fn, name):
    top1_self, p_self, miss = 0, 0.0, []
    for i in range(0, len(uniq), 256):
        x = uniq[i:i + 256]
        lg = fn(x)
        s = lg.gather(1, x[:, None])
        rank = (lg > s).sum(1)  # how many tokens score higher than x itself
        top1_self += (rank == 0).sum().item()
        for j in torch.nonzero(rank > 0).flatten().tolist():  # tokens that don't rank themselves first: record the token and the one ranked first
            miss.append([tok.decode([int(x[j])]), int(rank[j]) + 1, tok.decode([int(lg[j].argmax())])])
        p_self += torch.softmax(lg, -1).gather(1, x[:, None]).sum().item()
    n = len(uniq)
    print(f'{name}: ranks itself first {top1_self} / {n} ({top1_self / n * 100:.2f}%), mean probability on itself {p_self / n * 100:.2f}%')
    if len(miss) <= 20:
        print(f'  not ranked first: {miss}')
    return top1_self / n, p_self / n, top1_self, miss


sd = stats(direct, 'skip layers')
sf = stats(full, 'full model')

# a few tokens for the interactive figure: several common Chinese and English words
words = ['书', '北京', '我们', '猫', '学习', ' the', ' of', ' United', ' Harry', ' New']
rows = []
for w in words:
    t = tok(w, add_special_tokens=False).input_ids
    assert len(t) == 1, (w, t)
    x = torch.tensor(t)
    row = {'w': w, 'id': t[0]}
    for key, fn in (('direct', direct), ('full', full)):
        lg = fn(x)[0]
        p = torch.softmax(lg, -1)
        top = torch.topk(p, 5)
        rank = int((lg > lg[t[0]]).sum())
        row[key] = {'top': [[tok.decode([int(i)]), round(float(v), 4)] for v, i in zip(top.values, top.indices)],
                    'selfRank': rank + 1, 'selfP': round(float(p[t[0]]), 4)}
    rows.append(row)
    print(w, '| skip layers', row['direct']['top'][:3], 'self rank', row['direct']['selfRank'],
          '| full model', row['full']['top'][:3], 'self rank', row['full']['selfRank'])

# the ratio may round to 1, so the success count is stored separately and the UI shows "count / n", so rounding does not hide the exceptions
json.dump({'n': len(uniq), 'direct': {'top1Self': round(sd[0], 4), 'top1SelfCount': sd[2], 'pSelf': round(sd[1], 4), 'miss': sd[3]},
           'full': {'top1Self': round(sf[0], 4), 'top1SelfCount': sf[2], 'pSelf': round(sf[1], 4)},
           'repeatRate': round(float((ids[1:] == ids[:-1]).float().mean()), 4), 'rows': rows},
          open(out, 'w'), ensure_ascii=False, indent=1)
