# Toy experiment: with the same number of parameters, how much the errors of a ReLU FFN and a SwiGLU FFN differ when each fits two 2-D functions.
# The interactive figure src/components/widgets/SwigluFit.svelte reads the swiglu-fit.json produced by this script.
#
# Setup (all illustrative, not a language model):
# - Input x = (x1, x2), trained on a 41 × 41 grid over [-2, 2]². Two targets:
#     mul: x1 · x2 (product of the two inputs);
#     max: max(x1, x2) (piecewise linear; two or three ReLU units can represent it exactly).
# - Both FFNs have biases (implemented by appending a constant-1 third dimension to the input). Real models' FFNs usually have no bias, but their inputs have thousands of dimensions;
#   in a 2-D toy without bias, ReLU can only be linear along rays through the origin, which would make the comparison unfair.
#   ReLU FFN: y = Σ_j a_j · max(0, w_j·x + b_j) + c, 4 parameters per hidden unit.
#   SwiGLU FFN: y = Σ_j a_j · Swish(w_j·x + b_j) · (v_j·x + e_j) + c, Swish(z) = z·σ(z) (also called SiLU),
#   the same form as Eqs. 5 and 6 of Shazeer 2020 (arXiv 2002.05202), 7 parameters per hidden unit.
# - Parameter budgets are matched by total parameters: ReLU uses 2, 4, 8, 16, 32 units (9, 17, 33, 65, 129 parameters);
#   SwiGLU uses the most units that fit in the same budget (1, 2, 4, 9, 18). The paper's "shrink to 2/3" is the same principle applied with d-dim input and d-dim output.
# - Training: full-batch Adam, learning rate 0.02, 8000 steps, with the learning rate dropped to 0.002 for the last 2000 steps; 8 random initializations per setting, keeping the one with the lowest test error.
# - Error: RMS error on a 101 × 101 test grid, divided by the RMS of the target itself, expressed as a percentage.
#
# A mathematical fact (no training needed): two SwiGLU units represent x1·x2 exactly, because Swish(z) − Swish(−z) = z·σ(z) + z·σ(−z) = z:
#   take w1 = (1, 0), v1 = (0, 1), a1 = 1; w2 = (−1, 0), v2 = (0, 1), a2 = −1, all biases 0,
#   then y = Swish(x1)·x2 − Swish(−x1)·x2 = x1·x2.
# Any ReLU network is piecewise linear and can only tile the curved surface x1·x2 with more and more planes; the error shrinks with more units but never reaches 0.
# Conversely, max(x1, x2) = x2 + max(0, x1 − x2) is ReLU's home turf; SwiGLU has to approximate the kink by making Swish steep.
#
# Usage: python3 -I swiglu_fit.py [output json path]

import json
import sys

import numpy as np

G_TRAIN, G_TEST, G_SHOW = 41, 101, 25
STEPS, LR, SEEDS = 8000, 0.02, 8
RELU_UNITS = [2, 4, 8, 16, 32]
TARGETS = {
    'mul': lambda X: X[:, 0] * X[:, 1],
    'max': lambda X: np.maximum(X[:, 0], X[:, 1]),
}


def grid(n):
    s = np.linspace(-2, 2, n)
    a, b = np.meshgrid(s, s, indexing='xy')  # rows are x2, columns are x1
    return np.stack([a.ravel(), b.ravel(), np.ones(n * n)], 1)  # constant-1 third dimension, acting as the bias


Xtr, Xte, Xsh = grid(G_TRAIN), grid(G_TEST), grid(G_SHOW)


def sig(z):
    return 1 / (1 + np.exp(-z))


def relu_fwd(p, X):
    z = X @ p['W'].T
    return np.maximum(z, 0) @ p['a'] + p['c'], z


def swiglu_fwd(p, X):
    g, u = X @ p['W'].T, X @ p['V'].T
    s = g * sig(g)
    return (s * u) @ p['a'] + p['c'], (g, u, s)


def relu_grad(p, X, T):
    y, z = relu_fwd(p, X)
    dy = 2 * (y - T) / len(T)
    dz = np.outer(dy, p['a']) * (z > 0)
    return {'W': dz.T @ X, 'a': np.maximum(z, 0).T @ dy, 'c': np.array(dy.sum())}


