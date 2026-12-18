// Build the opening rows with the worker's pinned BPE. The island receives only
// these short results, not the vocabulary or a second handwritten token table.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { modelDiagramText } from '../i18n/model-diagram';
import type { Locale } from '../i18n';
import { createQwen, replayQwen, qwenAsset } from '../components/widgets/tokenizer/encode';

let encoder: ReturnType<typeof createQwen> | undefined;
function load() {
  const bytes = readFileSync(`public/tokenizer-data/${qwenAsset}`);
  return createQwen(JSON.parse(gunzipSync(bytes).toString('utf8')));
}

export function preview(input: string) {
  const { sample, tokens } = replayQwen(encoder ??= load(), input);
  return { input, sample, tokens };
}

export function completionExample(locale: Locale) {
  const { exampleTokens, completions } = modelDiagramText(locale);
  const original = preview(exampleTokens.join(''));
  const choices = completions.map(ending => ({ ending, row: preview(original.input + ending) }));
  return { original, choices };
}
