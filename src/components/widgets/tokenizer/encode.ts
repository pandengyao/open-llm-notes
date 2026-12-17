import { buildTrace, label, hexBytes, type Rule, type Sample } from './trace.ts';

export interface Span { id: number; text: string; start: number; end: number }
export const qwenAsset = 'qwen3-c1899de.json.gz';
export interface QwenData {
  byteIds: number[];
  merges: [number, number, number][];
  added: [string, number][];
  classes: [string, string, string];
}
export interface BertData {
  vocab: Record<string, number>;
  added: [string, number][];
  classes: [string, string, string, string];
}
const encoder = new TextEncoder();

function specialPattern(added: [string, number][]) {
  return new RegExp('(' + added.map(([s]) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'g');
}

export function createQwen(data: QwenData) {
  const [letter, number, space] = data.classes;
  const notLetterNumber = '^' + letter + number;
  const whitespace = '[' + space + ']';
  const contraction = "'(?:[sSſ]|[tT]|[rR][eE]|[vV][eE]|[mM]|[lL][lL]|[dD])";
  const pattern = new RegExp(contraction + '|[^\\r\\n' + letter + number + ']?[' + letter + ']+|[' + number
    + ']| ?[' + notLetterNumber + space + ']+[\\r\\n]*|' + whitespace + '*[\\r\\n]+|'
    + whitespace + '+(?![^' + space + '])|' + whitespace + '+', 'gu');
  const special = new Map(data.added);
  const specials = specialPattern(data.added);
  const index = new Map<number, number>();
  const key = (left: number, right: number) => left * 262144 + right;
  for (const [rank, [left, right]] of data.merges.entries()) index.set(key(left, right), rank);

  return function encode(input: string) {
    const rawParts = input.split(specials).filter(Boolean);
    const segments = rawParts.flatMap(part => special.has(part) ? [part] : part.normalize('NFC').match(pattern) ?? []);
    const sample: Sample = { text: segments.join(''), segments, expected: [], specials: {} };
    const ids: Record<string, number> = {};
    const seen = new Map<number, Rule>();
    const tokens: { id: number; hex: string }[] = [];
    for (const [segment, part] of segments.entries()) {
      const literal = special.get(part);
      if (literal !== undefined) {
        const hex = hexBytes(part);
        sample.specials![segment] = literal;
        tokens.push({ id: literal, hex });
        continue;
      }
      const pieces = Array.from(encoder.encode(part), byte => {
        const hex = byte.toString(16).padStart(2, '0');
        const id = data.byteIds[byte];
        ids[hex] = id;
        return { hex, id };
      });
      // Select from the current adjacency each time. The rank map avoids scanning the full vocabulary.
      while (pieces.length > 1) {
        let best = Infinity, at = -1;
        for (let i = 0; i < pieces.length - 1; i++) {
          const a = pieces[i], b = pieces[i + 1];
          const rank = index.get(key(a.id, b.id));
          if (rank === undefined) continue;
          seen.set(rank, [a.hex, b.hex, rank]);
          if (rank < best) { best = rank; at = i; }
        }
        if (at < 0) break;
        const hex = pieces[at].hex + pieces[at + 1].hex;
        const id = data.merges[best][2];
        ids[hex] = id;
        pieces.splice(at, 2, { hex, id });
      }
      tokens.push(...pieces);
    }
    sample.expected = tokens.map(t => t.id);
    return { sample, tokens, ids, rules: [...seen.values()].sort((a, b) => a[2] - b[2]) };
  };
}

// The static opening and the live worker must replay the exact same byte merges.
export function replayQwen(encode: ReturnType<typeof createQwen>, input: string) {
  const { sample, ids, rules } = encode(input);
  const pieces = buildTrace(sample, rules, ids).frames.at(-1)!.pieces;
  if (pieces.map(p => p.id).join() !== sample.expected.join()) throw new Error('Inconsistent BPE replay');
  const tokens = pieces.map(({ id, start, end, hex, segment }) =>
    ({ id, start, end, hex, segment, text: label(hex) }));
  return { input, sample, ids, rules, tokens };
}

export function createWordPiece(data: BertData) {
  const [removed, whitespace, cjk, punctuation] = data.classes.map(chars => new RegExp('[' + chars + ']', 'u'));
  const special = new Map(data.added);
  const specials = specialPattern(data.added);
  const idFor = (name: string) => Object.hasOwn(data.vocab, name) ? data.vocab[name] : undefined;
  return function encode(text: string) {
    const output: Span[] = [];
    let offset = 0;
    for (const part of text.split(specials).filter(Boolean)) {
      const literal = special.get(part);
      if (literal !== undefined) {
        const end = offset + encoder.encode(part).length;
        output.push({ id: literal, text: part, start: offset, end });
        offset = end;
        continue;
      }
      let word: { char: string; start: number; end: number }[] = [];
      function flush() {
        if (!word.length) return;
        const pieces: Span[] = [];
        let start = 0;
        if (word.length <= 100) {
          for (; start < word.length;) {
            let end = word.length;
            for (; end > start; end--) {
              const label = (start ? '##' : '') + word.slice(start, end).map(c => c.char).join('');
              const id = idFor(label);
              if (id === undefined) continue;
              pieces.push({ id, text: label, start: word[start].start, end: word[end - 1].end });
              break;
            }
            if (end === start) break;
            start = end;
          }
        }
        if (start === word.length) output.push(...pieces);
        else output.push({ id: data.vocab['[UNK]'], text: '[UNK]', start: word[0].start, end: word.at(-1)!.end });
        word = [];
      }
      for (const char of part) {
        const span = { char, start: offset, end: offset + encoder.encode(char).length };
        offset = span.end;
        if (removed.test(char)) continue;
        if (whitespace.test(char)) { flush(); continue; }
        const isolated = cjk.test(char) || punctuation.test(char);
        if (isolated) flush();
        word.push(span);
        if (isolated) flush();
      }
      flush();
    }
    return output;
  };
}
