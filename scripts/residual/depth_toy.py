# Data for the residual page's interactive figure: what a signal looks like after passing through L layers of a randomly initialized, untrained deep network (illustrative).
# Two ways of stacking, width d = 48, He-initialized weights (variance 2/d), no biases:
#   plain stack: h ← RMSNorm(W · ReLU(h))        each layer replaces the whole vector; every layer normalizes, so values neither vanish nor explode
#   residual:    h ← h + s · W2 · ReLU(W1 · RMSNorm(h))   each layer only adds an update to the trunk (Pre-Norm); s = 0.15 keeps the initial updates small
# The two inputs A and B have cosine 0 (orthogonal). Three quantities are measured:
#   whether the output still resembles its own input: cos(out_A, in_A)
#   whether the outputs of two different inputs can still be told apart: cos(out_A, out_B) (closer to 1 means harder to tell apart)
#   the RMS of the output
# Each depth uses the first L layers of the same set of weights, so dragging the depth slider deepens the same network. Results are medians over 32 sets of random weights; the output vectors of the first set are saved separately for plotting.
# Usage: python3 -I depth_toy.py <output json>
import sys, json
import numpy as np

d, S, SEEDS = 48, 0.15, 32
stops = [1, 2, 4, 8, 16, 32, 64, 128]
LMAX = stops[-1]
rng0 = np.random.default_rng(2016)
a = rng0.normal(size=d); b = rng0.normal(size=d)
b -= a * (a @ b) / (a @ a)                     # make A and B orthogonal
rmsn = lambda v: v / np.sqrt(np.mean(v * v))
a, b = rmsn(a), rmsn(b)
relu = lambda v: np.maximum(v, 0)
cos = lambda u, v: float(u @ v / np.linalg.norm(u) / np.linalg.norm(v))

def run(seed):
    r = np.random.default_rng(seed)
    Wp = [r.normal(scale=np.sqrt(2 / d), size=(d, d)) for _ in range(LMAX)]
    W1 = [r.normal(scale=np.sqrt(2 / d), size=(d, d)) for _ in range(LMAX)]
    W2 = [r.normal(scale=np.sqrt(1 / d), size=(d, d)) for _ in range(LMAX)]
    out = {'plain': {}, 'res': {}}
    hp = [a.copy(), b.copy()]; hr = [a.copy(), b.copy()]
    for l in range(1, LMAX + 1):
        hp = [rmsn(Wp[l - 1] @ relu(h)) for h in hp]
        hr = [h + S * (W2[l - 1] @ relu(W1[l - 1] @ rmsn(h))) for h in hr]
        if l in stops:
            for k, hh in (('plain', hp), ('res', hr)):
                out[k][l] = {'self': cos(hh[0], a), 'pair': cos(hh[0], hh[1]), 'rms': float(np.sqrt(np.mean(hh[0] ** 2))),
                             'A': [round(float(x), 3) for x in hh[0]], 'B': [round(float(x), 3) for x in hh[1]]}
    return out

runs = [run(s) for s in range(SEEDS)]
res = {'d': d, 's': S, 'stops': stops, 'A': [round(float(x), 3) for x in a], 'B': [round(float(x), 3) for x in b], 'modes': {}}
print('L     plain: cos(out,in)  cos(A,B)  rms   |  residual: cos(out,in)  cos(A,B)  rms')
for k in ('plain', 'res'):
    res['modes'][k] = []
    for L in stops:
        med = {q: float(np.median([rr[k][L][q] for rr in runs])) for q in ('self', 'pair', 'rms')}
        ex = runs[0][k][L]
        res['modes'][k].append({'L': L, **{q: round(v, 3) for q, v in med.items()},
                                'ex_self': round(ex['self'], 3), 'ex_pair': round(ex['pair'], 3), 'outA': ex['A'], 'outB': ex['B']})
for i, L in enumerate(stops):
    p, q = res['modes']['plain'][i], res['modes']['res'][i]
    print(f"{L:3d}          {p['self']:+.3f}       {p['pair']:+.3f}    {p['rms']:.2f}  |            {q['self']:+.3f}       {q['pair']:+.3f}    {q['rms']:.2f}")
json.dump(res, open(sys.argv[1], 'w'), ensure_ascii=False)
