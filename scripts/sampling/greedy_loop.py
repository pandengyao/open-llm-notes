# Why greedy decoding goes in circles: Qwen3-0.6B-Base generates N tokens from each of several prompts, comparing greedy decoding with sampling.
# Two things are measured:
#   1. Repetition rate: among the N generated tokens, the fraction whose trailing 4-gram has appeared earlier (denominator is all N tokens; higher means more looping)
#   2. In the greedy output, the model's mean probability for the same sentence on its 1st, 2nd, 3rd, ... occurrence (as in Holtzman et al. 2019, Fig. 4)
# Sampling uses the non-thinking-mode settings recommended in the Qwen3 model card: temperature 0.7, top-p 0.8, top-k 20; SEEDS draws per prompt.
# Usage: python3 -I greedy_loop.py <model dir> <output json>
# Dependencies: torch, transformers. float32, runs on CPU.
import json
import sys

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

md, out = sys.argv[1], sys.argv[2]
N, SEEDS = 160, 3
PROMPTS = ['我昨天在书店买了一本', '人工智能的发展', 'The history of the city', '从前有一座山，山上有一座庙。']
tok = AutoTokenizer.from_pretrained(md)
m = AutoModelForCausalLM.from_pretrained(md, dtype=torch.float32).eval()


def rep4(t):
    # token i counts as a repeat if the 4-gram ending at it has appeared earlier
    seen, hit = set(), 0
    for i in range(3, len(t)):
        g = tuple(t[i - 3:i + 1])
        if g in seen:
            hit += 1
        seen.add(g)
    return hit / max(1, len(t))


@torch.no_grad()
def gen(ids, **kw):
    o = m.generate(ids, max_new_tokens=N, min_new_tokens=N, pad_token_id=tok.eos_token_id, **kw)
    return o[0, ids.shape[1]:].tolist()


@torch.no_grad()
def token_probs(ids, new):
    full = torch.tensor([ids[0].tolist() + new])
    p = torch.softmax(m(full).logits[0].double(), -1)
    L = ids.shape[1]
    return [float(p[L - 1 + i, t]) for i, t in enumerate(new)]


def find_cycle(t):
    # find the loop at the end of the greedy output: search for the shortest period c such that the last 3c tokens repeat with period c
    for c in range(2, len(t) // 3):
        tail = t[-3 * c:]
        if all(tail[i] == tail[i + c] for i in range(2 * c)):
            # extend backward to find where the loop first starts
            s = len(t) - 3 * c
            while s > 0 and t[s - 1] == t[s - 1 + c]:
                s -= 1
            return s, c
    return None


res = []
for text in PROMPTS:
    ids = tok(text, return_tensors='pt').input_ids
    g = gen(ids, do_sample=False)
    pg = token_probs(ids, g)
    cyc = find_cycle(g)
    loops = []
    if cyc:
        s, c = cyc
        k = 0
        while s + (k + 1) * c <= len(g):
            seg = pg[s + k * c: s + (k + 1) * c]
            loops.append(round(sum(seg) / len(seg), 4))
            k += 1
    samples = []
    for sd in range(SEEDS):
        torch.manual_seed(sd)
        t = gen(ids, do_sample=True, temperature=0.7, top_p=0.8, top_k=20)
        samples.append({'seed': sd, 'text': tok.decode(t), 'ids': t, 'rep4': round(rep4(t), 4)})
    row = {'prompt': text, 'greedy': {'text': tok.decode(g), 'ids': g, 'tokens': [tok.decode([x]) for x in g], 'rep4': round(rep4(g), 4),
                                      'cycle': cyc, 'loopMeanP': loops},
           'sampled': samples}
    res.append(row)
    print('==', text)
    print('  greedy 4-gram repetition rate %.1f%%, loop %s, mean probability per cycle %s' % (rep4(g) * 100, cyc, loops))
    print('  greedy:', repr(tok.decode(g)[:300]))
    for s_ in samples:
        print('  sampled seed %d repetition rate %.1f%%: %r' % (s_['seed'], s_['rep4'] * 100, s_['text'][:120]))
json.dump({'model': 'Qwen/Qwen3-0.6B-Base', 'newTokens': N, 'sampling': {'temperature': 0.7, 'top_p': 0.8, 'top_k': 20}, 'rows': res},
          open(out, 'w'), ensure_ascii=False, indent=1)
