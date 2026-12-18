import { createQwen, replayQwen, qwenAsset, type QwenData } from './encode';
import type { Preview } from './tutorial';

async function asset<T>(path: string) {
  const response = await fetch(import.meta.env.BASE_URL + 'tokenizer-data/' + path);
  if (!response.ok) throw new Error('Tokenizer asset unavailable');
  const payload = new Uint8Array(await response.arrayBuffer());
  // Some static servers already send .gz as Content-Encoding: gzip.
  if (payload[0] !== 0x1f || payload[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(payload)) as T;
  const json = new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'));
  return (await new Response(json).json()) as T;
}

// This workbench displays only Qwen. WordPiece comparison fixtures and the
// independent encoder do not belong on the critical path for a free-form input.
let ready: Promise<ReturnType<typeof createQwen>> | undefined;
self.onmessage = async ({ data }: MessageEvent<{ input: string; revision: number }>) => {
  const { input, revision } = data;
  try {
    const qwen = await (ready ??= asset<QwenData>(qwenAsset).then(createQwen));
    const { sample, tokens } = replayQwen(qwen, input);
    const result: Preview = { input, sample, tokens };
    self.postMessage({ revision, result });
  } catch {
    ready = undefined;
    self.postMessage({ revision, error: true });
  }
};
