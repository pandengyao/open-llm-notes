# Using the same algorithm as SamplingKnobs.svelte, computes the numbers quoted in the sampling page text (each setting of temperature, top-k, top-p, min-p).
# Usage: python3 -I knobs_numbers.py <sampling-knobs.json>
import json
import math
import sys

d = json.load(open(sys.argv[1], encoding='utf-8'))
TOP, BIN, V = d['top'], d['bin'], d['vocab']


def items(c):
    it = [(l, 1, i) for i, (w, l) in enumerate(c['topTokens'])]
    r = TOP
    for b, n in c['hist']:
        it.append(((b + 0.5) * BIN, n, r))
        r += n
    return it


def probs(it, T):
    if T == 0:
        return [1.0] + [0.0] * (len(it) - 1)
    m = it[0][0] / T
    e = [math.exp(l / T - m) for l, _, _ in it]
    z = sum(x * c for x, (_, c, _) in zip(e, it))
    return [x / z for x in e]


def keep(it, p, mode, v):
    if mode == 'temp':
        return [c for _, c, _ in it]
    if mode == 'topk':
        out, left = [], v
        for _, c, _ in it:
            k = min(c, max(0, left)); left -= k; out.append(k)
        return out
    if mode == 'topp':
        out, cum = [], 0.0
        for (_, c, _), pk in zip(it, p):
            if cum >= v - 1e-12:
                out.append(0); continue
            need = min(c, max(1, math.ceil((v - cum) / pk - 1e-9)))
            cum += need * pk; out.append(need)
        return out
    th = v * p[0]
    return [c if pk >= th else 0 for (_, c, _), pk in zip(it, p)]


for c in d['ctx']:
    it = items(c)
    print('==', c['text'])
    for mode, vals in (('temp', [0.3, 0.6, 1, 1.3, 2]), ('topk', [10, 20, 50]), ('topp', [0.5, 0.8, 0.9, 0.95]), ('minp', [0.05, 0.1, 0.2])):
        for v in vals:
            p = probs(it, v if mode == 'temp' else 1)
            k = keep(it, p, mode, v)
            z = sum(kk * pk for kk, pk in zip(k, p))
            tail = sum(kk * pk for kk, pk, (_, _, i) in zip(k, p, it) if i >= TOP) / z
            print(f'  {mode} {v}: top-1 {p[0] / z * 100:.1f}%  keeps {sum(k):,} (originally {z * 100:.1f}% in total)  rank 300+ total {tail * 100:.2f}%')

# divide by temperature first, then truncate (the order used by Hugging Face transformers): how much top-p and min-p each keep at high temperature
print('== temperature first, then truncation')
for c in d['ctx']:
    it = items(c)
    for T in (1, 1.5, 2, 3):
        p = probs(it, T)
        for mode, v in (('topp', 0.9), ('minp', 0.1)):
            k = keep(it, p, mode, v)
            z = sum(kk * pk for kk, pk in zip(k, p))
            tail = sum(kk * pk for kk, pk, (_, _, i) in zip(k, p, it) if i >= TOP) / z
            print(f"  {c['text']} T={T} {mode} {v}: keeps {sum(k):,}, rank 300+ total {tail * 100:.1f}%")
