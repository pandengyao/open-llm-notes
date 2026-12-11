// Drawing toolkit for illustrations. Every component illustration is built from these primitives, so line widths, font sizes, corner radii and colors stay consistent.
// The canvas is always 240 × 150.

type Val = string | number | undefined | false;
const attrs = (a: Record<string, Val>) =>
  Object.entries(a)
    .filter(([, v]) => v !== undefined && v !== false)
    .map(([k, v]) => `${k}="${typeof v === 'number' ? +v.toFixed(2) : v}"`)
    .join(' ');
const el = (tag: string, a: Record<string, Val>, inner?: string) =>
  inner === undefined ? `<${tag} ${attrs(a)}/>` : `<${tag} ${attrs(a)}>${inner}</${tag}>`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const W = 240;
export const H = 150;

// Font-size multiplier for card thumbnails. With 6 cards per row on the home page an illustration is only about 194px wide, so 11.5 text at original size shrinks to just over 9px and becomes hard to read;
// thumbnails enlarge text by this factor (shapes unchanged) so on-screen text is at least 11px. Wrap sizes in thumbScale() when drawing
let TS = 1;
export function thumbScale<T>(k: number, fn: () => T): T { const old = TS; TS = k; try { return fn(); } finally { TS = old; } }

// Colors: concept colors denote only their own concept (Q, K, V, the residual stream and linear-attention state, failure).
// Distinguishing colors o1–o4 only tell apart individuals of the same kind within one figure (tokens, phrases, requests, experts, tiles, frequency bands…); they carry no concept;
// when a figure uses concept colors, avoid distinguishing colors of the same hue family (o1 sky blue↔Q, o2 amber↔K, o4 yellow-green↔V, o3 rose↔failure red).
export const C = {
  q: 'var(--c-query)',
  k: 'var(--c-key)',
  v: 'var(--c-value)',
  r: 'var(--c-residual)',
  bad: 'var(--c-bad)',
  good: 'var(--c-good)',
  ink: 'var(--fig-ink)',
  soft: 'var(--fig-soft)',
  line: 'var(--fig-line)',
  fill: 'var(--fig-fill)',
  paper: 'var(--surface)',
  o1: 'var(--c-obj-1)',
  o2: 'var(--c-obj-2)',
  o3: 'var(--c-obj-3)',
  o4: 'var(--c-obj-4)',
};
// Distinguishing colors are assigned in fixed order: the i-th individual (counting from 0). Beyond 4, use them only to mark adjacent boundaries (e.g. neighboring tokens in tokenization), cycling through them
export const OBJ = [C.o1, C.o2, C.o3, C.o4];

// Text colors: concept colors and secondary gray switch to a darker step of the same hue when used for text (reaching 4.5 contrast in light mode); in dark mode they match the original colors
const inkOf: Record<string, string> = {
  [C.soft]: 'var(--fig-text)',
  [C.k]: 'var(--c-key-ink)',
  [C.v]: 'var(--c-value-ink)',
  [C.bad]: 'var(--c-bad-ink)',
  [C.r]: 'var(--c-residual-ink)',
  [C.o1]: 'var(--c-obj-1-ink)',
  [C.o2]: 'var(--c-obj-2-ink)',
  [C.o3]: 'var(--c-obj-3-ink)',
  [C.o4]: 'var(--c-obj-4-ink)',
};
const textFill = (f: string) => inkOf[f] ?? f;

interface Paint { fill?: string; op?: number; stroke?: string; sw?: number; dash?: string; sop?: number }

export function box(x: number, y: number, w: number, h: number, o: Paint & { r?: number } = {}) {
  return el('rect', {
    x, y, width: w, height: h, rx: o.r ?? 2.5,
    fill: o.fill ?? 'none', 'fill-opacity': o.op,
    stroke: o.stroke, 'stroke-width': o.stroke ? (o.sw ?? 1.25) : undefined,
    'stroke-dasharray': o.dash, 'stroke-opacity': o.sop,
  });
}

export function line(x1: number, y1: number, x2: number, y2: number, o: Paint = {}) {
  return el('line', {
    x1, y1, x2, y2, stroke: o.stroke ?? C.line, 'stroke-width': o.sw ?? 1.25,
    'stroke-linecap': 'round', 'stroke-dasharray': o.dash, 'stroke-opacity': o.sop,
  });
}

export function path(d: string, o: Paint = {}) {
  return el('path', {
    d, fill: o.fill ?? 'none', 'fill-opacity': o.op,
    stroke: o.stroke ?? C.line, 'stroke-width': o.sw ?? 1.25,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    'stroke-dasharray': o.dash, 'stroke-opacity': o.sop,
  });
}

export function dot(cx: number, cy: number, r: number, o: Paint = {}) {
  return el('circle', {
    cx, cy, r, fill: o.fill ?? C.ink, 'fill-opacity': o.op,
    stroke: o.stroke, 'stroke-width': o.stroke ? (o.sw ?? 1.25) : undefined, 'stroke-dasharray': o.dash,
  });
}

