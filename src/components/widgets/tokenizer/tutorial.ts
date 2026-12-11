import { writable } from 'svelte/store';
import fixtures from './tutorial-fixtures.json';
import { buildTrace, hexBytes, label, type Rule, type Sample } from './trace';
import type { Span } from './encode';

export type Token = Span & { hex: string; segment: number };
export interface Result {
  input: string;
  sample: Sample;
  tokens: Token[];
  wordpieces: Span[];
  ids: Record<string, number>;
  rules: Rule[];
}

export const presets = [
  { input: '大语言模型', label: '短语' },
  { input: '人工智能', label: '多字合一' },
  { input: '人工智能正在改变世界', label: '句子边界' },
  { input: '模型42，启动！', label: '正则预切分' },
  { input: 'Hello, 世界! 👋', label: '中英混合' },
  { input: '龘', label: '生僻字' },
  { input: "Tokenization isn't trivial.", label: '英文子词' },
];

export function presetResult(input: string): Result | undefined {
  const sample = fixtures.samples.find(s => s.text === input);
  const reference = fixtures.wordpieces as Record<string, Span[]>;
  if (!sample || !reference[input]) return;
  const rules = fixtures.merges as Rule[];
  const pieces = buildTrace(sample, rules, fixtures.ids).frames.at(-1)!.pieces;
  return {
    input, sample, rules, ids: fixtures.ids, wordpieces: reference[input],
    tokens: pieces.map(({ id, start, end, hex, segment }) =>
      ({ id, start, end, hex, segment, text: label(hex) })),
  };
}

export const defaultResult = presetResult(presets[0].input)!;
export const lesson = writable({ result: defaultResult, selected: -1, revision: 0 });
export const bytes = (text: string) => hexBytes(text).length / 2;
export const formatBytes = (hex: string) => (hex.match(/../g) ?? []).join(' ').toUpperCase();

// Repeated IDs share a color within the same input and across its linked figures.
export function pieceTone(tokens: { id: number }[], index: number) {
  const ids = [...new Set(tokens.map(token => token.id))];
  return 'var(--c-obj-' + (ids.indexOf(tokens[index].id) % 4 + 1) + ')';
}

export function showResult(result: Result, selected = -1) {
  lesson.update(previous => ({ result, selected, revision: previous.revision + 1 }));
}
