import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
import { parts } from '../../src/data/parts.ts';
import { pageOf, partsOf } from '../../src/data/articles.ts';
import { topicEvidence } from '../../src/data/topic-evidence.ts';
import { investigations, investigationSteps } from '../../src/data/investigations.ts';
import { learningPaths, flashKernel } from '../../src/data/learning.ts';
import { experiments } from '../../src/data/experiments.ts';
import { kvBytes, kvModels } from '../../src/data/kv.ts';
import { groupScale } from '../../src/lib/group-scale.ts';
import { correctionUrl } from '../../src/lib/contribute.ts';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));
const { sources } = json('public/observations/sources.json');
const { examples } = json('public/observations/records.json');
const config = name => json(`public/snapshots/${name}/config.json`);
const ids = new Set(parts.map(p => p.id));

test('evidence is scoped to known subjects and every covered component has a source', () => {
  const subjects = new Set([...ids, ...Array.from(ids, pageOf)]);
  for (const id of ids) assert.ok(topicEvidence[id]?.some(n => n.file || n.link), id);
  for (const [id, notes] of Object.entries(topicEvidence)) {
    assert.ok(subjects.has(id), id);
    for (const note of notes) {
      assert.ok(note.claim.trim());
      if (note.type !== '教学示意') assert.notEqual(Boolean(note.file), Boolean(note.link), id);
      if (note.link) assert.equal(new URL(note.link.url).protocol, 'https:');
      if (note.file) {
        const { source, path, lines } = note.file;
        assert.match(sources[source].files[path], /^[a-f0-9]{64}$/);
        if (lines) assert.ok(lines.every(Number.isInteger) && lines[0] > 0 && lines[0] <= lines[1]);
      }
    }
  }
});

test('component edges have reasons; reading paths and investigations identify actual subjects', () => {
  for (const part of parts) {
    assert.ok(partsOf(pageOf(part.id)).includes(part.id));
    const targets = new Set();
    for (const edge of part.relations) {
      assert.ok(ids.has(edge.to) && part.id !== edge.to && !targets.has(edge.to), `${part.id} → ${edge.to}`);
      assert.ok(edge.why.trim());
      targets.add(edge.to);
    }
  }
  for (const item of investigations) {
    assert.ok(learningPaths.some(path => path.id === item.path));
    const steps = investigationSteps(item);
    assert.deepEqual(steps.map(s => s.lens), ['fundamentals', 'frontier', 'evolution', 'verify']);
    for (const s of steps) {
      assert.ok(ids.has(s.topic) && s.label && s.href.startsWith(`${pageOf(s.topic)}/`));
      if (s.model) assert.ok(kvModels.some(m => m.id === s.model) && s.href.includes(`?kv=${s.model}#`));
      if (s.anchor?.startsWith('experiment-')) assert.equal(experiments[s.anchor.slice(11)].topic, s.topic);
    }
  }
});

test('a correction preserves the exact evidence link and sentence, including #, & and Unicode', () => {
  const form = parse(read('.github/ISSUE_TEMPLATE/correction.yml'));
  assert.ok(form.body.some(f => f.id === 'quote'));
  const url = 'https://pandengyao.github.io/open-llm-notes/vlm/#source-vlm-abc';
  const quote = 'A & B：补丁 #1';
  const p = new URL(correctionUrl({ title: '视觉', url, quote })).searchParams;
  assert.equal(p.get('page_url'), url);
  assert.equal(p.get('quote'), quote);
});

test('same grid does not imply same fusion; window layers reduce pairs, not language rows', () => {
  const [a, b, c, d] = ['vl2', 'vl', 'vl3', 'qwen4'].map(key => config(key).vision_config);
  assert.equal(a.embed_dim, b.hidden_size);
  assert.equal(a.hidden_size, b.out_hidden_size);
  assert.deepEqual(b.fullatt_block_indexes, [7, 15, 23, 31]);
  const n = 224 * 448 / b.patch_size ** 2;
  const area = (b.window_size / b.patch_size) ** 2;
  const full = b.fullatt_block_indexes.length;
  const pairs = full*n**2 + (b.depth-full)*(n/area)*area**2;
  assert.equal(pairs / (a.depth*n**2), .234375);
  assert.deepEqual([a,b,c,d].map(v => 224*448/(v.patch_size*v.spatial_merge_size)**2), [128,128,98,98]);
  assert.deepEqual(c.deepstack_visual_indexes, [8,16,24]);
  assert.deepEqual(d.deepstack_visual_indexes, []);
  assert.deepEqual([c.out_hidden_size, d.out_hidden_size], [4096,2048]);
});

test('QSA can select fewer tokens and still write more bytes at a group boundary', () => {
  const model = kvModels.find(m => m.id === 'qwen4-35b-a3b');
  const c = config('qwen4').text_config;
  const layers = c.layer_types.filter(x => x === 'full_attention').length;
  const block = c.indexer_compress_ratio;
  const per = layers * 2 * c.num_key_value_heads * c.head_dim * 2;
  const extra = layers * c.indexer_head_dim * c.indexer_kv_heads * 2;
  const sizes = [2051, 2052, 2053, 2055];
  assert.deepEqual(sizes.map(t => Math.min(c.indexer_budget, t - t%block) + t%block), [2051,2048,2049,2051]);
  const bytes = sizes.map(t => kvBytes(model,t).total);
  assert.deepEqual([bytes[1]-bytes[0], bytes[2]-bytes[1]], [per+extra, per]);
  assert.equal((bytes[3]-bytes[0])/block, 20.625*1024);
  assert.equal(model.grouped, true);
  assert.equal(sources.qwen4.sha, json('src/data/model-config-evidence.json')[model.id].revision);
  for (const m of [model, kvModels.find(m => m.id === 'amazon-ergo')]) {
    const [base, file] = m.source.split(`${sources['hybrid-code'].sha}/`);
    assert.ok(base.endsWith('/blob/') && sources['hybrid-code'].files[file]);
  }
  assert.ok(flashKernel.url.includes(sources.flash.sha));
});

test('group comparison agrees with the independent PyTorch replay, including missing versus zero', () => {
  const expected = examples.group_scale.stdout.split('\n').map(l => l.split(' ').slice(1).map(Number));
  const values = (score, skip) => groupScale(score, skip).advantages.map(x => +x.toFixed(4));
  for (const skip of [false, true]) {
    assert.deepEqual(values(4, skip), expected[0]);
    assert.deepEqual(values(0, skip), expected[2]);
    assert.deepEqual(values(null, skip), expected[skip ? 3 : 2]);
  }
  assert.equal(groupScale(null, true).mean, 4/3);
  assert.equal(groupScale(null, false).mean, 1);
});
