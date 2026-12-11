"""Two-column toy example for the GPTQ page's interactive figure (hand-built illustrative data).

W = [0.4, 0.4]; over two samples, input channel 1 is [1, 0] and channel 2 is [1, 1]; the grid is fixed to integers (step 1), with no damping.
Per the GPTQ update: after quantizing column 1, add -e1 * Hinv[0][1] / Hinv[0][0] to column 2, where H = 2 X X^T.

Usage: python3 -I scripts/gptq/two_columns.py
"""
from math import sqrt

W = [0.4, 0.4]
X = [[1.0, 0.0], [1.0, 1.0]]          # X[j][t]


def output(w):
    return [sum(w[j] * X[j][t] for j in range(2)) for t in range(2)]


def error(w):
    return sqrt(sum((a - b) ** 2 for a, b in zip(output(w), output(W))))


H = [[2 * sum(a * b for a, b in zip(u, v)) for v in X] for u in X]
det = H[0][0] * H[1][1] - H[0][1] * H[1][0]
Hinv = [[H[1][1] / det, -H[0][1] / det], [-H[1][0] / det, H[0][0] / det]]
q1 = round(W[0])
e1 = W[0] - q1
delta = -e1 * Hinv[0][1] / Hinv[0][0]
print('H =', H, ' H^-1 =', Hinv)
print(f'column 1 quantized to {q1}, error e1 = {e1:.2f}, compensation added to column 2 {delta:+.2f}')
for label, w in [
    ('original', W),
    ('col 1 quantized, no compensation', [q1, W[1]]),
    ('col 1 quantized, col 2 compensated', [q1, W[1] + delta]),
    ('round each (RTN)', [round(a) for a in W]),
    ('GPTQ complete', [q1, round(W[1] + delta)]),
]:
    print(f'{label:<34} w = [{w[0]:.2f}, {w[1]:.2f}]  output = {[round(v, 2) for v in output(w)]}  error {error(w):.6f}')
# direct check: with the first weight fixed at 0, which value of the second minimizes the error
best = min((t / 1000 for t in range(0, 1001)), key=lambda t: error([0, t]))
print(f'with the first fixed at 0, optimal second value (grid search) = {best:.3f}')

# reverse order: quantize column 2 first (its H diagonal entry 4 is larger than column 1's 2, so act-order would quantize it first) and compensate column 1
q2 = round(W[1])
e2 = W[1] - q2
delta1 = -e2 * Hinv[1][0] / Hinv[1][1]
w_rev = [round(W[0] + delta1), q2]
print(f'column 2 first: rounds to {q2}, error {e2:.2f}, compensation to column 1 {delta1:+.2f} -> column 1 becomes {W[0] + delta1:.2f}, then rounds to {w_rev[0]}')
print(f'column 2 first, complete: w = {w_rev}  output = {[round(v, 2) for v in output(w_rev)]}  error {error(w_rev):.6f}')
best = min(((a, b) for a in (-1, 0, 1) for b in (-1, 0, 1)), key=lambda p: error(list(p)))
print(f'exhaustive search over the 9 grid combinations: the best is {list(best)}, error {error(list(best)):.6f}')
