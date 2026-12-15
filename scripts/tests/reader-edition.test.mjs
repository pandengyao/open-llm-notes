import test from 'node:test';
import assert from 'node:assert/strict';
import { traces } from '../../src/figures/traces.ts';

// The diagrams contain rounded numbers. Recompute them from the examples' inputs,
// rather than checking snapshots that would also accept an incorrect calculation.
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const dot = (a, b) => sum(a.map((x, i) => x * b[i]));
const close = (actual, expected, tol = 0.000501) =>
  assert.ok(Math.abs(actual - expected) < tol, `${actual} should be within ${tol} of ${expected}`);
const row = (actual, expected, tol) => {
  assert.equal(actual.length, expected.length);
  actual.forEach((v, i) => close(v, expected[i], tol));
};

test('plots have rectangular rows, valid highlights and no bars outside their scales', () => {
  for (const [id, { values, highlight, kind, scales }] of Object.entries(traces)) {
    const n = values[0].length;
    if (scales) assert.equal(scales.length, n, id);
    values.forEach((xs, i) => {
      assert.equal(xs.length, n, id);
      for (const j of highlight?.[i] ?? []) assert.ok(xs[j] != null, id);
      if (kind === 'bars') xs.forEach((v, j) => {
        assert.ok(Number.isFinite(v), id);
        if (scales) assert.ok(scales[j] > 0 && Math.abs(v) <= scales[j], id);
      });
    });
  }
});

test('rotating both vectors preserves their dot product, rotating only q does not', () => {
  const rotate = ([x, y]) => [-y, x];
  const q = rotate([2, 1]), k = [3, 1];
  const scores = [dot(q, k), dot(rotate(q), rotate(k)), dot(rotate(q), k)];
  assert.equal(scores[0], scores[1]);
  assert.notEqual(scores[0], scores[2]);
  row(traces['position-encoding'].values.map((xs) => xs.at(-1)), scores);
});

test('mask before normalization; shifting and scaling logits are distinct operations', () => {
  const cells = traces.attention.values[2];
  assert.deepEqual(cells, [1, 2, 4, null]);
  const weights = cells.map((x) => (x ?? 0) / 7);
  row([[2, 0, 3, 9], [1, 3, -1, 8]].map((v) => dot(v, weights)), [2, 3 / 7]);
  const logits = [1000, 1002, 1004];
  for (const [i, shift, divisor] of [[0, 0, 1], [1, 1004, 1], [2, 1004, 2]]) {
    const s = logits.map((x) => (x - shift) / divisor);
    const exp = s.map((x) => Math.exp(x - Math.max(...s)));
    row(traces['attention-scaling'].values[i], exp.map((x) => x / sum(exp)), 0.000051);
  }
});

test('GQA shares values, not probabilities; MLA absorbs a non-square key projection', () => {
  const groups = [[2, 6], [-1, 5]];
  const heads = traces['kv-sharing'].values;
  assert.deepEqual(heads.map(([g]) => g), ['A', 'A', 'B', 'B']);
  heads.forEach(([, ratio, out], h) => {
    const w = ratio.split(':').map(Number);
    close(out, dot(groups[Math.floor(h / 2)], w) / sum(w));
  });
  const q = [1, -1, 3], U = [[1, 0], [0, 1], [1, 1]];
  const absorbed = [0, 1].map((j) => dot(U.map((xs) => xs[j]), q));
  [[1, 2], [3, -1]].forEach((c, i) => {
    const score = dot(U.map((xs) => dot(xs, c)), q);
    close(score, dot(absorbed, c));
    close(traces['mla-example'].values[i][2], score);
  });
});

test('online Softmax rescales both accumulators when a later block raises the maximum', () => {
  const series = traces['flash-attention'].values;
  const masses = [1, 2, 4, 3], values = [1, 4, -1, 5];
  const first = Math.max(...masses.slice(0, 2)), peak = Math.max(...masses);
  assert.ok(first < peak);
  const partial = (start, scale) => {
    const w = masses.slice(start, start + 2).map((x) => x / scale);
    return [sum(w), dot(w, values.slice(start))];
  };
  row(series[0], partial(0, first));
  row(series[1], series[0].map((x) => x * first / peak));
  row(series[2], partial(2, peak));
  row(series[3], series[1].map((x, i) => x + series[2][i]));
  close(series[3][1] / series[3][0], dot(masses, values) / sum(masses));
});

