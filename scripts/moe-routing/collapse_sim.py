# Illustrative simulation: why MoE routing collapses, and how DeepSeek-V3-style bias terms even out the load.
# Not real model training; only one mechanism is kept: the more often an expert is selected, the more training it gets and the higher it scores ("rich get richer").
# The interactive figure src/components/widgets/MoeRoutingBias.svelte uses the same random numbers and parameters, so the numbers should match exactly.
#
# Setup (all illustrative):
# - 8 experts, each token selects 2 (top-2).
# - Each token's score s[t,i] = x[t]·e[i] + q[i]: x is 8-dim standard normal, e[i] is the expert's "center", q[i] is "how well the expert has learned".
# - 256 tokens per step. q[i] slowly tracks A × (this step's load ÷ mean load − 1): with more tokens than average q rises, otherwise it falls (ETA = 0.1 is the tracking rate).
# - Bias: used only for selecting experts, selection uses s + b; weighting still uses s (DeepSeek-V3 paper arXiv 2412.19437 §2.1.2, the paragraph after Eq. 16).
#   At the end of each step: experts with above-average load get b -= GAMMA, those below average get b += GAMMA.
# Usage: python3 -I collapse_sim.py

import math

E, K, D, T, STEPS, ETA, A = 8, 2, 8, 256, 300, 0.1, 1.0
GAMMAS = [0, 0.005, 0.01, 0.02, 0.05, 0.1]


def rng(seed):
    s = seed

    def nxt():
        nonlocal s
        s = (s * 1664525 + 1013904223) % 4294967296
        return s / 4294967296
    return nxt


def gauss(r):
    u = max(r(), 1e-12)
    v = r()
    return math.sqrt(-2 * math.log(u)) * math.cos(2 * math.pi * v)


def run(gamma, seed=2024):
    r = rng(seed)
    e = [[gauss(r) * 0.3 for _ in range(D)] for _ in range(E)]
    q = [0.0] * E
    b = [0.0] * E
    last = [0] * E
    for step in range(STEPS):
        load = [0] * E
        for _ in range(T):
            x = [gauss(r) for _ in range(D)]
            s = [sum(x[j] * e[i][j] for j in range(D)) + q[i] for i in range(E)]
            sel = sorted(range(E), key=lambda i: -(s[i] + b[i]))[:K]
            for i in sel:
                load[i] += 1
        frac = [l / (T * K) for l in load]
        for i in range(E):
            q[i] = (1 - ETA) * q[i] + ETA * A * (frac[i] * E - 1)
        avg = T * K / E
        for i in range(E):
            if load[i] > avg:
                b[i] -= gamma
            elif load[i] < avg:
                b[i] += gamma
        last = load
    share = [l / (T * K) for l in last]
    return share, q, b


if __name__ == '__main__':
    for g in GAMMAS:
        share, q, b = run(g)
        mx = max(share) * E
        idle = sum(1 for s in share if s < 0.02)
        print(f'gamma={g:<6} per-expert load at last step ' + ' '.join(f'{s*100:4.1f}%' for s in share)
              + f' | busiest/mean {mx:.2f} | idle experts {idle}')
