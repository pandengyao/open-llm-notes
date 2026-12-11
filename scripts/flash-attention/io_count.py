"""Values for the FlashIo interactive figure on the FlashAttention page: for one head and one forward pass, how many values are read/written to HBM, counting leading terms.

Measurement basis (BF16, 2 bytes per value; m and ℓ statistics, masks, and L2 cache hits are not counted):
  Standard implementation (FA1 Appendix, Algorithm 0): S written and read, P written and read, 4N² in total; Q, K, V read and O written, 4Nd in total.
  Tiled implementation (FA2 loop order): take Br rows of q at a time and keep them on chip, then sweep all of K and V.
      Q read once, O written once: 2Nd; K and V read once per q block: 2Nd · ceil(N / Br).
  This matches the form of FA1 Theorem 2: tiled traffic is Θ(N²d²/M), still growing with N²;
  the larger the block that fits on chip (larger M), the fewer passes over K and V.

Run: python3 -I scripts/flash-attention/io_count.py
"""
import math

N, d, BYTES = 16384, 128, 2
std = (4 * N * N + 4 * N * d) * BYTES
print(f'N = {N}, d = {d}, BF16')
print(f'standard: {std / 2**30:.2f} GiB (the 4N² for S and P is {4 * N * N / (4 * N * N + 4 * N * d) * 100:.1f}% of it)')
for Br in (16, 32, 64, 128, 256):
    passes = math.ceil(N / Br)
    qo = 2 * N * d * BYTES
    kv = 2 * N * d * passes * BYTES
    blk = qo + kv
    print(f'Br = {Br:>3}: K, V read {passes:>4} times, tiled total {blk / 2**30:5.2f} GiB'
          f' (Q, O {qo / 2**20:.0f} MiB + K, V {kv / 2**30:.2f} GiB), {blk / std:.2f}x standard')

# the ratio barely changes with N (Br = 128)
print()
for n in (1024, 4096, 16384, 65536):
    s = 4 * n * n + 4 * n * d
    b = 2 * n * d + 2 * n * d * math.ceil(n / 128)
    print(f'N = {n:>6}, Br = 128: tiled / standard = {b / s:.3f}')

# the same count under the GPT-2 medium setting (d = 64), to compare with the measurements in FA1 Fig. 2
d2, n = 64, 1024
s = 4 * n * n + 4 * n * d2
b = 2 * n * d2 + 2 * n * d2 * math.ceil(n / 128)
print(f'\nd = 64, N = 1024, Br = 128: standard / tiled = {s / b:.2f}'
      f' (FA1 Fig. 2 measured, forward + backward, 40.3 / 4.4 = {40.3 / 4.4:.1f})')
