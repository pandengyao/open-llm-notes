#!/usr/bin/env python3
"""Mathematical facts for the NoPE page (numpy only, random weights, not a trained model):
1. Bidirectional attention without positional encoding: shuffle the input order and each token's output moves with it, with values unchanged (permutation equivariance). So the model cannot tell order.
   Causal attention does not have this property: shuffling the order changes the outputs.
2. Causal attention + identical inputs: every row averages the same values, so the outputs are identical; the mask alone cannot count how many tokens came before.
3. The construction in Theorem 1 of Kazemnejad et al. 2023 (arXiv:2305.19466): all keys identical, value 1 only on <bos> → position t outputs 1/t."""
import numpy as np

g = np.random.default_rng(0)
T, d = 8, 16
Wq, Wk, Wv = (g.standard_normal((d, d)) / np.sqrt(d) for _ in range(3))


def attn(X, causal):
    q, k, v = X @ Wq, X @ Wk, X @ Wv
    s = q @ k.T / np.sqrt(d)
    if causal:
        s = np.where(np.tril(np.ones((T, T), bool)), s, -np.inf)
    w = np.exp(s - s.max(1, keepdims=True))
    w /= w.sum(1, keepdims=True)
    return w @ v


X = g.standard_normal((T, d))
perm = g.permutation(T)
for causal in [False, True]:
    a, b = attn(X, causal)[perm], attn(X[perm], causal)
    print("1. %s: max difference between outputs after shuffling and the original outputs (in the same order) %.2e" % ("causal" if causal else "bidirectional", np.abs(a - b).max()))

same = np.tile(g.standard_normal(d), (T, 1))
o = attn(same, True)
print("2. causal + 8 identical inputs: max difference between row outputs %.2e" % np.abs(o - o[0]).max())

vals = np.array([1.0] + [0.0] * (T - 1))
out = [vals[: t + 1].mean() for t in range(T)]
print("3. construction from Theorem 1:", " ".join("%.4f" % x for x in out), "= 1/t")
