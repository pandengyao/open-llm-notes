# Illustrative distribution for the sampling page's interactive figure (SamplingKnobs.svelte): 10 candidate tokens + 1000 long-tail tokens.
# Computes the numbers hard-coded in the caption and readouts (probabilities of "小说" and of the long tail at temperature 1, and how many tokens survive under several settings).
# Usage: python3 -I demo_dist.py
import math
logits = [3.0, 2.6, 2.0, 1.6, 1.2, 0.9, 0.7, 0.5, 0.3, 0.1]
TAIL, TL = 1000, -4.0

def dist(T):
    e = [math.exp(l / T) for l in logits]
    te = math.exp(TL / T)
    z = sum(e) + TAIL * te
    return [x / z for x in e], te / z

for T in (0.3, 0.6, 1.0, 1.3, 2.0):
    p, t = dist(T)
    print(f'T={T}: 小说 (top candidate) {p[0]*100:.1f}%  long tail total {TAIL*t*100:.1f}%')
p, t = dist(1.0)
for P in (0.5, 0.8, 0.9, 0.95):
    c, n = 0, 0
    for x in p:
        if c >= P: break
        c += x; n += 1
    extra = 0 if c >= P else math.ceil((P - c) / t)
    print(f'top-p {P}: keeps {n} candidates + {extra} long-tail tokens')
for m in (0.05, 0.1, 0.2):
    th = m * p[0]
    print(f'min-p {m}: threshold {th*100:.2f}%, keeps {sum(x >= th for x in p) + (TAIL if t >= th else 0)}')
