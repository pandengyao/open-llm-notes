import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { traces } from '../../src/figures/traces.ts';

const read = path => JSON.parse(readFileSync(new URL(`../../public/${path}`, import.meta.url), 'utf8'));
const observations = read('observations/records.json');
const config = key => read(`snapshots/${key}/config.json`);
const sum = xs => xs.reduce((a, b) => a + b, 0);
const check = (id, expected, digits = 3) =>
  assert.deepEqual(traces[id].values, expected.map(row => row.map(v => Number(v.toFixed(digits)))), id);

test('visual shapes agree across processor output, placeholder count and merger weights', () => {
  const { hidden_size: d, vision_config: v } = config('vl');
  const merge = v.spatial_merge_size ** 2;
  assert.deepEqual(observations.tensors.vl['visual.merger.mlp.2.weight'].shape, [d, v.hidden_size * merge]);
  check('vlm', observations.images.map(({ grid, qwen }) => {
    const patches = grid.reduce((n, x) => n * x, 1);
    assert.deepEqual(qwen, [patches, 3 * v.temporal_patch_size * v.patch_size ** 2]);
    return [patches, patches / merge, patches / merge + 3];
  }));
});

test('audio and video do not share a token count; the exact time boundary starts the next chunk', () => {
  const { position_id_per_seconds: rate, seconds_per_chunk: seconds } = config('omni').thinker_config;
  const audio = Math.floor(Math.ceil(239 / 2) / 2);
  const video = [0, 1, 2].flatMap(t => Array(4).fill(t * rate));
  check('omni', [0, 1].map(i => {
    const here = t => Math.floor(t / (rate * seconds)) === i;
    const a = Array.from({ length: audio }, (_, t) => t).filter(here).length;
    const v = video.filter(here).length;
    return [v, a, a + v];
  }));
});

test('Qwen3 dimensions are not derived from hidden_size / num_attention_heads', () => {
  const { num_attention_heads: h, num_key_value_heads: g, head_dim: d, hidden_size: w, num_hidden_layers: L } = config('text');
  const t = observations.tensors.text;
  assert.notEqual(h * d, w);
  for (const [key, shape] of Object.entries({ q: [h*d, w], k: [g*d, w], v: [g*d, w], o: [w, h*d] })) {
    const proj = t[`model.layers.0.self_attn.${key}_proj.weight`];
    assert.deepEqual(proj.shape, shape);
    assert.equal(proj.dtype, 'BF16');
  }
  assert.equal(2 * L * g * d * 2, 112 * 1024);
});

test('the compared INT4 kernels pack different axes into 32-bit words', () => {
  for (const key of ['gptq', 'awq']) {
    const { hidden_size: d, quantization_config: q } = config(key);
    const pack = 32 / q.bits;
    const weight = observations.tensors[key]['model.layers.0.self_attn.q_proj.qweight'];
    assert.equal(weight.dtype, 'I32');
    assert.deepEqual(weight.shape, key === 'gptq' ? [d / pack, d] : [d, d / pack]);
    assert.equal(weight.data_offsets[1] - weight.data_offsets[0], d * d * q.bits / 8);
  }
});

test('identical mean token intervals need not have identical tails', () => {
  const requests = [[0, 40, 60, 80, 100], [0, 50, 55, 60, 110], [30, 100, 115, 130]];
  check('serving-metrics', requests.map(([start, ...t]) => {
    const dt = t.slice(1).map((x, i) => x - t[i]);
    return [t[0] - start, sum(dt) / dt.length, Math.max(...dt)];
  }));
});

test('reduction-axis partitions add, and four microbatches traverse three stages', () => {
  const x = [2, -1, 3, 1], w = [[1, 2, 0], [3, -1, 1], [2, 0, -1], [-1, 4, 2]];
  const partial = indices => w[0].map((_, j) => sum(indices.map(i => x[i] * w[i][j])));
  check('parallelism', [partial([0, 1]), partial([2, 3]), partial([0, 1, 2, 3])]);
  const schedule = Array.from({ length: 3 }, (_, i) =>
    Array.from({ length: 6 }, (_, t) => t < i || t >= i + 4 ? null : t - i + 1));
  assert.deepEqual(traces['pipeline-steps'].values, schedule);
});

test('each ZeRO stage shards one more category, not the transient activation peak', () => {
  check('training-memory', [0, 1, 2, 3].map(stage => {
    const sizes = [2, 2, 12].map((bytes, i) => 12 * bytes / (i + stage >= 3 ? 4 : 1));
    return [...sizes, sum(sizes)];
  }));
});

test('a common reward shift does not change the Bradley–Terry probability', () => {
  const odds = 3 / 1;
  check('reward-model', [[Math.log(odds), 0], [Math.log(odds) + 5, 5], [3, 1]]
    .map(([a, b]) => [a, b, 1 / (1 + Math.exp(b - a))]));
});

test('GAE finite sums, value targets and the two signs of PPO clipping', () => {
  const rewards = [0, -1, 4], v = [2, 3, 1, 0];
  const delta = rewards.map((r, t) => r + v[t + 1] - v[t]);
  const a = delta.map((_, t) => sum(delta.slice(t).map((d, l) => d * 0.5 ** l)));
  check('ppo-gae', rewards.map((r, t) => [r, v[t], delta[t], a[t], v[t] + a[t]]));
  const surrogate = [1.4, 0.6, 0.7].map((r, t) => a[t] * (a[t] < 0 ? Math.max(r, 0.8) : Math.min(r, 1.2)));
  assert.deepEqual(surrogate.map(x => Number(x.toFixed(3))), [0.3, -1.2, 2.1]);
});

test('leave-one-out excludes the current sample and rescales the centered reward', () => {
  const r = [0, 1, 3, 4];
  check('rloo', r.map((x, i) => {
    const other = sum(r.filter((_, j) => i !== j)) / (r.length - 1);
    const centered = x - sum(r) / r.length;
    assert.ok(Math.abs(x - other - centered * r.length / (r.length - 1)) < 1e-12);
    return [x, other, centered, x - other];
  }));
});

test('step products and weakest steps reverse the order, and a failed answer is excluded', () => {
  const candidates = [[0.9, 0.8, 0.6], [0.8, 0.7, 0.7], [0.9, 0.9, 0.9]];
  const rows = candidates.map((p, i) => {
    const pass = Number(i !== 2), prod = p.reduce((a, b) => a * b);
    return [pass, prod, Math.min(...p), pass * prod];
  });
  assert.ok(rows[0][1] > rows[1][1] && rows[0][2] < rows[1][2] && rows[2][1] > rows[0][1]);
  check('rlvr-prm', rows);
});

test('tool observation length does not advance the decision clock', () => {
  const r = [-1, -1, 8], bits = [1, 2, 4, 1, 3, 2, 3, 2, 1, 3];
  const segments = [2, 3, 1, 2, 2].map(n => sum(bits.splice(0, n)));
  assert.equal(sum(segments), 22);
  check('agent-rl', r.map((x, t) => [x, sum(r.slice(t).map((v, i) => v / 2 ** i)), segments[2 * t]]));
});

test('prefix visitation changes the expectation, not the conditional KL direction', () => {
  const teacher = [[0.5, 0.5], [0.9, 0.1]], student = [[0.8, 0.2], [0.1, 0.9]];
  check('on-policy-distillation', teacher.map((p, i) => {
    const d = sum(p.map((x, j) => x * Math.log(x / student[i][j])));
    return [d, d * [0.75, 0.25][i], d * [0.25, 0.75][i]];
  }), 4);
});
