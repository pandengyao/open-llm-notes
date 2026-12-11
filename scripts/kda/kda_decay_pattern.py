# Numbers for the KdaDecay interactive figure on the KDA page (illustrative, with constant gates).
# KDA (Kimi Linear paper, arXiv:2510.26692, §3 Eq. 1) replaces Gated DeltaNet's scalar gate α_t with a vector gate Diag(α_t), one retention rate per key dimension.
# Looking only at the decay half (dropping the delta term): the weight a query at time t gives to token i written Δ steps earlier is
#   Σ_j q_j k_ij · Π_{s=i+1..t} α_{s,j}
# With constant gates α_j, a write to dimension j retains α_j^Δ after Δ steps. Assuming the q·k product falls only on the two chosen dimensions, half on each,
# the weight-vs-distance curve is the average of α_j^Δ over those two dimensions. A GDN head has a single α, so all dimensions share one curve.
# Prints, for three choices of "which two dimensions", the half-life distance (where the weight drops to half its value at distance 0) and how much remains 32 steps back, to cross-check the numbers computed live in the figure.
# Usage: python3 -I scripts/kda/kda_decay_pattern.py
import numpy as np

KDA = np.array([0.5, 0.7, 0.82, 0.9, 0.95, 0.98, 0.993, 0.999])
GDN = np.full(8, 0.9)
PICKS = {'fastest two dims': [0, 1], 'middle two dims': [3, 4], 'slowest two dims': [6, 7]}


def curve(alpha, dims, dt):
    return float(np.mean(alpha[dims] ** dt))


def half(alpha, dims):
    lo, hi = 0.0, 1e5
    for _ in range(200):
        mid = (lo + hi) / 2
        if curve(alpha, dims, mid) > 0.5:
            lo = mid
        else:
            hi = mid
    return lo


for name, alpha in [('GDN (one gate of 0.9 per head)', GDN), ('KDA (one gate per dim)', KDA)]:
    print(f'== {name}')
    for label, dims in PICKS.items():
        print(f'  {label}: half-life {half(alpha, dims):.1f} steps, {curve(alpha, dims, 32) * 100:.1f}% left 32 steps back, '
              f'{curve(alpha, dims, 63) * 100:.1f}% left 63 steps back')

print('\n== state size (independent of length, float32)')
for name, layers, heads in [('Kimi K3.1 Pro', 69, 96), ('GLM-5.3-Flash', 34, 64)]:
    n = layers * heads * 128 * 128
    print(f'  {name}: {layers} layers × {heads} heads × 128 × 128 = {n:,} values = {n * 4 / 2**20:.0f} MiB')
print('  gate overhead: GDN has 1 α per token per head, KDA has 128; the state size is the same for both.')
