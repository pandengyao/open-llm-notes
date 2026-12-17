import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { models, modelById, partNote } from '../../src/data/models.ts';
import { headScope, layerKey, modelKeys, modelPath, variants } from '../../src/data/model-readings.ts';
import { layerReading } from '../../src/i18n/model-layers.ts';
import { cacheBasis, profileOpening } from '../../src/data/model-profiles.ts';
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

test('visibility labels are contextual; a global layer is not the only layer using GQA', () => {
  const name = (id, kind) => layerReading(modelById[id], kind, 'zh').name;
  for (const model of models) {
    const pattern = layers[model.id];
    for (const kind of new Set(pattern)) {
      const { name, note, target } = layerReading(model, kind, 'zh');
      assert.ok(name && note && !note.includes('undefined'), model.id);
      assert.ok(parts.some(p => p.id === (variants[target]?.topic ?? target)), `${model.id}/${kind}`);
    }
    if (!pattern.includes('swa') || !pattern.includes('gqa')) continue;
    assert.equal(name(model.id, 'swa'), '滑动窗口');
    assert.equal(name(model.id, 'gqa'), '全局注意力');
    assert.equal(layerReading(model, 'gqa', 'zh').target, 'attention');
    assert.ok(keys(model.id).includes('gqa'));
  }
  const ergo = modelById['amazon-ergo'];
  assert.deepEqual([ergo.layers, ergo.attention.slidingWindow, ergo.attention.heads, ergo.attention.kvHeads], [64, 512, 64, 8]);
  assert.deepEqual(layers[ergo.id], Array(16).fill(['swa', 'swa', 'swa', 'gqa']).flat());
  assert.equal(name('qwen3-0.6b', 'gqa'), 'GQA');
  assert.equal(name('step-5-preview', 'sparse-gqa'), '稀疏全局层');
  assert.equal(name('deepseek-v4.1-flash', 'swa'), '纯窗口');
  assert.equal(name('glm-5.3-flash', 'dsa'), 'DSA · KPool');
  assert.equal(headScope(modelById['qwen4-35b-a3b']), 'QSA ');
  assert.equal(headScope(ergo), '');
});

test('each featured question leads to evidence for an adopted mechanism, not a comparison', () => {
  const answers = {
    'qwen4-35b-a3b': ['kv-cache/#qsa-cache', '被合并的是索引键，不是主 K、V'],
    'deepseek-v4.1-flash': ['sparse-compressed/#csa2', '第 21 层有 16 条'],
    'kimi-k3.1-pro': ['linear-attention/#kda', '一个头里就有几种快慢不同的衰减'],
    'amazon-ergo': ['swa/#worked-example', '五个位置，而不是六个'],
    'inkling-2-mini': ['position-encoding/#inkling-bias', '把偏置置零不等于把键屏蔽'],
    'glm-5.3-flash': ['sparse-compressed/#glm-kpool', '完整索引键从 1 条变为 2 条'],
    'qwen3.8-27b': ['linear-attention/#worked-example', '新旧键不正交'],
    'minimax-m3.1-flash': ['sparse-compressed/#minimax-blocks', '优先权在 16 块预算之内'],
  };
  for (const model of models) {
    const opening = profileOpening(model);
    if (model.featured === undefined) { assert.equal(opening, undefined); continue; }
    assert.ok(opening && opening.intro && opening.question.endsWith('？'));
    assert.ok(keys(model.id).includes(opening.mechanism));
    assert.equal(profileOpening({ ...model, featured: undefined }), undefined);
    const [url, answer] = answers[model.id];
    assert.equal(opening.path, url);
    const [page, hash] = url.split('/#');
    const source = read(`src/content/topics/zh/${page}.mdx`);
    const marker = hash === 'kda' ? '## KDA：' : `id="${hash}"`;
    const section = source.split(marker)[1]?.split(/\n(?:## |<h3 )/)[0];
    assert.ok(section?.includes(answer), `${model.id}: ${url} must answer the question in that section`);
  }
});

test('cache conditions never infer storage from the wording of a derivation', () => {
  for (const m of kvModels) {
    const original = cacheBasis(m);
    const rewritten = { ...m, parts: m.parts.map(p => ({ ...p, how: '每 4 个 token 压成一条', label: '不存' })) };
    assert.equal(cacheBasis(rewritten), original);
    assert.doesNotMatch(original, /节省方式：|少存一点|只存一部分/);
    if (m.parts.some(p => p.state === 'recurrent')) assert.match(original, /递推状态按 FP32/);
  }
  const qwen = kv('qwen4-35b-a3b');
  assert.match(cacheBasis(qwen), /主 K、V 不合并/);
  assert.match(cacheBasis(qwen), /不计其索引缓冲/);
  assert.deepEqual(kvBytes(qwen, 131072).parts.map(p => p.bytes), [2684354560, 83886080, 62914560, 2113536]);
  assert.equal(kvBytes(qwen, 131072, true).total, 80 * 2 ** 30);
  const stateOnly = { ...qwen, parts: qwen.parts.filter(p => p.state !== 'recurrent') };
  assert.doesNotMatch(cacheBasis(stateOnly), /递推状态/);
  assert.equal(total('amazon-ergo', 513) - total('amazon-ergo', 512), 16 * 8 * 128 * 2 * 2);
  assert.equal(total('inkling-2-mini', 1025) - total('inkling-2-mini', 1024), 8 * 8 * 128 * 2 * 2);
});
