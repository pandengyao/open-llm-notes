# Widening the residual stream: how much the signal is amplified after chaining the mixing matrices.
# Based on the mHC paper (DeepSeek-AI, arXiv:2512.24880):
#   §4.1 Eq. (6): constrain the mixing matrix to be doubly stochastic (entries ≥ 0, every row and column sums to 1);
#         Property 1: spectral norm ≤ 1 (non-expansive); Property 2: the product of doubly stochastic matrices is doubly stochastic.
#   §5.2 and Fig. 3(b): for unconstrained HC on a 27B model, the composite mapping's Amax Gain Magnitude (max absolute row sum) peaks near 3000;
#         for mHC, Fig. 7(b) peaks at about 1.6 (deviation from running only 20 Sinkhorn iterations).
#   We reproduce the same metric: multiply L matrices together and take the max absolute row sum.
# Usage: python3 -I gain_growth.py
import numpy as np

rng = np.random.default_rng(11)

def amax_gain(M):
    return float(np.abs(M.sum(axis=1)).max())

def sinkhorn(W, iters=20):
    P = np.exp(W - W.max())
    for _ in range(iters):
        P = P / P.sum(axis=1, keepdims=True)
        P = P / P.sum(axis=0, keepdims=True)
    return P

n = 4
layers = [8, 16, 32, 48, 64, 96]

print('== Amax gain of a single matrix (4×4)')
print('  arbitrary init (standard normal × 0.5):', round(amax_gain(rng.normal(size=(n, n)) * 0.5), 3))
print('  every matrix biased toward "amplify a little" (identity + 0.05×random):')
M = np.eye(n) + 0.05 * rng.normal(size=(n, n))
print('    single-matrix gain =', round(amax_gain(M), 3), '; product over 64 layers =', f'{amax_gain(np.linalg.matrix_power(M, 64)):.2e}')
N = np.array([[2., -1.], [-1., 2.]])
print('  rows and columns sum to 1 but with negative entries: spectral norm of [[2,−1],[−1,2]] is', f'{np.linalg.norm(N, 2):.0f}',
      ', spectral norm of its L-th power is', f'{np.linalg.norm(np.linalg.matrix_power(N, 2), 2):.0f}', '(L=2)',
      f'{np.linalg.norm(np.linalg.matrix_power(N, 8), 2):.3g}', '(L=8)',
      '(eigenvalues are 3 and 1, so it is 3^L; in Amax gain the positive and negative entries cancel, so this example looks only at the spectral norm)')

print('\n== chained learned mixing matrices: HC (unconstrained) vs mHC (Sinkhorn projection onto doubly stochastic matrices)')
print('  layers    HC Amax gain        mHC Amax gain')
for L in layers:
    g_hc, g_mhc = [], []
    for _ in range(20):
        # use a fresh matrix for every factor (the paper's composite mapping is the product of one matrix per layer)
        Mh = np.eye(n); Mm = np.eye(n)
        for _ in range(L):
            W = rng.normal(size=(n, n)) * 0.35
            Mh = Mh @ (np.eye(n) + W)
            Mm = Mm @ sinkhorn(W)
        g_hc.append(amax_gain(Mh)); g_mhc.append(amax_gain(Mm))
    print(f'  {L:6d}    {np.mean(g_hc):12.3g}        {np.mean(g_mhc):.3f}')

print('\n  Note: the HC matrices here are "identity + 0.35×random" and do not represent the specific matrices learned in the paper;')
print('  the paper measured a peak of ≈3000 on a 27B model (Fig. 3b), and ≈1.6 for mHC (Fig. 7b, deviation from 20 Sinkhorn iterations).')
print('  The point here is only the qualitative difference in one thing: whether the product keeps growing as more factors are chained.')

print('\n== Sinkhorn iterations vs. deviation (4×4, essentially converged after 20)')
W = rng.normal(size=(n, n))
for it in [1, 2, 5, 10, 20]:
    P = sinkhorn(W, it)
    print(f'  {it:2d} iterations: max row-sum deviation {np.abs(P.sum(axis=1) - 1).max():.2e}, column sum {np.abs(P.sum(axis=0) - 1).max():.2e}, '
          f'spectral norm {np.linalg.norm(P, 2):.4f}')

print('\n== extreme doubly stochastic case (n=4): all entries 1/4 -- every stream reads the average of all four')
P = np.full((n, n), 1 / 4)
print('  gain =', amax_gain(P), ', still', f'{amax_gain(np.linalg.matrix_power(P, 96)):.3f}', 'after chaining 96 layers (converges to the same average)')
