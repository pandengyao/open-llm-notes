#!/usr/bin/env python3
"""Numbers for the RoPE page:
1. Numerical check: after rotating q by mθ and k by nθ, the inner product depends only on m − n (random vectors, 128 dims); additive positional encoding does not have this property.
2. Rotation speed and wavelength of each dimension pair: θ_i = base^(−2i/d), wavelength λ_i = 2π / θ_i (how many positions one full rotation takes).
   Lists the fastest and slowest pairs for Qwen3-0.6B (base 1e6, all 128 dims per head rotated) and DeepSeek-V3 (base 1e4, a separate 64 dims), and
   how many pairs don't complete one rotation within the given training length.
numpy only."""
import numpy as np

def rope(x, pos, base):
    d = x.shape[-1]
    th = base ** (-np.arange(0, d, 2) / d)
    a = pos * th
    x1, x2 = x[0::2], x[1::2]
    out = np.empty_like(x)
    out[0::2] = x1 * np.cos(a) - x2 * np.sin(a)
    out[1::2] = x1 * np.sin(a) + x2 * np.cos(a)
    return out

g = np.random.default_rng(0)
q, k = g.standard_normal(128), g.standard_normal(128)
print("1. Two positions 5 apart, shifted together:")
for m in [5, 105, 10005]:
    print("   RoPE      q@%d k@%d  inner product %.6f" % (m, m - 5, rope(q, m, 1e4) @ rope(k, m - 5, 1e4)))
P = g.standard_normal((20000, 128)) * 0.5
for m in [5, 105, 10005]:
    print("   additive  q@%d k@%d  inner product %.6f" % (m, m - 5, (q + P[m]) @ (k + P[m - 5])))

print("2. Wavelength of each dimension pair (positions per full rotation):")
for name, base, d, L in [("Qwen3-0.6B", 1e6, 128, 32768), ("DeepSeek-V3 RoPE part", 1e4, 64, 4096), ("RoFormer original setting", 1e4, 128, 512)]:
    i = np.arange(d // 2)
    lam = 2 * np.pi * base ** (2 * i / d)
    print("   %s: base %g, %d dims = %d pairs; fastest pair wavelength %.2f, slowest %.0f; within training length %d, %d pairs don't complete a full rotation" % (
        name, base, d, d // 2, lam[0], lam[-1], L, int((lam > L).sum())))