test('cache growth, page boundaries and decode budget use consistent units', () => {
  [3, 4, 1].forEach((len, i) => {
    const bytes = len * 2 * 4 * 2;
    row(traces['kv-cache'].values[i], [bytes, bytes, 4 * bytes]);
  });
  const pages = traces['paged-attention'].values;
  assert.deepEqual(pages.flat(), [...Array.from({ length: 10 }, (_, i) => i), null, null]);
  let remaining = 13;
  for (const [decode, prefill, idle] of traces['chunked-prefill'].values) {
    assert.equal(prefill, Math.min(8 - decode, remaining));
    assert.equal(prefill + decode + idle, 8);
    remaining -= prefill;
  }
  assert.equal(remaining, 0);
});

test('speculative acceptance and the normalized rejection branch reproduce p', () => {
  const [q, p, accepted, residual] = traces['speculative-decoding'].values;
  row(accepted, p.map((x, i) => Math.min(x, q[i])));
  const reject = 1 - sum(accepted);
  close(sum(residual), reject);
  assert.equal(residual.filter(Boolean).length, 2);
  row(p, accepted.map((x, i) => x + reject * residual[i] / sum(residual)));
});

test('quantization: group scales, compensation, outliers and straight-through updates', () => {
  const quant = (xs) => {
    const step = Math.max(...xs.map(Math.abs)) / 3;
    return xs.map((x) => Math.round(x / step) * step);
  };
  const [raw, global, grouped] = traces.quantization.values;
  row(global, quant(raw));
  row(grouped, [...quant(raw.slice(0, 2)), ...quant(raw.slice(2))]);
  const [[w1, w2], , [, free], [, rounded]] = traces.gptq.values;
  close(free, w2 + w1 * dot([2, 1], [1, 1]) / dot([1, 1], [1, 1]));
  assert.notEqual(Math.round(w2), rounded);
  assert.equal(Math.round(free), rounded);
  [1, 2.5, 20].forEach((s, i) => {
    const [x, y] = quant([0.4 * s, 3]);
    row(traces.awq.values[i], [5 * x / s, y, 5 * x / s + y]);
  });
  [1, 4].forEach((s, i) => {
    const x = quant([12 / s, 1, -3]), w = quant([0.75 * s, 3, 2]);
    row(traces.smoothquant.values[i + 1], [...x.map((a, j) => a * w[j]), dot(x, w)]);
  });
  let master = 0.31;
  for (const xs of traces.qat.values) {
    const forward = Math.round(master * 4) / 4, grad = forward - 0.75;
    row(xs, [master, forward, grad ** 2 / 2]);
    master -= 0.08 * grad;
  }
});

test('response alignment, relative preference and temperature-softened targets', () => {
  const [inputs, labels, keep, probs] = traces.sft.values;
  assert.deepEqual(labels, [...inputs.slice(1), null]);
  assert.deepEqual(labels.filter((_, j) => keep[j]), ['A₁', 'A₂', 'EOS']);
  const nll = probs.filter(Boolean).map((p) => Math.log(Number(p.split('/')[1])));
  close(sum(nll) / nll.length, 2 * Math.log(2));
  const [ref, before, after] = traces.dpo.values;
  assert.deepEqual(ref, before);
  assert.ok(after[0] < ref[0] && after[1] < ref[1]);
  const odds = after[0] * ref[1] / (after[1] * ref[0]);
  close(odds / (1 + odds), 3 / 5);
  const [p, q, diff] = traces.distillation.values;
  row(p, [16, 4, 1].map((x) => Math.sqrt(x) / 7));
  row(q, [16, 1, 4].map((x) => Math.sqrt(x) / 7));
  row(diff, q.map((x, i) => x - p[i]));
});

test('GRPO clips only favorable changes, with population standard deviation', () => {
  const rows = traces.grpo.values;
  const mean = sum(rows.map(([r]) => r)) / rows.length;
  const sd = Math.sqrt(sum(rows.map(([r]) => (r - mean) ** 2)) / rows.length);
  const clipped = [];
  rows.forEach(([r, advantage, ratio, target], i) => {
    const a = (r - mean) / sd;
    const surrogate = Math.min(ratio * a, Math.min(1.2, Math.max(0.8, ratio)) * a);
    close(advantage, a);
    close(target, surrogate);
    if (surrogate < ratio * a) clipped.push(i);
  });
  assert.deepEqual(clipped, [0, 3]);
});
