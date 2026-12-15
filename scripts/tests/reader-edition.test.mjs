import test from 'node:test';
import assert from 'node:assert/strict';
import { traces } from '../../src/figures/traces.ts';

// The diagrams contain rounded numbers. Recompute them from the examples' inputs,
// rather than checking snapshots that would also accept an incorrect calculation.
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const dot = (a, b) => sum(a.map((x, i) => x * b[i]));
const normalize = (xs) => xs.map(x => x / sum(xs));
const rms = (xs) => Math.sqrt(dot(xs, xs) / xs.length);
const add = (a, b) => a.map((x, i) => x + b[i]);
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

test('input representations: repeated indices accumulate, hash collisions can split, patch counts scale by area', () => {
  const grad = Array.from({ length: 4 }, () => [0, 0]);
  for (const [id, ...g] of traces.embedding.values) grad[id] = add(grad[id], g);
  assert.deepEqual(grad, [[3, 1], [0, 0], [-1, 3], [0, 0]]);
  for (const [pair, f, g] of traces['ngram-embedding'].values) {
    const [a, b] = pair.slice(1, -1).split(',').map(Number);
    row([f, g], [(2 * a + b) % 5, (5 * a + b) % 7]);
  }
  for (const [shape, grid, scores] of traces.vit.values) {
    const [h, w] = shape.split(' × ').map(Number);
    assert.equal(grid, `${h / 2} × ${w / 2}`);
    assert.equal(scores, (h * w / 4) ** 2);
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

test('zero-valued sink versus channel gate, and independent per-head normalization', () => {
  const [base, sink, gated] = traces['attention-sink'].values;
  const columns = [[1, 5], [5, 1]];
  row(base, columns.map(v => dot(v, normalize([1, 3]))));
  row(sink, columns.map(v => dot([...v, 0], normalize([1, 3, 4]))));
  row(gated, [base[0] / 2, base[1] / 4]);
  const heads = [[[4, 0], [0, 4]], [[4, -1], [-1, 4]]];
  const z = traces.mha.values.flatMap(([ratio, , answer], i) => {
    const w = normalize(ratio.split(':').map(Number));
    const result = heads[i].map(v => dot(v, w));
    row(answer.split(',').map(Number), result);
    return result;
  });
  close(dot(z, [1, 2, 0, -1]), 2);
});

test('window reach, compressed block selection and the residual write to a non-orthogonal memory', () => {
  traces.swa.values.forEach((positions, layer) => {
    assert.deepEqual(positions, Array.from({ length: 7 }, (_, j) => j < 6 - 2 * layer ? null : j + 1));
  });
  const [pairs, means, winners] = traces['sparse-compressed'].values;
  const blocks = pairs.map(pair => pair.split(',').map(Number));
  row(means, blocks.map(b => sum(b) / 2));
  const best = xs => xs.indexOf(Math.max(...xs));
  const j = 2 * best(means);
  assert.deepEqual(winners, [String(best(blocks.flat()) + 1), `${j + 1}, ${j + 2}`, null]);
  const k = [0.6, 0.8], before = [2, 1], decayed = before.map(x => x * 0.5);
  const after = add(decayed, k.map(x => 0.5 * (3 - dot(decayed, k)) * x));
  [before, decayed, after].forEach((s, i) => row(traces['linear-attention'].values[i], [s[0], dot(s, k)]));
});

test('gating, expert load and routing bias do not conflate selection with output weights', () => {
  [Math.log(2), -Math.log(2)].forEach((x, i) => {
    const gate = x / (1 + Math.exp(-x));
    const formatted = [gate, gate * [3, -2][i]].map(v => v.toFixed(4).replace('-', '−'));
    assert.deepEqual(traces.swiglu.values[i].slice(1), formatted);
  });
  const tokens = traces.moe.values.slice(0, 3);
  for (const t of tokens) {
    assert.equal(t.filter(Boolean).length, 2);
    close(sum(t), 1);
  }
  row(traces.moe.values.at(-1), tokens[0].map((_, i) => tokens.filter(t => t[i] != null).length));
  const [score, bias, adjusted, mixed] = traces['moe-routing'].values;
  row(adjusted, add(score, bias));
  const chosen = adjusted.map(s => s > Math.min(...adjusted));
  assert.deepEqual(chosen, mixed.map(Boolean));
  const fractions = mixed.filter(Boolean).map(s => s.split('/').map(Number));
  row(fractions.map(([a, b]) => a / b), normalize(score.filter((_, i) => chosen[i])));
});

test('residual gradients, gain after normalization, and row versus column constraints', () => {
  const [g, branch, total] = traces.residual.values;
  row(branch, [-g[0], 0.5 * g[1]]);
  row(total, add(g, branch));
  const [x, centered, scaled, gained] = traces.rmsnorm.values;
  row(centered, x.map(a => a - sum(x) / x.length));
  row(scaled, x.map(a => a / rms(x)));
  row(gained, x.map((a, i) => a * [1, 2, 0.5][i] / rms(x)));
  const [q, tripled, norm, learned] = traces['qk-norm'].values;
  row(tripled, q.map(a => a * 3));
  const scores = q.map(a => a / (rms(q) * rms([1, 0])));
  row(norm, scores);
  row(learned, [scores[0], 4 * scores[1]]);
  const [input, a, b] = traces['hyper-connections'].values;
  row(a, [[0.9, 0.1], [0.8, 0.2]].map(r => dot(r, input)));
  row(b, [[0.75, 0.25], [0.25, 0.75]].map(r => dot(r, input)));
  assert.ok(rms(a) > rms(input) && rms(input) > rms(b));
});

test('tied projection, order-sensitive nucleus sampling and shifted multi-token labels', () => {
  const E = [[1, 1], [0, 2], [-1, 1]];
  for (const [i, first] of [[1, 1], [0, 1]].entries()) {
    E[0] = first;
    row(traces['lm-head'].values[i], E.map(v => dot(v, [2, 1])));
  }
  const sharpen = p => normalize(p.map(x => x ** 2));
  const cut = p => normalize(p.map((x, i) => sum(p.slice(0, i)) < 0.75 ? x : 0));
  const p = normalize([4, 2, 1]);
  [p, sharpen(p), cut(sharpen(p)), sharpen(cut(p))].forEach((xs, i) => row(traces.sampling.values[i], xs));
  const [seq, ...labels] = traces.mtp.values;
  labels.forEach((xs, i) => assert.deepEqual(xs, seq.map((_, j) => seq[j + i + 1] ?? null)));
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

test('slot reuse shortens the batch; shared suffixes do not lengthen a cache hit', () => {
  const slots = traces['continuous-batching'].values;
  for (const [start, steps] of [[0, 6], [2, 4]]) {
    const batch = slots.slice(start, start + 2);
    assert.equal(batch[0].indexOf('C'), steps === 6 ? 4 : 1);
    assert.deepEqual(batch.flat().filter(Boolean).sort(), [...'ABBBBCC']);
    assert.equal(Math.max(...batch.map(s => s.findLastIndex(Boolean))) + 1, steps);
  }
  const [a, b, hit] = traces['radix-attention'].values;
  const prefix = a.findIndex((x, i) => x !== b[i]);
  assert.deepEqual(hit, a.map((x, i) => i < prefix ? x : null));
  assert.deepEqual(a.slice(prefix + 1), b.slice(prefix + 1));
});

test('communication break-even points and coalescing by token and remote device', () => {
  [32, 128, 256].forEach((n, i) => row(traces.hicache.values[i], [2 + 0.01 * n, 0.03 * n]));
  const times = traces['pd-disaggregation'].values.map(sum);
  row(times, [18, 6 + 2 + 160 / 20, 6 + 2 + 160 / 10]);
  assert.ok(times[1] < times[0] && times[0] < times[2]);
  const remote = traces['expert-parallel'].values.flatMap(([src, route, dest], i) => {
    assert.equal(src, dest);
    const device = route.split(' · ')[0];
    return device === src ? [] : [`${Math.floor(i / 2)}:${device}`];
  });
  row([remote.length * 8, new Set(remote).size * 8], [24, 16]);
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
