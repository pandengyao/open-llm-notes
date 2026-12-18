import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { createQwen, createWordPiece, replayQwen } from '../../src/components/widgets/tokenizer/encode.ts';
import { buildTrace, hexBytes, label } from '../../src/components/widgets/tokenizer/trace.ts';
import { mergeTrace, chatTokens } from '../../src/lib/tokenizer-story.ts';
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

const story = JSON.parse(read('../../src/data/tokenizer-figures.json'));

test('recount weighted within-word pairs, break ties locally and replay all eight rules', () => {
  const { train } = story;
  assert.deepEqual(train.corpus, [['low', 5], ['lower', 2], ['newest', 6], ['widest', 3]]);
  const corpus = train.corpus.map(([word, count]) => [[...word], count]);
  const length = () => corpus.reduce((n, [word, count]) => n + word.length * count, 0);
  const lengths = [length()], ties = [];
  for (const [i, round] of train.rounds.entries()) {
    assert.deepEqual(round.before, corpus);
    const counts = new Map();
    for (const [symbols, count] of corpus) {
      for (let j = 1; j < symbols.length; j++) {
        const key = `${symbols[j-1]} ${symbols[j]}`;
        counts.set(key, (counts.get(key) ?? 0) + count);
      }
    }
    const max = Math.max(...counts.values());
    const best = [...counts.keys()].filter(k => counts.get(k) === max).sort();
    if (!i) assert.deepEqual([best, max], [['e s', 's t'], 9]);
    if (best.length > 1) ties.push(i + 1);
    assert.equal(round.count, max);
    assert.equal(round.pick.join(' '), best[0]);
    assert.deepEqual(round.ties, best.map(k => k.split(' ')));
    for (const [symbols] of corpus) {
      for (let j = 0; j + 1 < symbols.length; j++) {
        if (symbols.slice(j, j + 2).join(' ') === best[0]) symbols.splice(j, 2, round.pick.join(''));
      }
    }
    assert.equal(lengths.at(-1) - length(), train.saved[i]);
    lengths.push(length());
  }
  assert.deepEqual(ties, [1, 3, 5, 6, 8]);
  assert.deepEqual(lengths, [79, 70, 61, 54, 47, 41, 35, 29, 26]);
  assert.deepEqual(lengths, train.lens);
  assert.deepEqual(corpus, train.after);
});

test('completed merges and displayed final spans agree with the pinned byte-level replay', () => {
  const { steps } = story.toyEncode[0];
  const toy = mergeTrace(steps, steps.map((_, i) => i), ['word', 'suffix']);
  assert.deepEqual(toy.map(row => row.rank), [undefined, 1, 2, 3, 4]);
  for (const row of toy.slice(1)) assert.deepEqual(story.train.rounds[row.rank - 1].pick, row.pair);
  const text = ' unbelievably';
  const trace = story.encode.find(e => e.text === '␣unbelievably');
  const rows = mergeTrace(trace.steps, [0, 4, 8, 11], trace.ids);
  assert.deepEqual(rows.map(r => r.completed), [0, 4, 8, 11]);
  assert.deepEqual(rows.map(r => r.items.filter(t => t.isNew).map(t => t.t)), [
    [], ['un', 'el', 'ab', 'ly'], ['␣un', 'bel', 'ie', 'ably'], ['␣unbelie', 'vably'],
  ]);
  const { sample, ids, rules } = qwen(text);
  const { frames } = buildTrace(sample, rules, ids);
  assert.deepEqual(sample.expected, [38937, 88134]);
  for (const row of rows) {
    assert.deepEqual(row.items.flatMap(item => Array(item.width).fill(item.owner)),
      [...Array(8).fill(38937), ...Array(5).fill(88134)]);
    assert.deepEqual(row.items.map(item => item.t.replace('␣', ' ')),
      frames[row.completed].pieces.map(piece => Buffer.from(piece.hex, 'hex').toString()));
  }
  assert.notDeepEqual(qwen(text.trim()).sample.expected, sample.expected);
  assert.deepEqual(['is', ' is'].map(input => qwen(input).sample.expected), [[285], [374]]);
});

