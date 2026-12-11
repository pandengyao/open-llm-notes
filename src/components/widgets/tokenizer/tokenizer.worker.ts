import { createQwen, createWordPiece, type BertData, type QwenData } from './encode';
import { buildTrace, label } from './trace';
import type { Result } from './tutorial';

async function asset<T>(path: string) {
  const response = await fetch(import.meta.env.BASE_URL + 'tokenizer-data/' + path);
  if (!response.ok) throw new Error('Tokenizer asset unavailable');
  const payload = new Uint8Array(await response.arrayBuffer());
  // Some static servers already send .gz as Content-Encoding: gzip.
  if (payload[0] !== 0x1f || payload[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(payload)) as T;
  const json = new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'));
  return (await new Response(json).json()) as T;
}

let ready: Promise<[ReturnType<typeof createQwen>, ReturnType<typeof createWordPiece>]> | undefined;
function engines() {
  return ready ??= Promise.all([
    asset<QwenData>('qwen3-c1899de.json.gz').then(createQwen),
    asset<BertData>('mbert-3f076fd.json.gz').then(createWordPiece),
  ]).catch(error => { ready = undefined; throw error; });
}
self.onmessage = async ({ data }: MessageEvent<{ input: string; revision: number }>) => {
  const { input, revision } = data;
  try {
    const [qwen, wordpiece] = await engines();
    const { sample, ids, rules } = qwen(input);
    const pieces = buildTrace(sample, rules, ids).frames.at(-1)!.pieces;
    if (pieces.map(p => p.id).join() !== sample.expected.join()) throw new Error('Inconsistent BPE replay');
    const result: Result = {
      input, sample, ids, rules, wordpieces: wordpiece(sample.text),
      tokens: pieces.map(({ id, start, end, hex, segment }) =>
        ({ id, start, end, hex, segment, text: label(hex) })),
    };
    self.postMessage({ revision, result });
  } catch {
    self.postMessage({ revision, error: true });
  }
};
