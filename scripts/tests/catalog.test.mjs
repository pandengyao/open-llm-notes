import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { entries, redirects, sections, pathFor } from '../../src/data/catalog.ts';
import { modelDirectory } from '../../src/lib/profiles.ts';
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
    unique([
      ...s.groups.map((g) => g.id),
      ...topics.map((e) => e.anchor),
      ...topics.filter((e) => e.keepAliasAnchor).map((e) => e.aliases[0]),
    ]);
    for (const g of s.groups) {
      assert.ok(g.items.length);
      assert.ok(g.title.trim());
    }
    for (const e of topics) {
      assert.ok(e.nav.trim() && e.title.trim());
      for (const label of [e.nav, e.title]) assert.doesNotMatch(label, /[\r\n\u00ad\u00a0\p{Cf}]/u);
      assert.equal(e.path, pathFor(e.section, e.id));
      for (const slug of [e.id, ...e.aliases]) assert.match(slug, /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/);
    }
  }
  for (const { from, to } of redirects) {
    assert.notEqual(from, to);
    if (from === 'models/files/') assert.equal(to, 'models/');
    else assert.ok(entries.some((e) => e.path === to));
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
    vit: 'vlm',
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
  assert.deepEqual(inGroup('structure', 'input'), [
    'transformer',
    'tokenizer',
    'embedding',
    'ngram-embedding',
  ]);
  assert.deepEqual(inGroup('structure', 'attention'), [
    'attention',
    'position-encoding',
    'kv-sharing',
    'swa',
    'sparse-compressed',
    'linear-attention',
  ]);
  assert.deepEqual(inGroup('structure', 'norm'), ['residual', 'rmsnorm']);
  assert.deepEqual(inGroup('structure', 'ffn'), ['swiglu', 'moe']);
  assert.deepEqual(inGroup('structure', 'multimodal'), ['vlm', 'omni']);
  assert.equal(entries.find((e) => e.id === 'attention').anchor, 'topic-attention');
  assert.deepEqual(
    sections.find((s) => s.id === 'systems').groups.map((g) => g.id),
    ['schedule', 'kv', 'distributed', 'acceleration', 'precision'],
  );
  assert.deepEqual(inGroup('post-training', 'preference'), ['reward-model', 'rlvr-prm']);
  assert.deepEqual(inGroup('post-training', 'feedback'), ['ppo-gae', 'rloo', 'agent-rl']);
  assert.deepEqual(inGroup('agent', 'tools'), [
    'agent-loop',
    'function-calling',
    'mcp',
    'agent-harness',
    'hooks',
    'permissions-and-sandbox',
  ]);
  assert.deepEqual(inGroup('agent', 'coding'), ['codex-cli', 'claude-code', 'deepseek-harness']);
  assert.deepEqual(inGroup('agent', 'orchestration'), ['task-planning', 'subagent']);
});

test('implementation examples have question titles but plain product names in the sidebar', () => {
  const examples = entries.filter((e) => e.group === 'coding' && e.section === 'agent');
  assert.deepEqual(
    examples.map((e) => e.nav),
    ['Codex CLI', 'Claude Code', 'DeepSeek Harness'],
  );
  for (const e of examples) assert.equal(e.title, `${e.nav} 是怎么工作的？`);
});

test('the visual encoder and fusion share one title, bookmark and reading position', () => {
  const structure = entries.filter((e) => e.section === 'structure');
  const [previous, visual, omni] = structure.slice(-3);
  assert.equal(previous.id, 'mtp');
  assert.equal(visual.nav, 'ViT 与 VLM');
  assert.equal(visual.title, '视觉语言模型：从 ViT 到图文融合');
  assert.ok(visual.keepAliasAnchor && visual.aliases[0] === 'vit');
  assert.ok(visual.keywords.includes('视觉编码'));
  assert.equal(omni.nav, '全模态模型');
  assert.equal(omni.title, '全模态模型：文本、图像与音频');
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
  const ids = entries.filter((e) => e.section === 'models').map((e) => e.id);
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

test('model titles retain stable links independently of published profiles', () => {
  const titles = entries.filter((entry) => entry.section === 'models');
  const ids = titles.map((entry) => entry.id);
  const original = [
    'qwen4-35b-a3b',
    'deepseek-v4.1-flash',
    'kimi-k3.1-pro',
    'amazon-ergo',
    'inkling-2-mini',
    'glm-5.3-flash',
    'qwen3.8-27b',
    'minimax-m3.1-flash',
  ];
  // These paths must survive. Additional titles are not disallowed by this check.
  assert.deepEqual(
    ids.filter((id) => original.includes(id)),
    original,
  );
  assert.ok(!ids.includes('files'));
  assert.ok(redirects.some(({ from, to }) => from === 'models/files/' && to === 'models/'));
  assert.equal(sections.find((s) => s.id === 'models').groups.length, 1);
  const empty = modelDirectory(titles, () => false, []);
  assert.deepEqual(empty, { directory: titles, profiles: [], featured: [] });
  const revision = 'a'.repeat(40);
  const fixtures = ids.slice(0, 4).map((id, i) => ({
    id,
    config: `https://huggingface.co/example/test/resolve/${revision}/config.json`,
    revision,
    captured: '2000-01-01',
    license: 'test',
    width: 7,
    layers: 3,
    featured: [3, undefined, 2, 1][i],
  }));
  const live = modelDirectory(titles, (id) => id !== ids[3], fixtures);
  assert.deepEqual(
    live.featured.map((entry) => entry.id),
    [ids[2], ids[0]],
  );
  assert.deepEqual(
    live.profiles.map((entry) => entry.id),
    ids.slice(0, 3),
  );
  assert.deepEqual(
    live.directory.map((entry) => entry.id),
    [ids[2], ids[0], ids[1], ...ids.slice(3)],
  );
  assert.deepEqual(
    modelDirectory(titles, () => false, fixtures),
    empty,
  );
});