test('template fields, special flags and content IDs are different properties', () => {
  const { tokenizer } = JSON.parse(read('../../public/observations/records.json'));
  const { added_tokens_decoder } = JSON.parse(read('../../public/snapshots/text/tokenizer_config.json'));
  const tokens = chatTokens(tokenizer, added_tokens_decoder);
  assert.deepEqual(tokens.map(t => t.id), qwen(tokenizer.prompt).sample.expected);
  assert.equal(tokens.map(t => t.text).join(''), tokenizer.prompt);
  assert.deepEqual(tokens.filter(t => t.role === 'content').map(t => t.id), qwen(tokenizer.message[0].content).sample.expected);
  assert.deepEqual(tokens.filter(t => t.special).map(t => t.id), [151644, 151645, 151644]);
  assert.deepEqual(tokens.filter(t => t.role === 'thinking').map(t => t.id), [151667, 151668]);
  assert.deepEqual(['content', 'boundary', 'role', 'newline', 'thinking'].map(role => tokens.filter(t => t.role === role).length), [4, 3, 2, 5, 2]);
});

test('Home completion re-encodes both rows: a merged final token versus one new ID', async () => {
  const { modelDiagramText } = await import('../../src/i18n/model-diagram.ts');
  const { exampleTokens, completions } = modelDiagramText('zh');
  const prefix = exampleTokens.join('');
  const encode = input => replayQwen(qwen, input).tokens.map(({ text, id }) => [text, id]);
  const original = encode(prefix);
  assert.deepEqual(original.map(([piece]) => piece), exampleTokens);
  assert.deepEqual(original.map(([, id]) => id), [35946, 104373, 99565, 99593, 21894]);
  const endings = {
    书: [...original.slice(0, -1), ['本书', 101602]],
    小说: [...original, ['小说', 104032]],
    漫画: [...original, ['漫画', 107006]],
  };
  assert.deepEqual(completions, Object.keys(endings));
  for (const ending of completions) assert.deepEqual(encode(prefix + ending), endings[ending]);
});

test('The apple suffix survives both priority orders and decode loses the concatenation boundary', () => {
  const phrase = '喜欢吃苹果', text = '我' + phrase;
  const ids = (input, tokenizer = qwen) => replayQwen(tokenizer, input).sample.expected;
  for (const input of [phrase, text]) assert.deepEqual(qwen(input).sample.segments, [input]);
  const joined = [...ids('我'), ...ids(phrase)];
  const canonical = ids(text);
  assert.deepEqual(joined, [35946, 115844, 104167]);
  assert.deepEqual(canonical, [109366, 99405, 104167]);
  const pieces = new Map(qwen('我').tokens.map(p => [p.id, p.hex]));
  for (const input of [phrase, text]) for (const p of qwen(input).tokens) pieces.set(p.id, p.hex);
  const decode = seq => Buffer.from(seq.map(i => pieces.get(i)).join(''), 'hex').toString();
  assert.equal(decode(joined), text);
  assert.deepEqual(ids(decode(joined)), canonical);
  assert.deepEqual(ids(decode(canonical)), canonical);
  const merges = qwenData.merges.slice();
  const [i, j] = [109111 - 1, 115589 - 1];
  assert.deepEqual(merges[i], [35946, 99729, 109366]);
  assert.deepEqual(merges[j], [99729, 99405, 115844]);
  [merges[i], merges[j]] = [merges[j], merges[i]];
  const control = createQwen({ ...qwenData, merges });
  assert.deepEqual(ids(text, control), joined);
  const sentence = text + '。Tokenization is unbelievably useful.';
  assert.deepEqual(ids(sentence, control), [...joined, ...ids(sentence).slice(3)]);
  assert.deepEqual(ids(sentence), story.cuts.bpeIds);
  assert.deepEqual(story.pretok.chunks.map(c => c.tokens.length), [3, 3, 1, 2, 1, 1]);
  const count = n => createQwen({ ...qwenData, merges: qwenData.merges.slice(0, n) })(sentence).tokens.length;
  assert.deepEqual([0, 1, 7, 8].map(count), [57, 57, 57, 56]);
});

test('Newlines including the final pair survive the same replay as the template', () => {
  const { prompt, ids } = JSON.parse(read('../../public/observations/records.json')).tokenizer;
  assert.equal(Buffer.byteLength(prompt), 90);
  assert.equal(prompt.split('\n').length - 1, 7);
  assert.ok(prompt.endsWith('\n\n'));
  for (const [text, expected] of [['a\nb', [64, 198, 65]], ['a\nb\n\n', [64, 198, 65, 271]], [prompt, ids]]) {
    const { tokens } = replayQwen(qwen, text);
    assert.deepEqual(tokens.map(t => t.id), expected);
    assert.equal(Buffer.from(tokens.map(t => t.hex).join(''), 'hex').toString(), text);
  }
});
