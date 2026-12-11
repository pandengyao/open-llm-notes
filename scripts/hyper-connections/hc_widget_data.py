# Data for the interactive figure on the residual-stream widening page (illustrative): 4 residual streams, 60 sublayers (the mHC paper's 27B model has 30 layers;
# counting attention and FFN separately gives 60 sublayers, which is how the x-axis of the paper's Fig. 3 is counted).
# One 4×4 mixing matrix H_res per sublayer, under three constraints:
#   free: unconstrained, H = I + δ·w wᵀ + σ·G (G standard normal, w fixed). Every layer amplifies a little more along the same direction (the w wᵀ term);
#         single-layer row sums fall between 0.99 and 1.33. Does not represent the specific matrices learned in the paper.
#         With only random perturbations and no consistent direction, the product does not necessarily grow; it blows up because each layer's deviation stacks in the same direction.
#   rowcol: only requires every row and column to sum to 1, negative entries allowed: H = I + P(δ·v vᵀ + σ·G)P, P = I − 11ᵀ/4 (projects row and column sums to 0),
#         v = (1, −1, 1, −1)/2 is the direction of "differences between streams". Row sums are always 1, but each layer amplifies by roughly 1+δ along v.
#   ds: doubly stochastic (mHC): H = Sinkhorn(exp(H̃)), H̃ = 3.6·I + 0.5·G (not far from the identity, so mixing is gradual), 20 iterations (t_max = 20 in paper §4.2).
# Outputs the three sets of matrices; the figure chains them layer by layer in the browser and reads two numbers:
#   the max absolute row sum (Amax Gain Magnitude from paper §3.1, the forward half)
#   the spectral norm: the maximum factor by which any input is amplified
# Usage: python3 -I hc_widget_data.py <output json>
import sys, json
import numpy as np

n, L, SEED = 4, 60, 7
r = np.random.default_rng(SEED)
I = np.eye(n)
P = I - np.ones((n, n)) / n

def sinkhorn(M, it=20):
    M = np.exp(M)
    for _ in range(it):
        M = M / M.sum(axis=1, keepdims=True)
        M = M / M.sum(axis=0, keepdims=True)
    return M

G = [r.normal(size=(n, n)) for _ in range(L)]
G2 = [r.normal(size=(n, n)) for _ in range(L)]
w = np.array([0.7, 0.5, 0.4, 0.3]); w /= np.linalg.norm(w)
v = np.array([1, -1, 1, -1]) / 2
free = [I + 0.12 * np.outer(w, w) + 0.04 * g for g in G]
rowcol = [I + P @ (0.13 * np.outer(v, v) + 0.04 * g) @ P for g in G]
ds = [sinkhorn(3.6 * I + 0.5 * g) for g in G2]

def report(name, Ms):
    C = I.copy(); out = []
    for l, M in enumerate(Ms, 1):
        C = M @ C          # sublayer l's mixing matrix multiplies on the left: x_l = H_l … H_1 x_0
        if l in (1, 10, 20, 30, 40, 50, 60):
            out.append(f'{l}: max row sum {np.abs(C.sum(1)).max():.3g}, spectral norm {np.linalg.norm(C, 2):.3g}')
    single = [np.abs(M.sum(1)).max() for M in Ms]
    print(f'{name}: single-layer max row sum {min(single):.3f}–{max(single):.3f}; smallest entry {min(M.min() for M in Ms):+.3f}')
    print('   ' + '; '.join(out))

for nm, Ms in (('unconstrained', free), ('row/column sums = 1 only', rowcol), ('doubly stochastic', ds)):
    report(nm, Ms)
# Keep 10 decimal places: rounding to only 5 would leave each rowcol matrix's row sums off by ~1e-5, an error that lies along the amplified direction,
# so after chaining 60 layers the row-sum reading would become 1.02, contradicting the claim that "row sums stay at 1". Display rounding is left to the figure.
json.dump({'n': n, 'L': L, 'seed': SEED,
           'free': [np.round(M, 10).tolist() for M in free],
           'rowcol': [np.round(M, 10).tolist() for M in rowcol],
           'ds': [np.round(M, 10).tolist() for M in ds]}, open(sys.argv[1], 'w'))
