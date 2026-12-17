import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
const domains = ['brand', 'architecture', 'systems', 'training'];
const series = [1, 2, 3, 4].map(i => `c-obj-${i}`);
const parse = block => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*#([a-f0-9]{6});/gi)]
  .map(([, key, hex]) => [key, hex.match(/../g).map(channel => parseInt(channel, 16))]));

// Convert sRGB to relative luminance *after* compositing the accent wash in sRGB.
function luminance(channels) {
  const [r, g, b] = channels.map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return .2126*r + .7152*g + .0722*b;
}
const wash = Number(css.match(/--accent-wash:\s*color-mix\(in srgb, var\(--accent\) ([\d.]+)%/)?.[1]) / 100;
for (const mode of ['light', 'dark']) {
  const selector = mode === 'light' ? ':root {' : ":root[data-theme='dark'] {";
  const block = css.split(selector)[1].split('}')[0];
  const palette = parse(block);
  function contrast(fg, bg, target = 4.5) {
    const a = luminance(palette[fg]) + .05;
    const b = luminance(typeof bg === 'string' ? palette[bg] : bg) + .05;
    const ratio = Math.max(a, b) / Math.min(a, b);
    assert.ok(ratio >= target, `${mode}: ${fg} on ${bg} has ${ratio.toFixed(2)}:1; expected ${target}:1`);
  }
  test(`${mode}: reading text, syntax and selected controls retain contrast`, () => {
    for (const bg of ['bg', 'surface', 'side-bg']) {
      for (const fg of ['ink', 'text', 'soft', 'faint', ...domains]) contrast(fg, bg);
    }
    for (const color of domains) {
      const tint = palette.surface.map((x, i) => x * (1-wash) + palette[color][i] * wash);
      contrast(color, tint);
      contrast('soft', tint);
      contrast('on-accent', color);
    }
    for (const role of ['text', 'muted', 'keyword', 'function', 'number', 'string']) contrast(`code-${role}`, 'code-bg');
  });
  test(`${mode}: sky controls and re-tokenized output have readable states`, () => {
    for (const bg of ['surface', 'control-bg', 'diagram-bg', 'control-hover']) {
      for (const fg of ['control-ink', 'ink', 'brand']) contrast(fg, bg);
      contrast('control-edge', bg, 3);
    }
    contrast('sky', 'bg');
    contrast('ink', 'control-picked');
    contrast('brand', 'control-picked', 3);
    contrast('ink', 'change-fill');
    contrast('change-edge', 'change-fill', 3);
    contrast('change-edge', 'diagram-bg', 3);
  });
  test(`${mode}: diagram labels and data marks have separate contrast budgets`, () => {
    for (const bg of ['surface', 'fig-fill']) {
      for (const fg of ['fig-ink', 'fig-text', 'c-query', 'c-key-ink', 'c-value-ink', 'c-residual-ink',
        'c-attention', 'c-ffn', ...series.map(k => `${k}-ink`)]) contrast(fg, bg);
      for (const mark of ['c-query', 'c-key', 'c-value', 'c-residual', 'c-flow', 'c-positive', 'c-negative', ...series]) {
        contrast(mark, bg, 3);
      }
    }
  });
  test(`${mode}: subject paper and technical objects remain independent`, () => {
    for (const name of ['architecture', 'systems', 'training']) {
      contrast('ink', `${name}-paper`);
      contrast('c-flow', `${name}-paper`, 3);
    }
    for (const [object, stroke] of [
      ['attention', 'c-attention'], ['ffn', 'c-ffn'], ['norm', 'c-norm-edge'],
      ['residual', 'c-residual'], ['output', 'c-embedding'], ['token', 'c-token-edge'],
    ]) {
      contrast('ink', `c-${object}-fill`);
      contrast(stroke, `c-${object}-fill`, 3);
      contrast(stroke, 'c-layer-fill', 3);
    }
    for (const mark of ['latent', 'compress', 'linear', 'sparse', 'window', 'reindex', 'reuse']) {
      contrast(`tone-${mark}`, 'bg', 3);
      contrast(`tone-${mark}`, 'surface', 3);
    }
  });
  test(`${mode}: full groups and extra positions have readable, distinct labels and edges`, () => {
    for (const role of ['block', 'tail']) {
      for (const bg of ['bg', 'diagram-bg', `c-${role}-input`, `c-${role}-fill`]) {
        contrast(`c-${role}-ink`, bg);
        contrast(`c-${role}-edge`, bg, 3);
      }
    }
    contrast('fig-edge', 'fig-fill', 3);
    assert.notDeepEqual(palette['c-block-fill'], palette['c-tail-fill']);
    if (mode === 'light') {
      assert.deepEqual(palette['c-block-fill'], [188, 217, 255]);
      assert.deepEqual(palette['c-tail-fill'], [255, 220, 140]);
    }
  });
  test(`${mode}: both continuous heat scales retain readable numeric ink without contrast-color()`, () => {
    for (const [base, key] of [['fig-fill', 'heat-pivot'], ['surface', 'heat-surface-pivot']]) {
      const pivot = Number(block.match(new RegExp(`--${key}:\\s*([.\\d]+);`))?.[1]);
      assert.ok(pivot > 0 && pivot < 1);
      for (let i = 0; i <= 1000; i++) {
        const value = i / 1000;
        const cell = palette[base].map((c, j) => Math.round(c * (1-value) + palette['fig-ink'][j] * value));
        contrast(value > pivot ? 'heat-on-high' : 'heat-on-low', cell);
      }
    }
  });
}
