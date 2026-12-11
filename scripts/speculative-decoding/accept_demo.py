"""Values for the speculative decoding page's interactive figure (illustrative distributions).

At one position, the large (target) model's distribution p and the draft model's distribution q are hand-written illustrative data (already adjusted to the same temperature).
Three ways of handling the draft token, and the resulting output-token distribution of each:
  A. use the draft as is: output ~ q
  B. the draft and the large model each sample independently, accept only if they match, otherwise use the large model's sample: output ~ p, but the draft is accepted with probability only Σ p·q
  C. speculative sampling (Leviathan et al. 2022 §2.3; Chen et al. 2023 "modified rejection sampling"):
     accept the draft with probability min(1, p/q), and on rejection resample from norm(max(0, p − q)): output ~ p, acceptance probability α = Σ min(p, q)
Also verified by Monte Carlo sampling, and computes the tokens per round and speedup given by Leviathan Eq. (1) and Theorem 3.8.

Run: python3 -I scripts/speculative-decoding/accept_demo.py
"""
import random

words = ['好', '热', '冷', '不错', '糟']
p = [0.45, 0.25, 0.15, 0.10, 0.05]
q = [0.70, 0.10, 0.05, 0.10, 0.05]


def fmt(v):
    return '[' + ', '.join(f'{x:.3f}' for x in v) + ']'


alpha = sum(min(a, b) for a, b in zip(p, q))
res = [max(0.0, a - b) for a, b in zip(p, q)]
z = sum(res)
res = [r / z for r in res]
outC = [min(a, b) + (1 - alpha) * r for a, b, r in zip(p, q, res)]
pq = sum(a * b for a, b in zip(p, q))
print('p =', fmt(p))
print('q =', fmt(q))
print(f'A use draft as is: output = q, acceptance 100%, total variation distance = {sum(abs(a - b) for a, b in zip(p, q)) / 2:.3f}')
print(f'B sample both, accept on match: output = p, acceptance Σpq = {pq:.4f}')
print(f'C speculative sampling: acceptance α = Σmin(p,q) = {alpha:.4f}')
print('  directly accepted part min(p,q) =', fmt([min(a, b) for a, b in zip(p, q)]))
print('  resampling distribution norm(max(0,p-q)) =', fmt(res))
print('  output distribution =', fmt(outC), ' max difference from p =', max(abs(a - b) for a, b in zip(outC, p)))

rng = random.Random(0)
N = 200000
cnt = [0] * 5
acc = 0
for _ in range(N):
    x = rng.choices(range(5), q)[0]
    if rng.random() < min(1.0, p[x] / q[x]):
        cnt[x] += 1
        acc += 1
    else:
        cnt[rng.choices(range(5), res)[0]] += 1
print(f'  Monte Carlo, {N} trials: output frequencies {fmt([c / N for c in cnt])}, acceptance {acc / N:.4f}')

print('\ntokens per large-model forward pass E = (1 − α^(γ+1)) / (1 − α) (Leviathan Eq. 1, assuming i.i.d. acceptance across positions)')
print('speedup = (1 − α^(γ+1)) / ((1 − α)(γc + 1)) (Theorem 3.8; c = time of one draft step / time of one large-model step)')
# Consistent with SpecGamma.svelte: c is fixed at 0.05 for illustration, α takes the three measured values from paper Table 3, γ = 1..12.
# The actual c depends on the draft model: paper Appendix A.3 Table 4 estimates c with a profiler as T5-small 0.02, T5-base 0.04, T5-large 0.11.
G = 12
for c in (0.05,):
    for a in (0.53, 0.75, 0.88):
        row = []
        es = []
        for g in range(1, G + 1):
            e = (1 - a ** (g + 1)) / (1 - a)
            es.append(e)
            row.append(e / (g * c + 1))
        best = max(range(G), key=lambda i: row[i])
        print(f'  c = {c}, α = {a}: speedup γ=1..{G} = ' + ' '.join(f'{x:.2f}' for x in row) + f'; best γ = {best + 1}, {row[best]:.2f}x')
        print(f'      tokens per round E γ=1..{G} = ' + ' '.join(f'{x:.2f}' for x in es))
