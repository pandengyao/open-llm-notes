# Numbers for the MambaScan interactive figure on the Mamba page (illustrative).
# For a single channel with state dimension N = 1, A = −1, B = 1, Mamba's selective SSM under zero-order hold (ZOH) discretization (Gu, Dao 2023, arXiv:2312.00752, Eq. 4, Theorem 1):
#   a_t = exp(−Δ_t),  B̄_t = 1 − a_t,  h_t = a_t h_{t−1} + (1 − a_t) x_t
# Unrolled as a matrix y = M x: M_ij = (1 − a_j) · Π_{s=j+1..i} a_s (j ≤ i). This is what Mamba-2 calls a "semiseparable matrix" / attention matrix with a decay mask (arXiv:2405.21060 §3, §5).
# 12 tokens: tokens 1, 4 and 8 are to be remembered (A, B, C), the rest are filler. Three Δ settings: fixed 0.1, fixed 2, selective (0.7 for tokens to remember, 0.005 for filler).
# Prints a summary of the last row (each token's weight in h_12) to cross-check the numbers computed live in the figure; also checks whether, with fixed Δ, every diagonal of M is constant (i.e. a convolution).
# Usage: python3 -I scripts/mamba/mamba_scan.py
import numpy as np

T = 12
CONTENT = [0, 3, 7]
opts = {
    'fixed Δ = 0.1': np.full(T, 0.1),
    'fixed Δ = 2': np.full(T, 2.0),
    'selective': np.array([0.7 if i in CONTENT else 0.005 for i in range(T)]),
}
for name, d in opts.items():
    a = np.exp(-d); b = 1 - a
    M = np.zeros((T, T))
    for i in range(T):
        for j in range(i + 1):
            M[i, j] = b[j] * np.prod(a[j + 1:i + 1])
    # the recurrence matches the matrix form
    h = 0.0; x = np.random.default_rng(0).normal(size=T); ys = []
    for t in range(T):
        h = a[t] * h + b[t] * x[t]; ys.append(h)
    assert np.allclose(M @ x, ys)
    w = M[-1]
    toeplitz = all(np.allclose(np.diag(M, -k), np.diag(M, -k)[0]) for k in range(T))
    print(f'{name}: three tokens to remember total {w[CONTENT].sum() * 100:.1f}%, filler total {(w.sum() - w[CONTENT].sum()) * 100:.1f}%, '
          f'A {w[0] * 100:.1f}%, B {w[3] * 100:.1f}%, C {w[7] * 100:.1f}%, last token {w[-1] * 100:.1f}%; constant diagonals (convolution): {toeplitz}')

print('\n== Nemotron 3 Ultra state (config: 48 mamba blocks, mamba_num_heads 256, mamba_head_dim 64, ssm_state_size 128)')
n = 48 * 256 * 64 * 128
print(f'  48 × 256 × 64 × 128 = {n:,} values, {n * 4 / 2**20:.0f} MiB in float32, independent of length')
per = 12 * 2 * 128 * 2 * 2
print(f'  12 attention layers, per token: 12 × 2 groups × 128 dims × K, V × 2 bytes = {per:,} bytes = {per / 1024:.0f} KiB; {per * 131072 / 2**30:.1f} GiB for 131,072 tokens')
