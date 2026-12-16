import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { models, modelById, partNote } from '../../src/data/models.ts';
import { layerKey, modelKeys, modelPath, variants } from '../../src/data/model-readings.ts';
import { parts } from '../../src/data/parts.ts';
import { kvBytes, kvModels, kvPayload } from '../../src/data/kv.ts';

const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const layers = JSON.parse(read('src/data/layer-patterns.json'));
const kv = id => kvModels.find(m => m.id === id);
const keys = id => modelKeys(modelById[id]);
const total = (id, t) => kvBytes(kv(id), t).total;

test('model-specific keys and comparison-only destinations cannot masquerade as component usage', () => {
  const topics = new Set(parts.map(p => p.id));
  for (const model of models) {
    const actual = modelKeys(model);
    assert.equal(actual.length, new Set(actual).size, model.id);
    for (const key of model.related ?? []) assert.ok(!actual.includes(key), `${model.id}/${key}`);
    for (const key of actual) {
      const v = variants[key];
      assert.ok(topics.has(v?.topic ?? key), `${model.id}/${key}`);
      if (!v) continue;
      assert.ok(partNote(model, key), `${model.id}/${key}`);
      const [page, hash] = modelPath(key).split('/#');
      assert.ok(read(`src/content/topics/zh/${page}.mdx`).includes(`id="${hash}"`), modelPath(key));
    }
  }
  assert.ok(!keys('deepseek-v4.1-flash').includes('mtp'));
  assert.ok(modelById['deepseek-v4.1-flash'].related.includes('mtp'));
  assert.ok(keys('inkling-2-mini').includes('relative-bias') && !keys('inkling-2-mini').includes('nope'));
  for (const id of ['qwen4-35b-a3b', 'qwen3.8-27b', 'kimi-k3.1-pro']) {
    assert.ok(keys(id).includes('output-gate') && !keys(id).includes('attention-sink'));
  }
});

test('layer strip and variant cards resolve together without changing the historical DSA / CSA controls', () => {
  for (const [id, layer, key, route] of [
    ['qwen4-35b-a3b', 'qsa', 'qsa', 'kv-cache/#qsa-cache'],
    ['qwen3.8-flash-next', 'qsa', 'qsa-next', 'sparse-compressed/#qsa-next'],
    ['glm-5.3-flash', 'dsa', 'kpool', 'sparse-compressed/#glm-kpool'],
    ['minimax-m3.1-flash', 'block-sparse', 'block-sparse', 'sparse-compressed/#minimax-blocks'],
    ['deepseek-v4.1-flash', 'csa2-reindex', 'csa2', 'sparse-compressed/#csa2'],
    ['deepseek-v3.2', 'dsa', 'dsa', 'sparse-compressed/#dsa'],
    ['deepseek-v4-pro', 'csa', 'csa', 'sparse-compressed/#csa'],
  ]) {
    assert.ok(layers[id].includes(layer) && keys(id).includes(key));
    assert.equal(layerKey(modelById[id], layer), key);
    assert.equal(modelPath(key), route);
    if (variants[key]) assert.ok(!keys(id).includes(variants[key].legacy));
  }
});

test('CSA2: only four global KV writers; 16 input positions produce 40 records across writers', () => {
  const id = 'deepseek-v4.1-flash';
  const positions = key => layers[id].flatMap((k, i) => k === key ? [i+1] : []);
  assert.deepEqual(positions('swa'), [1,2]);
  assert.deepEqual(positions('csa2-full'), [3,9,15,21]);
  assert.deepEqual(positions('csa2-reindex'), [25,29,33,37]);
  assert.equal(positions('csa2-reuse').length, 30);
  assert.equal(modelById[id].attention.indexTopk, 512);
  for (const n of [1, 2, 15, 16, 127, 128, 129, 1024, 1026]) {
    const entries = positions('csa2-full').reduce((acc, layer) => acc + Math.floor(n / (layer <= 20 ? 2 : 1)), 0);
    const window = 40 * Math.min(128,n) * 512;
    for (const bytes of [1,2]) {
      const payload = kvPayload(kv(id), n, bytes);
      assert.equal(payload.total, (entries * (512+128) + window) * bytes + 24576);
    }
  }
  assert.equal(kvBytes(kv(id),16).parts[0].bytes, 51200);
});

test('mean and KPool index summaries are per complete group, not per key or selected position', () => {
  for (const [id, n, dims] of [['qwen4-35b-a3b',10,1024],['qwen3.8-flash-next',12,1024],['glm-5.3-flash',11,512]]) {
    assert.equal(modelById[id].attention.indexBudget, 2048);
    for (const t of [1, 3, 4, 7, 8, 2047, 2048, 2051, 2052, 4099]) {
      const delta = total(id,t+1) - total(id,t);
      assert.equal(delta, 2*n*(dims + (t%4 === 3 ? 128 : 0)), `${id}/${t}`);
    }
  }
});

test('MiniMax keeps all 60 layers of K, V and one index key even beyond 16 blocks', () => {
  const id = 'minimax-m3.1-flash';
  assert.equal(modelById[id].attention.indexBlocks, 16);
  assert.deepEqual(kvBytes(kv(id),131072).parts.map(x => x.bytes / 2**30), [15,1.875]);
  assert.equal(total(id,2049)-total(id,2048), 60*(4*2*128+128)*2);
  assert.ok(layers[id].every(k => k === 'block-sparse'));
});