// Arrowed line: a small solid triangular arrowhead, matching paper figures (every source surveyed used solid arrowheads).
// Use it for data flow; relations such as “共用” (shared) or “对应” (corresponds to) use link(), which has no arrowhead.
export function arrow(x1: number, y1: number, x2: number, y2: number, o: Paint & { head?: number } = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const h = o.head ?? 4.5;
  const bx = x2 - ux * h, by = y2 - uy * h;
  const px = -uy * h * 0.5, py = ux * h * 0.5;
  const col = o.stroke ?? C.soft;
  return line(x1, y1, bx + ux * 0.5, by + uy * 0.5, { ...o, stroke: col })
    + el('path', { d: `M ${bx + px} ${by + py} L ${x2} ${y2} L ${bx - px} ${by - py} Z`, fill: col, 'fill-opacity': o.sop });
}

// Thin dotted line for “共用” / “对应” relations, no arrowhead
export function link(x1: number, y1: number, x2: number, y2: number, o: Paint = {}) {
  return line(x1, y1, x2, y2, { stroke: o.stroke ?? C.soft, sw: o.sw ?? 1.25, dash: o.dash ?? '2 2.4' });
}

// Cached items are drawn with diagonal hatching (as in DeepSeek-V2, Figure 3). The hatch pattern is defined in svg().
// tint: which individual this cache block belongs to (a distinguishing color), laid as a faint fill under the hatching; omitted, the block looks as before
export function cached(x: number, y: number, w: number, h: number, o: { fill?: string; r?: number; tint?: string; op?: number } = {}) {
  return box(x, y, w, h, { fill: o.fill ?? C.paper, stroke: C.ink, sw: 1.1, r: o.r ?? 2 })
    + (o.tint ? box(x, y, w, h, { fill: o.tint, op: o.op ?? 0.28, r: o.r ?? 2 }) : '')
    + box(x, y, w, h, { fill: 'url(#hatch)', r: o.r ?? 2 });
}

// Legend: a small hatched square plus text, drawn at the figure's bottom-right
export function legendCached(x: number, y: number, label = '推理时缓存') {
  return `<g class="aux">${cached(x, y - 8, 9, 9, { r: 1.5 }) + text(x + 13, y, label, { size: 11.5, anchor: 'start', fill: C.soft })}</g>`;
}

// Operators that change length or dimension are drawn as trapezoids (compression, projection, selection). w0 is the left height, w1 the right height
export function trap(x: number, y: number, w: number, h0: number, h1: number, o: Paint = {}) {
  const c0 = y, c1 = y;  // vertically centered on y
  return path(`M ${x} ${c0 - h0 / 2} L ${x + w} ${c1 - h1 / 2} L ${x + w} ${c1 + h1 / 2} L ${x} ${c0 + h0 / 2} Z`, { fill: o.fill ?? C.fill, stroke: o.stroke ?? C.line, sw: o.sw ?? 1.1 });
}

// Small bar chart for scores or routing scores: selected bars are solid, the rest faint
export function bars(x: number, y: number, vals: number[], o: { w?: number; gap?: number; h?: number; pick?: number[]; fill?: string } = {}) {
  const w = o.w ?? 5, gap = o.gap ?? 2, H = o.h ?? 18;
  return vals.map((v, i) => box(x + i * (w + gap), y + H - v * H, w, Math.max(v * H, 1), {
    fill: o.fill ?? C.ink, op: o.pick?.includes(i) ? 0.9 : 0.22, r: 0.8,
  })).join('');
}

// A vector drawn as a rounded bar divided into cells (as in papers), optionally with an ellipsis in the middle
export function bar(x: number, y: number, n: number, o: { dir?: 'v' | 'h'; cell?: number; fill?: string; op?: number | ((i: number) => number); stroke?: string; hatch?: boolean } = {}) {
  const cell = o.cell ?? 7;
  const len = n * cell, W = o.dir === 'h' ? len : cell + 2, Hh = o.dir === 'h' ? cell + 2 : len;
  let s = box(x, y, W, Hh, { fill: C.paper, stroke: o.stroke ?? C.ink, sw: 1, r: 2.5 });
  for (let i = 0; i < n; i++) {
    const op = typeof o.op === 'function' ? o.op(i) : o.op ?? 0.75;
    const cx = o.dir === 'h' ? x + i * cell + 1 : x + 1.5;
    const cy = o.dir === 'h' ? y + 1.5 : y + i * cell + 1;
    s += box(cx, cy, o.dir === 'h' ? cell - 2 : cell - 1, o.dir === 'h' ? cell - 1 : cell - 2, { fill: o.fill ?? C.ink, op, r: 1 });
  }
  if (o.hatch) s += box(x, y, W, Hh, { fill: 'url(#hatch)', r: 2.5 });
  return s;
}

type Font = 'ui' | 'math' | 'serif' | 'mono';
const fonts: Record<Font, string> = {
  ui: 'var(--font-ui)',
  math: "KaTeX_Math, 'Times New Roman', serif",
  serif: 'var(--font-serif)',
  mono: 'var(--font-code)',
};

