"""Online softmax worked example for the FlashAttention page.

One query row, 8 scores (already scaled by 1/sqrt(d)), split into 2 blocks of 4.
V has head dim 2 so the output O is a 2-D point that can be plotted.
Shows three variants that must all equal one-shot softmax(s) @ V:
  A. FA1 style: keep O normalized after every block (Alg. 1 line 12 of 2205.14135)
  B. FA2 style: keep un-normalized O~, divide by l once at the end (Alg. 1 of 2307.08691)
  C. FA4 style: conditional rescaling, skip updating m if the jump is <= tau (Eq. 6 of 2603.05451)
Then a float32 check on random data to show order-of-operations rounding differences.
"""
import math

import numpy as np

s = [2.0, 1.0, 3.0, 0.5, 4.0, 1.5, 2.5, 5.0]
V = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0], [2.0, 1.0],
     [0.0, 2.0], [1.0, 3.0], [2.0, 0.0], [3.0, 2.0]]
blocks = [range(0, 4), range(4, 8)]
D = 2


def fmt(v):
    return "[" + ", ".join(f"{x:.6f}" for x in v) + "]"


# Reference: one-shot softmax
m_ref = max(s)
e_ref = [math.exp(x - m_ref) for x in s]
l_ref = sum(e_ref)
p_ref = [x / l_ref for x in e_ref]
O_ref = [sum(p_ref[i] * V[i][k] for i in range(8)) for k in range(D)]
print("== Reference: one-shot softmax ==")
print("m =", m_ref, " l =", f"{l_ref:.6f}")
print("P =", fmt(p_ref))
print("O =", fmt(O_ref))

# A. FA1 style: normalized O after each block
print("\n== A. FA1 style (O kept normalized) ==")
m, l, O = -math.inf, 0.0, [0.0] * D
for b, idx in enumerate(blocks, 1):
    sb = [s[i] for i in idx]
    m_t = max(sb)                                   # block max  m~
    p_t = [math.exp(x - m_t) for x in sb]           # P~ = exp(S - m~)
    l_t = sum(p_t)                                  # block sum  l~
    pv_t = [sum(p_t[j] * V[i][k] for j, i in enumerate(idx)) for k in range(D)]
    m_new = max(m, m_t)
    a_old = math.exp(m - m_new) if m != -math.inf else 0.0   # factor on old stats
    a_blk = math.exp(m_t - m_new)                             # factor on this block
    l_new = a_old * l + a_blk * l_t
    O = [(l * a_old * O[k] + a_blk * pv_t[k]) / l_new for k in range(D)]
    print(f"block {b}: scores={sb}")
    print(f"  block max m~={m_t}, P~={fmt(p_t)}, block sum l~={l_t:.6f}")
    print(f"  block P~V={fmt(pv_t)}")
    print(f"  m_new={m_new}, old factor e^(m-m_new)={a_old:.6f}, "
          f"block factor e^(m~-m_new)={a_blk:.6f}")
    print(f"  l_new={l_new:.6f}, O={fmt(O)}")
    m, l = m_new, l_new
print("diff vs reference:", max(abs(O[k] - O_ref[k]) for k in range(D)))

# B. FA2 style: un-normalized accumulator, divide at end
print("\n== B. FA2 style (un-normalized O~, divide once at end) ==")
m, l, Ot = -math.inf, 0.0, [0.0] * D
for b, idx in enumerate(blocks, 1):
    sb = [s[i] for i in idx]
    m_new = max(m, max(sb))
    alpha = math.exp(m - m_new) if m != -math.inf else 0.0
    p_t = [math.exp(x - m_new) for x in sb]          # exp(S - m_new) directly
    l = alpha * l + sum(p_t)
    Ot = [alpha * Ot[k] + sum(p_t[j] * V[i][k] for j, i in enumerate(idx))
          for k in range(D)]
    print(f"block {b}: m={m_new}, rescale alpha=e^(m_old-m_new)={alpha:.6f}, "
          f"P~={fmt(p_t)}")
    print(f"  l={l:.6f}, O~ (un-normalized)={fmt(Ot)}, O~/l={fmt([x / l for x in Ot])}")
    m = m_new
