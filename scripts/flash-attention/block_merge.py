"""Values for the FlashAttention page's interactive figure: split one row of scores into 1/2/4/8 blocks and merge the online softmax block by block.

Setup: one row of 8 scores (already scaled by 1/√d),
V has dimension 2, so the output O is a point in the plane. The block count is extended here from 2 to 1/2/4/8,
and the number of elements read/written to HBM in the sense of FA1 Theorem 2 is computed (constant terms ignored; see the note at the end of the script).

Run: python3 -I scripts/flash-attention/block_merge.py
"""
import math

s = [2.0, 1.0, 3.0, 0.5, 4.0, 1.5, 2.5, 5.0]
V = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0], [2.0, 1.0],
     [0.0, 2.0], [1.0, 3.0], [2.0, 0.0], [3.0, 2.0]]
D = 2
N = len(s)


def fmt(v):
    return "[" + ", ".join(f"{x:.6f}" for x in v) + "]"


# reference: one-shot softmax
m_ref = max(s)
e_ref = [math.exp(x - m_ref) for x in s]
l_ref = sum(e_ref)
p_ref = [x / l_ref for x in e_ref]
O_ref = [sum(p_ref[i] * V[i][k] for i in range(N)) for k in range(D)]
print("== reference: one-shot softmax ==")
print(f"m = {m_ref}, l = {l_ref:.6f}, O = {fmt(O_ref)}\n")


def run(blocks):
    """FA2 formulation: keep an un-normalized Õ, multiply it by e^{m_old-m_new} for each new block, and divide by ℓ at the end."""
    m, l, Ot = -math.inf, 0.0, [0.0] * D
    out = []
    for idx in blocks:
        sb = [s[i] for i in idx]
        m_new = max(m, max(sb))
        alpha = math.exp(m - m_new) if m != -math.inf else 0.0
        p = [math.exp(x - m_new) for x in sb]
        pv = [sum(p[j] * V[i][k] for j, i in enumerate(idx)) for k in range(D)]
        l = alpha * l + sum(p)
        Ot = [alpha * Ot[k] + pv[k] for k in range(D)]
        m = m_new
        out.append({
            'm': m, 'alpha': alpha, 'p': p, 'l': l,
            'Ot': list(Ot), 'O': [x / l for x in Ot],
        })
    return out


for k in (1, 2, 4, 8):
    size = N // k
    blocks = [range(i * size, (i + 1) * size) for i in range(k)]
    rows = run(blocks)
    print(f"== {k} blocks ({size} scores each) ==")
    for i, r in enumerate(rows, 1):
        a = "" if i == 1 else f"alpha = e^(m_old-m_new) = {r['alpha']:.6f}, "
        print(f"  block {i}: {a}m = {r['m']:g}, P~ = {fmt(r['p'])}, l = {r['l']:.6f}")
        print(f"            O~ = {fmt(r['Ot'])} -> O = {fmt(r['O'])}")
    last = rows[-1]
    print(f"  diff vs reference = {max(abs(last['O'][i] - O_ref[i]) for i in range(D)):.2e}\n")

# ---- HBM traffic (an intuitive version of FA1 Theorem 2) ----
# Standard implementation (FA1 Appendix, Algorithm 0): write S, read S, write P, read P, 4N² values in total; Q, K, V, O each read or written once, 4Nd.
# Tiled: Q read once (Nd), K and V read once per Q block (2Nd × number of blocks), O written once (Nd); all intermediates stay on chip.
# So tiling costs (2·blocks + 2)·Nd. blocks = N/Br; for fixed N, more blocks means more passes over K and V.
print("== HBM traffic (one head, N = 16384, d = 128, BF16 at 2 bytes per value) ==")
N2, d, BYTES = 16384, 128, 2
std = (4 * N2 * N2 + 4 * N2 * d) * BYTES
print(f"standard: 4N² + 4Nd = {4*N2*N2 + 4*N2*d:,} values = {std/2**30:.2f} GiB")
for k in (1, 2, 4, 8, 16, 32, 64, 128, 256):
    fa = (2 * k + 2) * N2 * d * BYTES
    print(f"  {k:>4} blocks (block size {N2//k:>5}, {N2//k}×{N2//k} scores on chip): "
          f"{fa/2**20:8.1f} MiB, 1/{std/fa:.1f} of standard")
print("\nNote: this estimate follows the form of FA1 Theorem 2 and keeps only the leading terms, ignoring statistic write-back, "
      "rescaling, and cache hits; the maximum block size is set by on-chip memory (192 KB per SM on A100).")
