# Numbers for the two interactive figures on the Gated DeltaNet page.
# Update rule per GDN paper Eq. (10) (Yang, Kautz, Hatamizadeh 2024, arXiv:2412.06464 §3.1), S ∈ R^{d_v × d_k}, readout o = S q:
#   S_t = S_{t-1}(α_t (I − β_t k_t k_tᵀ)) + β_t v_t k_tᵀ  =  α_t S_{t-1} + β_t (v_t − α_t S_{t-1} k_t) k_tᵀ
# Linear attention (paper §2.1): S_t = S_{t-1} + v_t k_tᵀ.
#
# 1. DeltaWrite: a small d = 4 example with four writes, printing the relative error of reading back each key after every step. The figure recomputes the same numbers in the browser; this is a cross-check.
# 2. DeltaCapacity: d = 128, random unit keys and random values, n pairs written in sequence (α = β = 1);
#    afterwards each key is read once, relative error ‖S k_i − v_i‖ / ‖v_i‖, averaged over 16 random seeds and grouped by write order into at most 32 bins.
#    Results are written to src/components/widgets/DeltaCapacity.json.
# Usage: python3 -I scripts/gated-deltanet/delta_widgets.py
import json, pathlib
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]


def write(S, k, v, rule, alpha=1.0, beta=1.0):
    if rule == 'sum':
        return alpha * S + np.outer(v, k)
    return alpha * S + beta * np.outer(v - alpha * (S @ k), k)


def rel(S, k, v):
    return float(np.linalg.norm(S @ k - v) / np.linalg.norm(v))


print('== 1. DeltaWrite (d = 4)')
kA = np.array([1, 0, 0, 0.]); kB = np.array([0, 1, 0, 0.]); kC = np.array([.6, 0, .8, 0])
vA = np.array([.9, .3, -.5, .2]); vB = np.array([-.4, .8, .3, -.6]); vC = np.array([.6, -.5, .1, .6]); vA2 = np.array([.2, .6, -.6, .5])
seq = [('A', kA, vA), ('B', kB, vB), ('C', kC, vC), ('A', kA, vA2)]
print(f'  cos(k_A, k_C) = {kA @ kC:.2f}, cos(k_A, k_B) = {kA @ kB:.2f}')
for rule in ['sum', 'delta']:
    S = np.zeros((4, 4)); truth = {}
    for step, (name, k, v) in enumerate(seq):
        S = write(S, k, v, rule)
        truth[name] = (k, v)
        errs = ', '.join(f'{n} {rel(S, kk, vv) * 100:.0f}%' for n, (kk, vv) in truth.items())
        print(f'  {rule:5s} step {step + 1} (write {name}): {errs}')
# closed form: change in the readout under old key k after writing a single new pair (k', v')
S = np.outer(vA, kA)
for rule in ['sum', 'delta']:
    S1 = write(S, kC, vC, rule)
    got = S1 @ kA - S @ kA
    want = (kC @ kA) * (vC if rule == 'sum' else vC - S @ kC)
    print(f'  {rule}: change in old-key readout = cos × ({"v_new" if rule == "sum" else "v_new − old state prediction for the new key"}): {np.allclose(got, want)}')

print('\n== 2. DeltaCapacity (d = 128, random unit keys)')
d = 128
NS = [16, 64, 128, 256, 512]
SEEDS = 16
out = {'d': d, 'seeds': SEEDS, 'n': NS, 'sum': [], 'delta': []}
for n in NS:
    acc = {'sum': np.zeros(n), 'delta': np.zeros(n)}
    for s in range(SEEDS):
        r = np.random.default_rng(1000 + s)
        K = r.normal(size=(n, d)); K /= np.linalg.norm(K, axis=1, keepdims=True)
        V = r.normal(size=(n, d))
        for rule in acc:
            S = np.zeros((d, d))
            for j in range(n):
                S = write(S, K[j], V[j], rule)
            R = (S @ K.T).T
            acc[rule] += np.linalg.norm(R - V, axis=1) / np.linalg.norm(V, axis=1)
    for rule in acc:
        e = acc[rule] / SEEDS
        bins = min(32, n)
        seg = [float(x.mean()) for x in np.array_split(e, bins)]
        out[rule].append([round(x, 3) for x in seg])
        print(f'  n = {n:3d} {rule:5s}: mean {e.mean():.2f}, earliest written {seg[0]:.2f}, last written {e[-1]:.2f}, mean of last 1/8 {e[-n // 8:].mean():.2f}')

dst = ROOT / 'src/components/widgets/DeltaCapacity.json'
dst.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
print(f'\nwrote {dst.relative_to(ROOT)}')
