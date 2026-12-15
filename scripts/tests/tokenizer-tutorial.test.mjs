import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { createQwen, createWordPiece } from '../../src/components/widgets/tokenizer/encode.ts';
import { buildTrace, hexBytes, label } from '../../src/components/widgets/tokenizer/trace.ts';
import { traces } from '../../src/figures/traces.ts';

const read = path => readFileSync(new URL(path, import.meta.url));
const parseAsset = name => JSON.parse(gunzipSync(read('../../public/tokenizer-data/' + name + '.json.gz')));
const qwenData = parseAsset('qwen3-c1899de');
const qwen = createQwen(qwenData);
const bert = createWordPiece(parseAsset('mbert-3f076fd'));
const cases = JSON.parse(read('../tokenizer/tutorial-cases.json'));
const fixture = JSON.parse(read('../../src/components/widgets/tokenizer/tutorial-fixtures.json'));

test('merge rank and product ID agree in the pinned vocabulary but need not agree for abc', () => {
  assert.equal(qwenData.merges.length, 151387);
  assert.ok(qwenData.merges.every(([, , id], i) => id === 256 + i));
  const byteIds = qwenData.byteIds.slice();
  byteIds.splice(97, 3, 1, 2, 3);
  const ab = [1, 2, 8], bc = [2, 3, 6];
  for (const [i, merges] of [[ab, bc], [bc, ab]].entries()) {
    const encode = createQwen({ ...qwenData, byteIds, merges });
    const [input, pieces, ids] = traces.tokenizer.values[i];
    const result = encode(input);
    assert.equal(result.tokens.map(t => Buffer.from(t.hex, 'hex').toString()).join(' · '), pieces);
    assert.equal(result.sample.expected.join(', '), ids);
  }
});

test('Browser encoders reproduce both pinned tokenizers on presets, normalization and Unicode edge cases', () => {
  for (const expected of cases) {
    const name = JSON.stringify(expected.input);
    const { sample, tokens, ids, rules } = qwen(expected.input);
    assert.equal(sample.text, expected.text, name);
    assert.deepEqual(sample.expected, expected.ids, name);
    assert.deepEqual(tokens.map(t => t.hex), expected.hex, name);
    assert.deepEqual(bert(sample.text), expected.wordpieces, name);
    const { frames } = buildTrace(sample, rules, ids);
    assert.deepEqual(frames.at(-1).pieces.map(p => p.id), expected.ids, name);
    for (const frame of frames) {
      assert.equal(frame.pieces.map(t => t.hex).join(''), hexBytes(sample.text), name);
      assert.ok(frame.joined.every(p => p.parents[0].segment === p.parents[1].segment), name);
    }
  }
});

test('Static presets match the same official results shown by free input', () => {
  for (const [input, spans] of Object.entries(fixture.wordpieces)) {
    const expected = cases.find(c => c.input === input);
    const sample = fixture.samples.find(s => s.text === input);
    const { frames } = buildTrace(sample, fixture.merges, fixture.ids);
    assert.deepEqual(frames.at(-1).pieces.map(p => p.id), expected.ids, input);
    assert.deepEqual(frames.at(-1).pieces.map(p => p.hex), expected.hex, input);
    assert.deepEqual(sample.segments, qwen(input).sample.segments, input);
    assert.deepEqual(spans, expected.wordpieces, input);
  }
});

test('Aligned character and token lanes fit common presets without losing split-character links', async () => {
  const { mapLayout } = await import('../../src/components/widgets/tokenizer/map-layout.ts');
  const segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' });
  for (const input of ['大语言模型','模型42，启动！','Hello, 世界! 👋',"Tokenization isn't trivial.",'龘','']) {
    const { sample, ids, rules } = qwen(input);
    const tokens = buildTrace(sample,rules,ids).frames.at(-1).pieces.map(p => ({ ...p, text: label(p.hex) }));
    let offset = 0;
    const units = [...segmenter.segment(sample.text)].map(({ segment }) => {
      const start = offset;
      offset += Buffer.byteLength(segment);
      return { start, end:offset, text:segment };
    });
    const map = mapLayout(units,tokens);
    assert.ok(map.minimum < 690, input);
    assert.equal(map.columns.match(/minmax/g)?.length ?? 0, offset);
    assert.equal(new Set(map.links.map(l => l.index)).size, tokens.length);
    if (input==='大语言模型') {
      const wide = mapLayout(units, tokens, 750);
      assert.equal(new Set(wide.columns.split(' ')).size, 1, 'short phrase should keep an equal byte scale');
    }
    if (input==='龘') assert.equal(map.links.length, 2);
  }
});
