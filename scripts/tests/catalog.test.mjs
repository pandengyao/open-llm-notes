import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { entries, redirects, sections, pathFor } from '../../src/data/catalog.ts';
import { plate } from '../../src/lib/plates.ts';
import { models, validateModels } from '../../src/data/models.ts';

const unique = (values) => assert.equal(new Set(values).size, values.length);
test('five stable sections, one position per topic and no collisions with earlier URLs', () => {
  assert.deepEqual(
    sections.map((s) => s.id),
    ['models', 'structure', 'systems', 'post-training', 'agent'],
  );
  unique(entries.map((e) => e.id));
  unique(entries.map((e) => e.title));
  unique([
    ...entries.map((e) => e.path),
    ...redirects.map((r) => r.from),
    ...sections.map((s) => s.id + '/'),
    'compare/',
    'en/',
    'contribute/',
  ]);
  for (const s of sections) {
    unique(s.groups.map((g) => g.id));
    const topics = entries.filter((e) => e.section === s.id);
    unique(topics.map((e) => e.nav));
    unique([...s.groups.map((g) => g.id), ...topics.map((e) => e.anchor)]);
    for (const g of s.groups) {
      assert.ok(g.items.length);
      assert.ok(g.title.trim());
    }
    for (const e of topics) {
      assert.ok(e.nav.trim() && e.title.trim());
      assert.equal(e.path, pathFor(e.section, e.id));
      for (const slug of [e.id, ...e.aliases]) assert.match(slug, /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/);
    }
  }
  for (const { from, to } of redirects) {
    assert.notEqual(from, to);
    assert.ok(entries.some((e) => e.path === to));
  }
});

test('merged topics retain one canonical reading destination per concept', () => {
  const paths = new Map(redirects.map((r) => [r.from, r.to]));
  for (const [old, now] of Object.entries({
    'moe-routing': 'moe',
    'attention-scaling': 'attention',
    mha: 'attention',
    rope: 'position-encoding',
    'attention-sink': 'swa',
    gqa: 'kv-sharing',
    csa: 'sparse-compressed',
    mamba: 'linear-attention',
    'hyper-connections': 'residual',
    'qk-norm': 'rmsnorm',
    sampling: 'lm-head',
    'training-memory': 'parallelism',
    'paged-attention': 'kv-cache',
    hicache: 'radix-attention',
    smoothquant: 'awq',
    'on-policy-distillation': 'distillation',
    dpo: 'reward-model',
    grpo: 'rloo',
    'agent/parallel-tool-calls': 'agent/function-calling',
    'agent/context-compression': 'agent/context-window',
    'agent/multi-agent': 'agent/subagent',
  }))
    assert.equal(paths.get(old + '/'), now + '/');
  const inGroup = (s, id) =>
    sections
      .find((sec) => sec.id === s)
      .groups.find((g) => g.id === id)
      .items.map((e) => e.id);
  assert.deepEqual(inGroup('structure', 'attention'), [
    'attention',
    'position-encoding',
    'kv-sharing',
    'swa',
    'sparse-compressed',
    'linear-attention',
  ]);
  assert.deepEqual(inGroup('structure', 'norm'), ['residual', 'rmsnorm']);
  assert.deepEqual(inGroup('structure', 'ffn'), ['swiglu', 'moe', 'ngram-embedding']);
  assert.deepEqual(inGroup('agent', 'coding'), [
    'codex-cli',
    'claude-code',
    'deepseek-harness',
    'permissions-and-sandbox',
  ]);
  assert.ok(inGroup('agent', 'orchestration').includes('agent-harness'));
});

test('every cover has distinct geometry, semantic paints and no scripts or baked-in text', () => {
  const drawings = entries.map((e) => plate(e.id));
  unique(drawings.map((d) => d.replace(/fill="[^"]+"/g, '')));
  for (const d of drawings) {
    assert.match(d, /<(?:rect|circle|path) /);
    assert.doesNotMatch(d, /undefined|NaN|Infinity|<text|<script|\bid=|href=|#[A-Fa-f0-9]{3,}/);
  }
  assert.throws(() => plate('missing'), /Missing cover/);
});

test('comparison metadata is keyed to titles, validated and safe when empty', () => {
  const ids = entries.filter((e) => e.section === 'models' && e.group !== 'repository').map((e) => e.id);
  validateModels(models, ids);
  validateModels([], []);
  const revision = 'a'.repeat(40);
  const row = {
    id: 'sample',
    license: 'test',
    captured: '2000-01-01',
    revision,
    config: `https://huggingface.co/example/sample/resolve/${revision}/config.json`,
    width: 2,
    layers: 3,
    featured: 1,
  };
  validateModels([row], [row.id]);
  for (const bad of [
    { license: '' },
    { revision: 'main' },
    { config: 'http://example.org' },
    { featured: 0 },
    { layers: -1 },
  ])
    assert.throws(() => validateModels([{ ...row, ...bad }], [row.id]));
  assert.throws(
    () => validateModels([row, { ...row, id: 'second' }], [row.id, 'second']),
    /feature order/,
  );
  assert.throws(() => validateModels([row], []));
});
