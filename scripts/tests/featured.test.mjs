import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { models, featuredModels, archGroups } from '../../src/data/models.ts';
import { kvModels } from '../../src/data/kv.ts';

const data = file => JSON.parse(readFileSync(new URL(`../../src/data/${file}.json`, import.meta.url), 'utf8'));

test('shortcuts are an ordered projection, never another family or a mutation of the archive', () => {
  const original = models.slice();
  const picks = featuredModels();
  assert.deepEqual(models, original);
  assert.deepEqual(archGroups.map(g => g.id), ['full', 'window', 'sparse', 'linear']);
  assert.equal(new Set(models.map(m => m.id)).size, models.length);
  assert.deepEqual(picks, models.filter(m => m.featured !== undefined).sort((a, b) => a.featured - b.featured));
  const evidence = data('model-config-evidence'), layers = data('layer-patterns');
  for (const m of picks) {
    assert.equal(models.find(x => x.id === m.id), m);
    assert.ok(archGroups.some(g => g.id === m.arch));
    assert.match(evidence[m.id].revision, /^[a-f0-9]{40}$/);
    assert.equal(layers[m.id].length, m.layers);
    assert.ok(kvModels.some(x => x.id === m.id));
  }
});

test('zero, sparse, restricted and burst selections do not imply a fixed count or vendor quota', () => {
  const pool = Array.from({ length: 43 }, (_, i) => ({ ...models[0], id: `example-${i}`, featured: 100 - i * 2 }));
  const expected = pool.toReversed();
  const noPick = { ...models[0], featured: undefined };
  assert.deepEqual(featuredModels([noPick]), []);
  assert.deepEqual(featuredModels([pool[1], noPick, pool[3]]), [pool[3], pool[1]]);
  assert.deepEqual(featuredModels(Object.freeze(pool)), expected);
  for (const featured of [0, -1, 1.5, NaN, pool[0].featured]) {
    assert.throws(() => featuredModels([pool[0], { ...noPick, featured }]), /invalid or duplicate/i);
  }
});

test('discovery keeps independent dated versions and distinguishes missing usage from a measured zero offline', () => {
  const report = execFileSync('python3', ['-I', '-c', `
import runpy, sys
ns = runpy.run_path('scripts/check-new-models.py')
repo = 'deepseek-ai/DeepSeek-V4.1-Flash'
def offline(*args, **kwargs):
    return [dict(id=repo + suffix, createdAt='2099-01-01', **values) for suffix, values in [
        ('', {}), ('-1017', {}), ('-1214', dict(likes=0, downloads=0, trendingScore=0)), ('-GGUF', {})]]
ns['main'].__globals__['get'] = offline
sys.argv = ['check-new-models.py', '--json']
ns['main']()
`], { encoding: 'utf8', cwd: new URL('../../', import.meta.url) });
  const rows = JSON.parse(report).new_version;
  assert.deepEqual(rows.map(r => r.repo.split('-').at(-1)), ['1214', '1017']);
  for (const key of ['downloads', 'likes', 'trending']) assert.deepEqual(rows.map(r => r[key]), [0, null]);
});
