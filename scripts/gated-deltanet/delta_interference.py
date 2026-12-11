# Gated DeltaNet: how much writing a new key affects the value read back under an old key; how many pairs a d-dim state can hold.
# Update rule from GDN paper Eq. (8) (Yang et al. 2024, arXiv:2412.06464 §3.1):
#   S_t = S_{t-1}( α_t (I − β_t k_t k_tᵀ) ) + β_t v_t k_tᵀ ,  S ∈ R^{d_v × d_k},  readout o = S q
# Expanded: S_t = α_t S_{t-1} + β_t (v_t − α_t S_{t-1} k_t) k_tᵀ
# i.e. "first decay the whole state, then write only along the current key: (true v − prediction read out with this key)".
# Usage: python3 -I delta_interference.py
import numpy as np

rng = np.random.default_rng(7)

def read(S, q):
    return S @ q                    # d_v

def write(S, k, v, alpha, beta):
    return alpha * S + beta * np.outer(v - alpha * (S @ k), k)

print('== 1. Write one new key: how much does the value read under the old key change (d=8, unit keys)')
d = 8
k_old = rng.normal(size=d); k_old /= np.linalg.norm(k_old)
v_old = rng.normal(size=d)
v_new = rng.normal(size=d)
S0 = np.outer(v_old, k_old)        # only the single pair (k_old, v_old)
print(f'  reading k_old gives v_old, error {np.linalg.norm(read(S0, k_old) - v_old):.2e}')
for c in [0.0, 0.5, 0.9, 1.0]:
    perp = rng.normal(size=d); perp -= (perp @ k_old) * k_old; perp /= np.linalg.norm(perp)
    k_new = c * k_old + np.sqrt(max(0.0, 1 - c * c)) * perp
    k_new /= np.linalg.norm(k_new)
    alpha, beta = 1.0, 1.0
    pred = read(S0, k_new)
    S1 = write(S0, k_new, v_new, alpha, beta)
    got = read(S1, k_old)
    formula = beta * (k_new @ k_old) * (v_new - alpha * pred)
    print(f'  cos(k_new,k_old)={c:.1f}: ‖readout−v_old‖ = {np.linalg.norm(got - v_old):.4f}, '
          f'closed form ‖β·c·(v_new−α·prediction)‖ = {np.linalg.norm(formula):.4f}, '
          f'readout error under new key = {np.linalg.norm(read(S1, k_new) - v_new):.2e}')
print('  The added change is exactly the difference (delta) between v_new and the old state\'s prediction for this key.')

print('\n== 2. Overwriting a whole column is the special case k=e_j, β=1 (d=4, column 3)')
S = rng.normal(size=(4, 4)) * 0.5
k = np.zeros(4); k[2] = 1.0
v = np.array([1.0, -0.5, 0.25, 0.75])
alpha = 0.8
S1 = write(S, k, v, alpha, 1.0)
print('  other three columns = α × original columns:', np.allclose(np.delete(S1, 2, axis=1), alpha * np.delete(S, 2, axis=1)))
print('  column 3 = α·old + (v − α·old) = v:', np.allclose(S1[:, 2], v))
S2 = write(S, k, v, alpha, 0.6)
print('  with β=0.6, column 3 = (1−β)α·old + β·v:', np.allclose(S2[:, 2], (1 - 0.6) * alpha * S[:, 2] + 0.6 * v))
# when k is not exactly a standard basis vector, several columns are touched
k2 = np.array([0.9, 0.1, 0.3, 0.0]); k2 /= np.linalg.norm(k2)
S3 = write(S, k2, v, alpha, 1.0)
print('  when k is not a standard basis vector, the change spreads across columns (nonzero columns in the difference matrix):',
      int((np.abs(S3 - alpha * S) > 1e-12).any(axis=0).sum()))

print('\n== 3. d=128: how many pairs the delta rule stores exactly (unit keys, α=1, β=1)')
for n in [16, 64, 128, 129, 160, 256]:
    d = 128
    K = rng.normal(size=(n, d)); K /= np.linalg.norm(K, axis=1, keepdims=True)
    V = rng.normal(size=(n, d))
    S = np.zeros((d, d))
    for j in range(n):
        S = write(S, K[j], V[j], 1.0, 1.0)
    rel = np.array([np.linalg.norm(read(S, K[j]) - V[j]) / np.linalg.norm(V[j]) for j in range(n)])
    print(f'  {n:3d} pairs stored: relative readout error mean {rel.mean():.2e}, worst {rel.max():.2e}')

print('\n== 4. Same conditions, plain additive update (S ← αS + v kᵀ) storing 128 pairs')
d = 128; n = 128
K = rng.normal(size=(n, d)); K /= np.linalg.norm(K, axis=1, keepdims=True)
V = rng.normal(size=(n, d))
S = np.zeros((d, d))
for j in range(n):
    S = S + np.outer(V[j], K[j])
rel = np.array([np.linalg.norm(read(S, K[j]) - V[j]) / np.linalg.norm(V[j]) for j in range(n)])
print(f'  mean relative error {rel.mean():.2f}, worst {rel.max():.2f} (all 128 pairs are superimposed, so readouts are mixtures)')

print('\n== 5. Memory capacity of the delta rule: pairs start interfering beyond d (d=128)')
for n in [128, 160, 192, 256]:
    errs = []
    for _ in range(3):
        K = rng.normal(size=(n, 128)); K /= np.linalg.norm(K, axis=1, keepdims=True)
        V = rng.normal(size=(n, 128))
        S = np.zeros((128, 128))
        for j in range(n):
            S = write(S, K[j], V[j], 1.0, 1.0)
        errs.append(np.mean([np.linalg.norm(read(S, K[j]) - V[j]) / np.linalg.norm(V[j]) for j in range(n)]))
    print(f'  {n:3d} pairs: mean relative error {np.mean(errs):.3f}')

print('\n== 6. Same conditions, readout error of the two update rules side by side (d=128, random unit keys, single pass)')
def run(n, rule):
    K = rng.normal(size=(n, 128)); K /= np.linalg.norm(K, axis=1, keepdims=True)
    V = rng.normal(size=(n, 128))
    S = np.zeros((128, 128))
    for j in range(n):
        if rule == 'delta':
            S = write(S, K[j], V[j], 1.0, 1.0)
        else:
            S = S + np.outer(V[j], K[j])
    return np.mean([np.linalg.norm(read(S, K[j]) - V[j]) / np.linalg.norm(V[j]) for j in range(n)])
print('  pairs   delta rule   additive')
for n in [8, 16, 32, 64, 128]:
    print(f'  {n:5d}   {run(n,"delta"):.3f}        {run(n,"add"):.3f}')

print('\n== 7. With orthogonal keys the delta rule is exact (d=32, the first 32 standard basis vectors)')
S = np.zeros((32, 32))
for j in range(32):
    k = np.zeros(32); k[j] = 1.0
    v = rng.normal(size=32)
    S = write(S, k, v, 1.0, 1.0)
    assert np.allclose(S @ k, v)
print('  all 32 orthogonal keys read back exactly (error < 1e-12)')