def swiglu_grad(p, X, T):
    y, (g, u, s) = swiglu_fwd(p, X)
    dy = 2 * (y - T) / len(T)
    dh = np.outer(dy, p['a'])
    sg = sig(g)
    dg = dh * u * (sg + g * sg * (1 - sg))
    du = dh * s
    return {'W': dg.T @ X, 'V': du.T @ X, 'a': (s * u).T @ dy, 'c': np.array(dy.sum())}


def train(kind, h, seed, Ttr, Tte, t_rms):
    rng = np.random.default_rng(seed)
    W = np.concatenate([rng.normal(0, 1, (h, 2)), rng.uniform(-2, 2, (h, 1))], 1)
    if kind == 'relu':
        p = {'W': W, 'a': rng.normal(0, 1 / np.sqrt(h), h), 'c': np.array(0.0)}
        grad, fwd = relu_grad, relu_fwd
    else:
        V = np.concatenate([rng.normal(0, 1, (h, 2)), rng.normal(0, 0.5, (h, 1))], 1)
        p = {'W': W, 'V': V, 'a': rng.normal(0, 1 / np.sqrt(h), h), 'c': np.array(0.0)}
        grad, fwd = swiglu_grad, swiglu_fwd
    m = {k: np.zeros_like(v) for k, v in p.items()}
    v2 = {k: np.zeros_like(v) for k, v in p.items()}
    b1, b2, eps = 0.9, 0.999, 1e-8
    for t in range(1, STEPS + 1):
        lr = LR if t <= STEPS - 2000 else LR / 10
        gr = grad(p, Xtr, Ttr)
        for k in p:
            m[k] = b1 * m[k] + (1 - b1) * gr[k]
            v2[k] = b2 * v2[k] + (1 - b2) * gr[k] ** 2
            p[k] = p[k] - lr * (m[k] / (1 - b1 ** t)) / (np.sqrt(v2[k] / (1 - b2 ** t)) + eps)
    err = np.sqrt(np.mean((fwd(p, Xte)[0] - Tte) ** 2)) / t_rms
    return err, p, fwd


def best(kind, h, f):
    Ttr, Tte = f(Xtr), f(Xte)
    t_rms = np.sqrt(np.mean(Tte ** 2))
    runs = [train(kind, h, s, Ttr, Tte, t_rms) for s in range(SEEDS)]
    err, p, fwd = min(runs, key=lambda r: r[0])
    return err, fwd(p, Xsh)[0]


r3 = lambda a: [round(float(v), 3) for v in a]

if __name__ == '__main__':
    out = {'grid': G_SHOW, 'range': 2, 'targets': {}}
    for name, f in TARGETS.items():
        rows = []
        print(f'target {name}')
        for hr in RELU_UNITS:
            budget = 4 * hr + 1
            hs = (budget - 1) // 7
            er, yr = best('relu', hr, f)
            es, ys = best('swiglu', hs, f)
            print(f'  budget {budget:3d} params | ReLU {hr:2d} units, error {er*100:6.2f}% | SwiGLU {hs:2d} units ({7*hs+1} params), error {es*100:6.2f}%')
            rows.append({'params': budget,
                         'relu': {'units': hr, 'params': budget, 'err': round(float(er), 5), 'y': r3(yr)},
                         'swiglu': {'units': hs, 'params': 7 * hs + 1, 'err': round(float(es), 5), 'y': r3(ys)}})
        out['targets'][name] = {'y': r3(f(Xsh)), 'budgets': rows}
    # check the mathematical fact above: two SwiGLU units represent x1·x2 exactly
    p = {'W': np.array([[1.0, 0, 0], [-1, 0, 0]]), 'V': np.array([[0, 1.0, 0], [0, 1, 0]]), 'a': np.array([1.0, -1]), 'c': np.array(0.0)}
    print('two-SwiGLU-unit construction, max error:', float(np.max(np.abs(swiglu_fwd(p, Xte)[0] - TARGETS['mul'](Xte)))))
    if len(sys.argv) > 1:
        with open(sys.argv[1], 'w') as fh:
            json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
        print('wrote', sys.argv[1])
