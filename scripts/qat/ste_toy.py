"""Data for the QAT page's interactive figure: "fake-quantization forward + STE backward" on a two-weight toy example.

Hand-built illustrative data, the same set used on the GPTQ page: W = [0.4, 0.4], the two calibration inputs (columns of X) are [1,1] and [0,1],
reference output Y = W X = [0.8, 0.4]. Grid step 1, codes {-1, 0, 1} (symmetric narrow-range 2-bit).

The loss is the squared error between this layer's output and the original output, ||q(w) X - Y||^2 (for comparison with the GPTQ page; real QAT uses the whole model's
training loss). The forward pass uses q(w) = round(w); for the backward pass:
- true derivative: round's derivative is 0 almost everywhere, so the gradient is 0 and the weights never move;
- STE: treat dq/dw as 1, so the gradient = 2 (q(w) X - Y) X^T.
The learning rate follows a cosine schedule from lr0 to 0 over STEPS steps.

Usage: python3 -I scripts/qat/ste_toy.py
"""
import json
import math

X = [[1.0, 0.0], [1.0, 1.0]]      # X[j][t]: value of input channel j on sample t
Y = [0.8, 0.4]
W0 = [0.4, 0.4]
STEPS = 40


def q(w):
    return [max(-1, min(1, round(a))) for a in w]


def out(w):
    return [sum(w[j] * X[j][t] for j in range(2)) for t in range(2)]


def err(w):
    o = out(w)
    return math.sqrt(sum((o[t] - Y[t]) ** 2 for t in range(2)))


def ste_grad(w):
    r = [a - b for a, b in zip(out(q(w)), Y)]
    return [2 * sum(r[t] * X[j][t] for t in range(2)) for j in range(2)]


def run(lr0):
    w = list(W0)
    path = [{'w': [round(a, 4) for a in w], 'q': q(w), 'err': round(err(q(w)), 4)}]
    for t in range(STEPS):
        lr = lr0 * 0.5 * (1 + math.cos(math.pi * t / STEPS))
        g = ste_grad(w)
        w = [a - lr * b for a, b in zip(w, g)]
        path.append({'w': [round(a, 4) for a in w], 'q': q(w), 'err': round(err(q(w)), 4)})
    return path


print('output error at every grid point (exhaustive):')
for a in (-1, 0, 1):
    for b in (-1, 0, 1):
        print(f'  [{a:2d}, {b:2d}]  {err([a, b]):.4f}')
print('RTN (each weight to its nearest grid point):', q(W0), f'{err(q(W0)):.4f}')
print()
paths = {}
for lr0 in (0.1, 0.15, 0.2):
    p = run(lr0)
    paths[str(lr0)] = p
    hops = sum(1 for a, b in zip(p, p[1:]) if a['q'] != b['q'])
    print(f'lr0={lr0}: ends at {p[-1]["q"]}, error {p[-1]["err"]:.4f}; grid point changed {hops} times; '
          f'final float weights {p[-1]["w"]}')
print()
print('interactive figure data (per step: float weights w, q(w) used in the forward pass, error):')
print(json.dumps(paths, separators=(',', ':')))
