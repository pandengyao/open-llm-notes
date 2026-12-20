import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { models } from '../../src/data/models.ts';
import { guide, guideLookup, fileSections, guideExample } from '../../src/data/model-files.ts';

const json = path => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));
const { sources } = json('public/observations/sources.json');
const { tensors, examples } = json('public/observations/records.json');
const profiles = json('src/data/model-config-evidence.json');
const pinned = m => m.configUrl.replace('/main/', `/${profiles[m.id].revision}/`);

test('file lookups cover the exact directory without admitting a pending guide to general queries', () => {
  assert.equal(guide.status, 'TODO');
  assert.deepEqual(fileSections.flatMap(s => s.files).sort(), sources.text.members.slice().sort());
  for (const { id, files } of fileSections) {
    for (const filename of files) assert.equal(guideLookup(filename.toUpperCase()).id, id);
  }
  assert.equal(guideLookup('模型仓库').id, '');
  assert.equal(guideLookup(' model.safetensors.index.json ').id, 'shards');
  for (const query of ['', '模型', 'Qwen', '模型结构', 'config']) assert.equal(guideLookup(query), undefined);
});

test('a profile needs both the repository and the complete revision of its example', () => {
  const profileLinks = [];
  const entries = models.flatMap(m => {
    const url = pinned(m);
    const example = guideExample(url, sources);
    if (!example) return [];
    const { repo, sha } = sources[example.key];
    if (example.profile) profileLinks.push([m.id, example.id]);
    assert.equal(guideExample(url.replace(sha, sha.slice(0, 7)), sources), undefined);
    assert.equal(guideExample(url.replace(repo, repo + '-Base'), sources), undefined);
    return [[m.id, example.id]];
  });
  assert.deepEqual(entries.sort(), [['deepseek-v3', 'shards'], ['qwen4-35b-a3b', 'layers']]);
  assert.deepEqual(profileLinks, [['qwen4-35b-a3b', 'layers']]);
  assert.equal(profiles['qwen3-0.6b'].revision, sources['text-base'].sha);
  assert.notEqual(sources.text.sha, sources['text-base'].sha);
  const layers = json('public/snapshots/qwen4/config.json').text_config.layer_types;
  assert.deepEqual(layers, Array(10).fill(['linear_attention', 'linear_attention', 'linear_attention', 'full_attention']).flat());
  assert.deepEqual(layers.map(kind => kind === 'full_attention' ? 'qsa' : 'gated-deltanet'),
    json('src/data/layer-patterns.json')['qwen4-35b-a3b']);
});

test('Qwen3 head width is explicit and the projection shapes agree with the dialogue checkpoint', () => {
  const c = json('public/snapshots/text/config.json');
  const h = c.num_attention_heads, kv = c.num_key_value_heads, d = c.head_dim;
  assert.notEqual(c.hidden_size / h, d);
  assert.deepEqual([h / kv, h*d, kv*d, c.num_hidden_layers], [2, 2048, 1024, 28]);
  const shape = name => tensors.text[`model.layers.0.self_attn.${name}_proj.weight`].shape;
  assert.deepEqual(shape('q'), [h*d, c.hidden_size]);
  for (const k of ['k', 'v']) assert.deepEqual(shape(k), [kv*d, c.hidden_size]);
  assert.deepEqual(shape('o'), [c.hidden_size, h*d]);
});

test('changing the assistant prefix is independent of overriding the generation settings', () => {
  const gen = json('public/snapshots/text/generation_config.json');
  const cfg = json('public/snapshots/text/tokenizer_config.json');
  const ids = JSON.parse(examples.chat_ids.stdout.split('\n')[1]);
  assert.equal(cfg.added_tokens_decoder[151667].special, false);
  assert.deepEqual(ids.slice(-4).map(i => cfg.added_tokens_decoder[i]?.content ?? i), ['<think>', 271, '</think>', 271]);
  const defaults = [gen.temperature, gen.top_p, gen.top_k];
  assert.equal(gen.do_sample, true);
  assert.equal(Object.hasOwn(gen, 'min_p'), false);
  assert.deepEqual(gen.eos_token_id, [151645, 151643]);
  assert.deepEqual(examples.thinking.stdout.split('\n').map(line => line.split(' ').map(Number)),
    [[11, ...defaults], [15, ...defaults], [15, 0.7, 0.8, 20]]);
  assert.equal(guideLookup('README.md').id, 'readme');
  assert.equal(guideLookup('tokenizer_config.json').id, 'chat');
  assert.equal(guideLookup('generation_config.json').id, 'generation');
});

test('the same apple row has separate tensor-relative, payload-relative and file-relative offsets', () => {
  const id = Number(examples.single_file.stdout.split('\n').find(l => l.startsWith('苹果 ')).split(' ')[1]);
  const row = tensors.text['model.embed_tokens.weight'];
  const { hidden_size, vocab_size, tie_word_embeddings } = json('public/snapshots/text/config.json');
  assert.equal(tie_word_embeddings, true);
  assert.deepEqual(row.shape, [vocab_size, hidden_size]);
  assert.equal(row.dtype, 'BF16');
  const rowBytes = 2 * hidden_size;
  const matrix = id * rowBytes;
  const payload = row.data_offsets[0] + matrix;
  const file = 8 + sources.text.header.length + payload;
  assert.deepEqual([id, matrix, payload, file, file + rowBytes], [104167, 213334016, 524498944, 524534504, 524536552]);
  const headerDelta = sources.text.header.length - sources['text-base'].header.length;
  assert.equal(headerDelta + vocab_size * rowBytes, 1503300328 - 1192135096);
});
