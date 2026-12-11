"""Eight-weight worked example of the AWQ mechanism.

Hand-built illustrative data: one output row of weights and eight calibration inputs (the first input channel has constant magnitude 16; the others follow orthogonal ±1 sign patterns).
Not a measurement from any paper's model; the purpose is to let the "scale, quantize, unscale" mechanism be checked digit by digit.

Run: python3 -I scripts/awq/eight_weights.py
"""
from math import sqrt


def norm(v):
    return sqrt(sum(a * a for a in v))


def output(w, x):
    return [sum(w[j] * x[j][t] for j in range(len(w))) for t in range(len(x[0]))]


def error(a, b):
    return norm([u - v for u, v in zip(a, b)])


def fmt(v, n=6):
    return "[" + ", ".join(f"{a:.{n}f}" for a in v) + "]"


def quantize(v, bits=3):
    # Symmetric narrow-range convention used in the text: K = 2^(b-1) - 1, grid -K..K, zero point 0.
    K = 2 ** (bits - 1) - 1
    delta = max(abs(a) for a in v) / K
    assert delta > 0
    q = [max(-K, min(K, round(a / delta))) for a in v]
    return delta, q, [delta * a for a in q]


w = [0.12, -0.35, 0.90, -1.00, 0.25, 0.55, -0.70, 0.40]
h = [[1]]
while len(h) < 8:
    h = [r + r for r in h] + [r + [-a for a in r] for r in h]
x = [[(16 if j == 0 else 1) * a for a in h[j]] for j in range(8)]
sx = [sum(abs(a) for a in row) / len(row) for row in x]
reference = output(w, x)

print("W =", fmt(w))
print("s_X =", fmt(sx))
print("reference output Y =", fmt(reference))
print()
print("alpha  s0      delta   weight_L2  output_L2")
records = []
for alpha in [0.0, 0.25, 0.5, 0.75, 1.0]:
    s = [a ** alpha for a in sx]
    ws = [a * b for a, b in zip(w, s)]
    xs = [[a / s[j] for a in row] for j, row in enumerate(x)]
    assert error(output(ws, xs), reference) < 1e-12          # equivalent transform; output unchanged
    delta, q, wq = quantize(ws)
    effective = [a / b for a, b in zip(wq, s)]
    predicted = output(wq, xs)
    loss = error(reference, predicted)
    records.append((loss, alpha, s, q, effective))
    print(f"{alpha:5.2f}  {s[0]:6.3f}  {delta:.6f}  {error(w, effective):9.6f}  {loss:.6f}")

print()
for label, rec in [("RTN  alpha=0", records[0]), ("AWQ-style alpha=0.75", records[3])]:
    loss, alpha, s, q, effective = rec
    print(label, "integer codes =", q)
    print("     scaled weights WS =", fmt([a * b for a, b in zip(w, s)], 4))
    print("     effective weights after unscaling =", fmt(effective))

# per-channel contribution to the total squared error: sum_t (eff_j - w_j)^2 * x_jt^2
print()
print("per-channel contribution (squared error; summing over channels gives output_L2^2)")
for label, rec in [("alpha=0   ", records[0]), ("alpha=0.75", records[3]), ("alpha=1   ", records[4])]:
    loss, alpha, s, q, effective = rec
    contrib = [((effective[j] - w[j]) ** 2) * sum(a * a for a in x[j]) for j in range(8)]
    print(label, " total =", f"{sum(contrib):.6f}", " sqrt =", f"{sqrt(sum(contrib)):.6f}")
    print("           ", " ".join(f"{c:.5f}" for c in contrib))