O_B = [x / l for x in Ot]
print("final O = O~/l =", fmt(O_B))
print("logsumexp L = m + log(l) =", f"{m + math.log(l):.6f}",
      " (check: log(sum(exp(s))) =", f"{math.log(sum(math.exp(x) for x in s)):.6f})")
print("diff vs reference:", max(abs(O_B[k] - O_ref[k]) for k in range(D)))

# C. FA4 style: conditional rescaling (paper Eq. 6). The kernel compares in log2 units
#    with threshold 8.0 (factor 2^8 = 256), i.e. tau = 8*ln(2) ~= 5.545 in natural-log units.
print("\n== C. FA4 style (skip rescale unless max grows by more than tau) ==")
tau = 8.0 * math.log(2.0)
print(f"tau = 8*ln2 = {tau:.4f} (natural-log units)")
m, l, Ot = -math.inf, 0.0, [0.0] * D
for b, idx in enumerate(blocks, 1):
    sb = [s[i] for i in idx]
    cand = max(m, max(sb))
    if m == -math.inf or cand - m > tau:
        alpha = math.exp(m - cand) if m != -math.inf else 0.0
        m_use, action = cand, "rescale"
    else:
        alpha, m_use, action = 1.0, m, "skip (keep stale m)"
    p_t = [math.exp(x - m_use) for x in sb]
    l = alpha * l + sum(p_t)
    Ot = [alpha * Ot[k] + sum(p_t[j] * V[i][k] for j, i in enumerate(idx))
          for k in range(D)]
    print(f"block {b}: true running max={cand}, used m={m_use}, action={action}")
    print(f"  P~={fmt(p_t)} (largest entry e^{max(sb) - m_use:g} = "
          f"{math.exp(max(sb) - m_use):.4f})")
    print(f"  l={l:.6f}, O~={fmt(Ot)}")
    m = m_use
O_C = [x / l for x in Ot]
print("final O = O~/l =", fmt(O_C))
print("diff vs reference:", max(abs(O_C[k] - O_ref[k]) for k in range(D)))

# Floating-point order check on random data (float32 vs float64 reference)
print("\n== Float32: blocked vs one-shot on random data ==")
rng = np.random.default_rng(0)
N, d, Bc = 4096, 64, 128
q = rng.standard_normal(d)
K = rng.standard_normal((N, d))
Vr = rng.standard_normal((N, d))
s64 = (K @ q) / math.sqrt(d)


def oneshot(sv, Vm, dt):
    sv, Vm = sv.astype(dt), Vm.astype(dt)
    e = np.exp(sv - sv.max())
    return (e / e.sum()) @ Vm


def blocked(sv, Vm, dt, bc):
    sv, Vm = sv.astype(dt), Vm.astype(dt)
    m, l, acc = dt(-np.inf), dt(0), np.zeros(Vm.shape[1], dtype=dt)
    for j in range(0, len(sv), bc):
        sb, vb = sv[j:j + bc], Vm[j:j + bc]
        m_new = max(m, sb.max())
        a = np.exp(m - m_new).astype(dt)
        p = np.exp(sb - m_new)
        l = a * l + p.sum()
        acc = a * acc + p @ vb
        m = m_new
    return acc / l


ref = oneshot(s64, Vr, np.float64)
for dt in (np.float64, np.float32):
    o1, o2 = oneshot(s64, Vr, dt), blocked(s64, Vr, dt, Bc)
    print(f"{dt.__name__}: max|one-shot - ref|={np.abs(o1 - ref).max():.3e}, "
          f"max|blocked - ref|={np.abs(o2 - ref).max():.3e}, "
          f"max|blocked - one-shot|={np.abs(o2 - o1).max():.3e}")