// aux: supplementary note. Hidden in card thumbnails (too small to read), shown in the illustration overview and on component pages
// fixed: text sits inside a fixed-size cell (tokenizer boxes, logical block indices in the page table), so it is not enlarged in thumbnails either, lest it overflow the cell
export function text(x: number, y: number, s: string, o: { size?: number; fill?: string; anchor?: 'start' | 'middle' | 'end'; weight?: number; font?: Font; aux?: boolean; fixed?: boolean } = {}) {
  const font = o.font ?? 'ui';
  return el('text', {
    class: o.aux ? 'aux' : undefined, x, y, 'font-size': (o.size ?? 12) * (o.fixed ? 1 : TS), fill: textFill(o.fill ?? C.soft),
    'text-anchor': o.anchor ?? 'middle', 'font-weight': o.weight,
    'font-family': fonts[font], 'font-style': font === 'math' ? 'italic' : undefined,
  }, esc(s));
}

// One line of text in several colored segments (e.g. “行” and “列” in “（行, 列）” each get their own distinguishing color). parts is [text, color]; color defaults to o.fill
export function spans(x: number, y: number, parts: [string, string?][], o: { size?: number; fill?: string; anchor?: 'start' | 'middle' | 'end'; font?: Font; aux?: boolean; fixed?: boolean } = {}) {
  const font = o.font ?? 'ui';
  const inner = parts.map(([s, f]) => `<tspan fill="${textFill(f ?? o.fill ?? C.soft)}">${esc(s)}</tspan>`).join('');
  return el('text', {
    class: o.aux ? 'aux' : undefined, x, y, 'font-size': (o.size ?? 12) * (o.fixed ? 1 : TS),
    'text-anchor': o.anchor ?? 'middle', 'font-family': fonts[font], 'font-style': font === 'math' ? 'italic' : undefined,
  }, inner);
}

// Math variable: italic, optionally with a subscript or superscript
export function math(x: number, y: number, s: string, o: { size?: number; fill?: string; anchor?: 'start' | 'middle' | 'end'; sub?: string } = {}) {
  const size = (o.size ?? 13) * TS;
  const inner = esc(s) + (o.sub ? `<tspan font-size="${size * 0.78}" dy="${size * 0.22}" font-style="normal" font-family="${fonts.ui}">${esc(o.sub)}</tspan>` : '');
  return el('text', {
    x, y, 'font-size': size, fill: textFill(o.fill ?? C.ink), 'text-anchor': o.anchor ?? 'middle',
    'font-family': fonts.math, 'font-style': 'italic',
  }, inner);
}

// A vector: one column (or row) of small cells
export function vec(x: number, y: number, n: number, o: { dir?: 'v' | 'h'; cell?: number; gap?: number; fill?: string; op?: number | ((i: number) => number); stroke?: string } = {}) {
  const cell = o.cell ?? 8, gap = o.gap ?? 2;
  let s = '';
  for (let i = 0; i < n; i++) {
    const op = typeof o.op === 'function' ? o.op(i) : o.op ?? 1;
    const cx = o.dir === 'h' ? x + i * (cell + gap) : x;
    const cy = o.dir === 'h' ? y : y + i * (cell + gap);
    s += box(cx, cy, cell, cell, { fill: o.fill ?? C.ink, op, stroke: o.stroke, sw: 1, r: 1.5 });
  }
  return s;
}

// A matrix: fn returning null means that cell is not drawn
export function grid(x: number, y: number, rows: number, cols: number, cell: number, gap: number, fn: (r: number, c: number) => { fill: string; op?: number; stroke?: string } | null) {
  let s = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const p = fn(r, c);
    if (p) s += box(x + c * (cell + gap), y + r * (cell + gap), cell, cell, { fill: p.fill, op: p.op, stroke: p.stroke, sw: 1, r: 1.5 });
  }
  return s;
}

// Square root of d: a drawn radical that never breaks, whatever the font
export function sqrtD(x: number, y: number, size = 12, fill: string = C.ink) {
  const z = size * TS, h = z * 0.95;
  return path(`M ${x} ${y - h * 0.42} l ${z * 0.18} ${-z * 0.12} l ${z * 0.26} ${h * 0.62} l ${z * 0.34} ${-h * 1.12} h ${z * 0.78}`, { stroke: fill, sw: 1.1 })
    + math(x + z * 1.18, y, 'd', { size, fill });
}

// Fixed pseudo-random sequence, so every build draws the same picture
export const rnd = (i: number, j = 0) => ((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1 + 1) % 1;

// Hatch pattern. Each figure carries its own copy, with the figure name in the id to avoid collisions on the same page
const defs = (id: string) => `<defs><pattern id="hatch-${id}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="var(--fig-ink)" stroke-width="1.1" stroke-opacity="0.6"/></pattern></defs>`;

export function svg(body: string, label: string) {
  const id = label.replace(/[^a-z0-9]/gi, '');
  // The whole canvas, with a margin of 2 on every side
  return `<svg viewBox="-2 -2 ${W + 4} ${H + 4}" role="img" aria-label="${esc(label)}" class="fig">${defs(id)}${body.replace(/url\(#hatch\)/g, `url(#hatch-${id})`)}</svg>`;
}
