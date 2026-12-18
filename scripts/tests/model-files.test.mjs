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
  const entries = models.flatMap(m => {
    const url = pinned(m);
    const example = guideExample(url, sources);
    if (!example) return [];
    const { repo, sha } = sources[example.key];
    assert.equal(guideExample(url.replace(sha, sha.slice(0, 7)), sources), undefined);
    assert.equal(guideExample(url.replace(repo, repo + '-Base'), sources), undefined);
    return [[m.id, example.id]];
  });
  assert.deepEqual(entries.sort(), [['deepseek-v3', 'shards'], ['qwen4-35b-a3b', 'layers']]);
  assert.equal(profiles['qwen3-0.6b'].revision, sources['text-base'].sha);
  assert.notEqual(sources.text.sha, sources['text-base'].sha);
  const layers = json('public/snapshots/qwen4/config.json').text_config.layer_types;
  assert.deepEqual(layers, Array(10).fill(['linear_attention', 'linear_attention', 'linear_attention', 'full_attention']).flat());
  assert.deepEqual(layers.map(kind => kind === 'full_attention' ? 'qsa' : 'gated-deltanet'),
    json('src/data/layer-patterns.json')['qwen4-35b-a3b']);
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
