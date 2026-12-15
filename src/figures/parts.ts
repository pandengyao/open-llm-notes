// One illustration per component, depicting the single most essential structure or phenomenon of its mechanism.
// Conventions: canvas 240×150; stroke 1.25; cells 8~10 with corner radius 1.5; variables in italics (q, k, v, h);
// concept colors denote only their own concept; distinguishing colors (C.o1–o4, OBJ) tell apart individuals of the same kind; everything else is neutral gray.
import { C, OBJ, box, line, path, dot, arrow, link, cached, legendCached, trap, text, spans, math, vec, grid, sqrtD, rnd, svg, thumbScale } from './kit';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// The attention-head family (MHA / MQA / GQA / MLA) shares one template, after DeepSeek-V2 Figure 3:
// three rows of vertical bars, Q, K, V from bottom to top; what must be cached at inference time is hatched; sharing is a dotted line without arrowheads.
// Comparing the four side by side, just count the hatched bars: MHA 8 pairs, GQA 2 pairs, MQA 1 pair, MLA 1 c_KV bar + 1 k^R bar.
const HN = 8, BH = 22, BW = 9;
const ROW = { v: 22, k: 56, q: 92 };
function rowLabels() {
  return text(20, ROW.v + 15, 'V', { size: 12, fill: C.v, font: 'math' })
    + text(20, ROW.k + 15, 'K', { size: 12, fill: C.k, font: 'math' })
    + text(20, ROW.q + 15, 'Q', { size: 12, fill: C.q, font: 'math' });
}
function headRows(groups: number) {
  const X0 = 38, X1 = 206, hx = (i: number) => X0 + (i * (X1 - X0)) / (HN - 1);
  let s = rowLabels();
  const per = HN / groups;
  const gx = (g: number) => (hx(g * per) + hx(g * per + per - 1)) / 2;
  for (let i = 0; i < HN; i++) {
    s += box(hx(i) - BW / 2, ROW.q, BW, BH, { fill: C.q, op: 0.16, stroke: C.q, sw: 1, r: 2 });
    s += link(hx(i), ROW.q - 1, gx(Math.floor(i / per)), ROW.k + BH + 1);
  }
  for (let g = 0; g < groups; g++) {
    const x = gx(g);
    s += cached(x - BW / 2, ROW.k, BW, BH) + box(x - BW / 2, ROW.k, BW, BH, { stroke: C.k, sw: 1.25, r: 2 });
    s += link(x, ROW.k - 1, x, ROW.v + BH + 1);
    s += cached(x - BW / 2, ROW.v, BW, BH) + box(x - BW / 2, ROW.v, BW, BH, { stroke: C.v, sw: 1.25, r: 2 });
  }
  s += legendCached(38, 134, `推理时缓存 ${groups} 对`);
  return s;
}

// MLA: the per-head K and V are not cached (no hatching). What is cached is the single c_KV bar on the right (it produces both K and V, so it spans two rows)
// plus a small k^R bar shared by all heads. With RoPE, k^R is rotated; Kimi's MLA layers don't rotate, but these 64 dims are cached all the same.
// “Not rotated” and “whether this extra key exists” are separate questions: GLM-5.3-Flash has qk_rope_head_dim = 0, so it has no k^R (extra = false).
function mlaFig(rope: boolean, extra = true) {
  const X0 = 38, X1 = 166, hx = (i: number) => X0 + (i * (X1 - X0)) / (HN - 1);
  let s = rowLabels();
  for (let i = 0; i < HN; i++) {
    s += box(hx(i) - BW / 2, ROW.q, BW, BH, { fill: C.q, op: 0.16, stroke: C.q, sw: 1, r: 2 });
    s += link(hx(i), ROW.q - 1, hx(i), ROW.k + BH + 1);
    s += box(hx(i) - BW / 2, ROW.k, BW, BH, { fill: C.paper, stroke: C.k, sw: 1, r: 2 });
    s += link(hx(i), ROW.k - 1, hx(i), ROW.v + BH + 1);
    s += box(hx(i) - BW / 2, ROW.v, BW, BH, { fill: C.paper, stroke: C.v, sw: 1, r: 2 });
  }
  // Two cache slots on the right: c_KV (512 dims) spans the V and K rows and projects to each head's K and V; k^R (64 dims) is shared by all heads and aligned with the K row
  const cx = 200, top = ROW.v, h = ROW.k + BH - ROW.v;
  s += cached(cx - 7, top, 14, h) + box(cx - 7, top, 14, h, { stroke: C.ink, sw: 1.25, r: 2 });
  s += math(cx, top - 7, 'c', { size: 12, fill: C.ink, sub: 'KV' });
  s += arrow(cx - 11, ROW.v + 11, X1 + 9, ROW.v + 11, { stroke: C.ink, sw: 1.25 }) + arrow(cx - 11, ROW.k + 11, X1 + 9, ROW.k + 11, { stroke: C.ink, sw: 1.25 });
  if (extra) {
    const rx = 222;
    s += cached(rx - 5, ROW.k + 6, 10, 10) + box(rx - 5, ROW.k + 6, 10, 10, { stroke: C.k, sw: 1.25, r: 2 });
    s += math(rx, ROW.k - 2, 'k', { size: 12, fill: C.k, sub: 'R' });
    s += link(rx, ROW.k + 17, rx, ROW.k + 28) + link(rx, ROW.k + 28, X0 - 6, ROW.k + 28);
  }
  s += legendCached(38, 134, !extra ? '缓存 512 维，没有额外的 key' : rope ? '缓存 512 + 64 维' : '缓存 512 + 64 维，k 不旋转');
  return s;
}

// The linear-attention state update, actually computed from one set of numbers: S_t = α ⊙ S_{t−1} + write.
// The initial state is chosen to be very uniform, so every change in shade the reader sees comes only from the gate and the write.
// GDN's gate α is a scalar, so the whole block fades uniformly; KDA's gate is a row aligned with the matrix columns, so each column fades by a different amount.
// Illustrative special case: k is the unit vector e₃ and the write strength β = 1, so column 3 is fully overwritten by the new value while the other columns only decay by the gate.
// A general key changes several columns according to its components, so the figure keeps this condition permanently labeled (review item 27).
function deltaFig(perDim: boolean) {
  const n = 5, cell = 8.4, gap = 1.4, step = cell + gap;
  const S0 = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => 0.66 + rnd(r, c) * 0.1));
  const g = perDim ? [0.15, 0.4, 0.65, 0.9, 1] : Array(n).fill(0.5);
  const kc = 2, v = [0.9, 0.2, 0.75, 0.1, 0.6];
  const S1 = S0.map((row, r) => row.map((x, c) => (c === kc ? v[r] : x * g[c])));
  const draw = (x: number, y: number, M: number[][]) => grid(x, y, n, n, cell, gap, (r, c) => ({ fill: C.r, op: 0.06 + M[r][c] * 0.85 }));
  const A = 16, B = 118, Y0 = 46;
  let s = '';
  s += draw(A, Y0, S0) + box(A - 2, Y0 - 2, n * step + 2.6, n * step + 2.6, { stroke: C.r, sw: 1, r: 2.5 });
  s += math(A + 24, Y0 + 66, 'S', { size: 13, fill: C.r, sub: 't−1' });
  // gate
  if (perDim) {
    g.forEach((gv, c) => { s += box(B + c * step, 22, cell, cell, { fill: C.ink, op: 0.1 + gv * 0.8, r: 1.5 }); });
    s += math(B - 8, 30, 'α', { size: 12, fill: C.ink, anchor: 'end' });
    s += text(B + 24, 18, '每一列一个门', { size: 11.5, fill: C.soft, aux: true });
  } else {
    s += box(B + 2 * step, 22, cell, cell, { fill: C.ink, op: 0.5, r: 1.5 });
    s += math(B + 2 * step - 6, 30, 'α', { size: 12, fill: C.ink, anchor: 'end' });
    s += text(B + 24, 18, '整块一个门', { size: 11.5, fill: C.soft, aux: true });
  }
  s += arrow(A + n * step + 6, Y0 + 24, B - 8, Y0 + 24, { stroke: C.soft });
  s += draw(B, Y0, S1) + box(B - 2, Y0 - 2, n * step + 2.6, n * step + 2.6, { stroke: C.r, sw: 1.25, r: 2.5 });
  s += box(B + kc * step - 1.2, Y0 - 1.2, cell + 2.4, n * step, { stroke: C.ink, sw: 1.1, r: 1.5 });
  s += math(B + 24, Y0 + 66, 'S', { size: 13, fill: C.r, sub: 't' });
  s += text(B + kc * step + 4, Y0 + 80, '这一列先擦后写', { size: 11.5, fill: C.ink, aux: true });
  s += text(B + kc * step + 4, Y0 + 94, '示意特例：k = e₃，β = 1', { size: 10, fill: C.soft });
  s += math(214, 40, 'q', { size: 12, fill: C.q, sub: 't' }) + arrow(214, 45, 214, 56, { stroke: C.q });
  s += arrow(B + n * step + 4, Y0 + 24, 204, Y0 + 24, { stroke: C.soft }) + math(216, Y0 + 28, 'o', { size: 12, fill: C.ink, sub: 't', anchor: 'start' });
  return s;
}

// Causal attention matrix (shared by SWA, DSA, NoPE): each row is a current (query) word, columns are the prior context; colored cells mark what is visible.
// Only the last row (the current word) is emphasized: it uses distinguishing color o1, as does the “当前词” (current word) label; the other rows are other words, merged into a lighter neutral gray.
const CN = 8, CC = 9.4, CG = 1.6, CS = CC + CG;
function causalAxes(x: number, y: number) {
  return text(x + (CN * CS) / 2, y - 6, '前文 →', { size: 11.5, fill: C.soft })
    + text(x - 6, y + (CN * CS) / 2 + 4, '当前词', { size: 11.5, fill: C.o1, anchor: 'end' })
    + text(x - 6, y + (CN * CS) / 2 + 20, '有色 = 看得到', { size: 11.5, fill: C.soft, anchor: 'end' });
}
function causal(x: number, y: number, on: (r: number, c: number) => boolean, opts: { focus?: boolean } = {}) {
  return grid(x, y, CN, CN, CC, CG, (r, c) => {
    if (c > r) return null;
    const last = r === CN - 1;
    if (!on(r, c)) return { fill: C.fill };
    if (last) return { fill: C.o1, op: 0.85 };
    return { fill: C.ink, op: opts.focus === false ? 0.85 : 0.4 };
  });
}

function moeFig(shared: boolean) {
    // The router scores 8 experts (the horizontal bar left of each row) and sends the token only to the top two;
    // the shared expert is used by every token and bypasses the router.
    // Colors: the two selected experts use o1 and o2 (their score bars match, with shade showing the score), the shared expert uses o3; the other 6 are merged into neutral gray
    let s = '';
    const sc = [0.3, 0.45, 0.95, 0.2, 0.35, 0.8, 0.25, 0.4], pick = [2, 5];
    const ey = (i: number) => 36 + i * 12.5;
    s += dot(16, 80, 6, { fill: C.ink, op: 0.85 });
    s += arrow(23, 80, 40, 80, { stroke: C.soft });
    s += box(42, 66, 38, 28, { fill: C.paper, stroke: C.ink, sw: 1.25, r: 4 });
    s += text(61, 84, '路由', { size: 11.5, fill: C.ink });
    s += text(61, 110, '8 选 2', { size: 11.5, fill: C.soft });
    // Shared expert: bypasses the router from the input point (not drawn for models without shared experts, such as Qwen3)
    if (shared) {
    s += box(196, 18, 22, 12, { fill: C.o3, op: 0.8, r: 2.5 });
    s += text(190, 19, '共享', { size: 11.5, fill: C.o3, anchor: 'end' });
    s += path('M 16 73 V 34 H 160 Q 168 34 172 28 L 178 24 H 194', { stroke: C.ink, sw: 1.25 });
    }
    for (let i = 0; i < 8; i++) {
      const k = pick.indexOf(i), on = k >= 0, y = ey(i), col = on ? OBJ[k] : C.ink;
      s += box(152, y + 1.5, sc[i] * 38, 7, { fill: col, op: on ? 0.85 : 0.2, r: 1 });
      s += box(196, y, 22, 10, { fill: on ? col : C.fill, op: on ? 0.8 : 1, r: 2 });
      if (on) s += arrow(80, 80, 150, y + 5, { stroke: C.ink, sw: 1.25 });
    }
    s += text(171, 144, '打分', { size: 11.5, fill: C.soft });
    return s;
  }

// CSA / HCA share one template (DeepSeek-V4 Figures 3 and 4):
// nearby tokens are seen as-is through a sliding window; distant ones are compressed first, and each compressed entry serves as both K and V, so the K and V concept colors are not used.
// CSA: every 4 compressed into 1 entry, with the indexer scoring and selecting only some; HCA: every 128 into 1 entry, all of them attended.
// Colors: each compression group gets one distinguishing color (o1, o2, o3), kept from the original tokens through the compressed entry and score bar to the attended entries at the bottom,
// so readers can follow one group all the way down; nearby as-is tokens use neutral gray
function compressFig(ratio: 4 | 128) {
  let s = '';
  const y0 = 22, fx = (i: number) => 20 + i * 12.2, near = 3;
  const far = 12;
  for (let i = 0; i < far; i++) s += box(fx(i), y0, 9, 13, { fill: OBJ[ratio === 4 ? Math.floor(i / 4) : i < 6 ? 0 : 1], op: 0.3, r: 1.5 });
  if (ratio === 128) s += box(fx(4) - 1, y0 - 1, 4 * 12.2 + 1, 15, { fill: C.paper }) + text(fx(6) + 2, y0 + 10, '…', { size: 12, fill: C.soft });
  for (let i = 0; i < near; i++) s += box(184 + i * 12.2, y0, 9, 13, { fill: C.ink, op: 0.7, r: 1.5 });
  s += text(197, y0 - 5, '近处', { size: 11.5, fill: C.soft });
  // Compression: CSA produces one entry per 4 tokens (adjacent windows overlap; simplified here to no overlap); HCA one per 128
  const groups = ratio === 4 ? [[0, 3], [4, 7], [8, 11]] : [[0, 3], [8, 11]];
  const picked = ratio === 4 ? [0, 2] : [0, 1];
  const cy = y0 + 46;
  const centers: number[] = [];
  groups.forEach(([a, b], g) => {
    const xL = fx(a), xR = fx(b) + 9, xc = (xL + xR) / 2;
    centers.push(xc);
    s += path(`M ${xL} ${y0 + 16} L ${xR} ${y0 + 16} L ${xc + 7} ${y0 + 30} L ${xc - 7} ${y0 + 30} Z`, { fill: C.fill, stroke: C.line, sw: 1.1 });
    const on = picked.includes(g);
    s += cached(xc - 9, cy - 12, 18, 11, { r: 1.5, tint: OBJ[g], op: on ? 0.3 : 0.12 }) + box(xc - 9, cy - 12, 18, 11, { stroke: C.ink, sw: 1.25, r: 1.5, sop: on ? 1 : 0.35 });
    if (ratio === 4) s += box(xc - 3.5, cy + 16 - (on ? 14 : 5), 7, on ? 14 : 5, { fill: OBJ[g], op: on ? 0.85 : 0.3, r: 0.8 });
  });
  if (ratio === 4) s += text(4, cy + 4, '打分', { size: 11.5, fill: C.soft, anchor: 'start' });
  // Bottom: the entries attended this step = selected distant entries + nearby tokens as-is
  const by = 108;
  s += box(14, by - 4, 212, 20, { fill: C.fill, r: 4 }) + text(120, by + 30 - 4, '一起参与注意力', { size: 11.5, fill: C.soft, aux: true });
  const outs = [...picked.map((g) => centers[g]), 184, 196.2, 208.4];
  outs.forEach((x, i) => {
    const isNear = i >= picked.length;
    s += isNear ? box(x, by, 9, 12, { fill: C.ink, op: 0.7, r: 1.5 }) : cached(x - 9, by, 18, 12, { r: 1.5, tint: OBJ[picked[i]], op: 0.3 }) + box(x - 9, by, 18, 12, { stroke: C.ink, sw: 1.25, r: 1.5 });
  });
  picked.forEach((g) => { s += arrow(centers[g], ratio === 4 ? cy + 18 : cy + 1, centers[g], by - 2, { stroke: C.ink, sw: 1.1 }); });
  s += arrow(197, y0 + 15, 197, by - 2, { stroke: C.soft, sw: 1.1 });
  return s;
}

// Aligned, unitless pairs: a preference comparison and two categorical distributions.
function pairedBars(a: number[], b: number[]) {
  return line(24, 112, 216, 112, { stroke: C.line }) + a.map((v, i) => {
    const x = 36 + 60 * i;
    return box(x, 112 - v, 18, v, { fill: C.soft }) + box(x + 20, 112 - b[i], 18, b[i], { fill: 'var(--brand)' })
      + text(x + 19, 130, String.fromCharCode(65 + i), { fill: C.ink });
  }).join('');
}

const figs: Record<string, () => string> = {
  sft: () => range(5).map((i) => {
    const x = 20 + 42 * i;
    return box(x, 27, 30, 26, { fill: C.fill }) + text(x + 15, 45, ['P₁','P₂','A₁','A₂','EOS'][i], { size: 12 })
      + (i > 1 ? arrow(x + 15, 57, x - 27, 89, { stroke: 'var(--brand)' })
        + box(x - 42, 94, 30, 22, { stroke: 'var(--brand)' }) + text(x - 27, 110, ['A₁','A₂','EOS'][i - 2], { size: 12 }) : '');
  }).join(''),
  dpo: () => pairedBars([64,32,64], [48,16,96]),
  grpo: () => line(24, 75, 216, 75, { stroke: C.soft }) + [-48, -24, 24, 48].map((h, i) =>
    box(38 + i * 44, Math.min(75, 75 - h), 30, Math.abs(h), { fill: h > 0 ? 'var(--brand)' : C.soft })
  ).join(''),
  distillation: () => pairedBars([80,40,20], [80,20,40]),
  // ── Input ─────────────────────────────
  tokenizer: () => {
    // How the Qwen3 tokenizer actually splits “大语言模型拆开讲”: 6 pieces, one token each.
    // Adjacent pieces get different distinguishing colors (meaning only “this is another piece”, the way tokenizer tools color tokens), with same-colored lines under the original sentence mapping back to it
    const pieces = [['大', 22], ['语言', 34], ['模型', 34], ['拆', 22], ['开', 22], ['讲', 22]] as const;
    const cw = 15, sx = 120 - (8 * cw) / 2;
    let s = '', ci = 0;
    pieces.forEach(([t], i) => {
      const n = t.length;
      s += text(sx + (ci + n / 2) * cw, 36, t, { fixed: true, size: 15, fill: C.ink, font: 'serif' });
      s += line(sx + ci * cw + 1.5, 43, sx + (ci + n) * cw - 1.5, 43, { stroke: OBJ[i % 4], sw: 2 });
      ci += n;
    });
    s += text(120, 126, '每段对应一个 token，例如“语言” = 102064', { size: 11.5, fill: C.soft, aux: true });
    s += arrow(120, 50, 120, 66, { stroke: C.soft });
    let x = 120 - (pieces.reduce((a, [, w]) => a + w + 5, -5)) / 2;
    pieces.forEach(([t, w], i) => {
      s += box(x, 74, w, 24, { fill: OBJ[i % 4], op: 0.22, r: 3 }) + text(x + w / 2, 91, t, { fixed: true, size: 13, fill: C.ink, font: 'serif' });
      x += w + 5;
    });
    return s;
  },
  embedding: () => {
    let s = '';
    // Left: a token ID looks up the table and takes out the “猫” (cat) row; right: words with similar meanings cluster together in vector space.
    // The two word groups use two distinguishing colors (animals, stationery); the remaining dots are other words, in neutral gray
    s += box(22, 30, 46, 90, { stroke: C.line, r: 3 });
    range(8).forEach((i) => { s += line(22, 41 + i * 11, 68, 41 + i * 11, { stroke: C.fill }); });
    s += box(22, 63, 46, 11, { fill: C.o1, op: 0.3, stroke: C.o1, sw: 1, r: 0 });
    s += text(45, 134, '查表', { size: 11.5 });
    s += arrow(74, 68, 104, 49, { stroke: C.soft });
    s += path('M 102 38 C 96 70, 146 92, 160 62 C 166 46, 132 28, 102 38 Z', { fill: C.o1, op: 0.1, stroke: C.o1, sw: 1, dash: '3 3' });
    s += path('M 180 36 C 168 48, 186 72, 210 66 C 226 60, 218 38, 200 34 C 192 33, 185 33, 180 36 Z', { fill: C.o2, op: 0.1, stroke: C.o2, sw: 1, dash: '3 3' });
    const pts: [number, number, string?, string?][] = [[114, 46, '猫', C.o1], [138, 58, '狗', C.o1], [118, 74, '兔', C.o1], [188, 44, '书', C.o2], [200, 58, '纸', C.o2], [176, 108], [150, 116], [206, 104], [112, 104]];
    pts.forEach(([x, y, w, c]) => {
      s += dot(x, y, w ? 3.5 : 2.5, { fill: c ?? C.soft, op: w ? 1 : 0.5 });
      if (w) s += text(x + 7, y + 3.5, w, { fixed: true, size: 11.5, fill: C.ink, anchor: 'start', font: 'serif' });
    });
    return s;
  },
  vit: () => {
    // The image is cut into 3×3 patches (drawn as a small landscape: sky, sun, mountains, grass, flowers); each patch becomes a token and joins the sequence carrying its own color,
    // lined up with the text tokens and fed into the same model. The colors here are simply the image's own colors
    let s = '';
    const px: [string, number][] = [[C.o1, 0.3], [C.o1, 0.42], [C.o2, 0.85], [C.o1, 0.55], [C.ink, 0.3], [C.o1, 0.4], [C.o4, 0.65], [C.o4, 0.85], [C.o3, 0.75]];
    s += grid(87, 10, 3, 3, 20, 2, (r, c) => ({ fill: px[r * 3 + c][0], op: px[r * 3 + c][1] }));
    s += box(86, 9, 68, 68, { stroke: C.soft, sw: 1, r: 2 });
    s += arrow(120, 82, 120, 98, { stroke: C.soft });
    // All 13 tokens have the same size and spacing: inside the model, image patches and text are the same kind of vector
    for (let i = 0; i < 9; i++) s += box(16 + i * 16, 104, 14, 18, { fill: px[i][0], op: px[i][1], r: 1.5 });
    '这是什么'.split('').forEach((ch, i) => { const x = 16 + (9 + i) * 16; s += box(x, 104, 14, 18, { fill: C.paper, stroke: C.line, r: 1.5 }) + text(x + 7, 117.5, ch, { fixed: true, size: 11.5, fill: C.ink, font: 'serif' }); });
    s += text(86, 140, '图像块', { size: 11.5, fill: C.soft });
    s += text(190, 140, '文字', { size: 11.5, fill: C.soft });
    return s;
  },

  // ── Position ──────────────────────────
  rope: () => {
    // Two circles: the same q, k pair placed at different positions (m=5, n=2 and m=9, n=6) is rotated by different overall angles,
    // but the angle between the two is the same. The dot product depends only on how far apart they are.
    let s = '';
    const pair = (cx: number, cy: number, base: number, lab: string) => {
      const R = 34, kA = base, qA = base - 0.8;
      let o = dot(cx, cy, R, { fill: 'none', stroke: C.line });
      o += arrow(cx, cy, cx + Math.cos(kA) * R, cy + Math.sin(kA) * R, { stroke: C.k, sw: 2 });
      o += arrow(cx, cy, cx + Math.cos(qA) * R, cy + Math.sin(qA) * R, { stroke: C.q, sw: 2 });
      o += path(`M ${cx + Math.cos(kA) * 20} ${cy + Math.sin(kA) * 20} A 20 20 0 0 0 ${cx + Math.cos(qA) * 20} ${cy + Math.sin(qA) * 20}`, { stroke: C.ink, sw: 1.25 });
      o += math(cx + Math.cos(qA) * (R + 9), cy + Math.sin(qA) * (R + 9) + 4, 'q', { size: 12, fill: C.q });
      o += math(cx + Math.cos(kA) * (R + 9), cy + Math.sin(kA) * (R + 9) + 4, 'k', { size: 12, fill: C.k });
      o += dot(cx, cy, 2.2, { fill: C.ink });
      o += text(cx, cy + R + 18, lab, { size: 11.5, fill: C.soft, font: 'math' });
      return o;
    };
    s += pair(62, 68, -0.35, 'm=5, n=2') + pair(176, 68, -1.55, 'm=9, n=6');
    s += text(120, 142, '位置不同，夹角一样', { size: 11.5, fill: C.ink });
    return s;
  },
  yarn: () => {
    // Dimensions at three frequencies: high frequency unchanged, low frequency stretched proportionally, the middle stretched a little (YaRN treats frequency bands piecewise)
    // The three bands use distinguishing colors o1, o2, o3 (high to low frequency); the original curves before stretching are light gray
    let s = '';
    const x0 = 22, x1 = 220, Lx = 104;
    s += line(Lx, 22, Lx, 124, { stroke: C.soft, dash: '3 3' }) + text(Lx, 138, '训练长度', { size: 11.5 });
    const rows = [{ y: 40, f: 5, s: 1, w: 1.25 }, { y: 76, f: 14, s: 1.6, w: 1.25 }, { y: 110, f: 30, s: 3, w: 2 }];
    rows.forEach((r, i) => {
      let a = `M ${x0} ${r.y}`, b = `M ${x0} ${r.y}`;
      for (let x = x0; x <= x1; x += 1.5) {
        a += ` L ${x} ${r.y - Math.sin((x - x0) / r.f) * 9}`;
        b += ` L ${x} ${r.y - Math.sin((x - x0) / (r.f * r.s)) * 9}`;
      }
      if (r.s > 1) s += path(a, { stroke: C.line, sw: 1 });
      s += path(b, { stroke: OBJ[i], sw: r.w });
    });
    s += text(x1, 24, '高频不动', { size: 11.5, anchor: 'end', fill: C.o1 });
    s += text(x1, 132, '低频拉长', { size: 11.5, anchor: 'end', fill: C.o3 });
    return s;
  },
  nope: () => {
    // Attention is causal as usual, just without the position-encoding path: position can only be inferred indirectly from the mask that lets each token see only prior context
    const x = 120, y = 30;
    let s = causalAxes(x, y) + causal(x, y, () => true);
    s += box(18, 58, 56, 22, { stroke: C.soft, dash: '3 3', r: 11 });
    s += text(46, 73, 'RoPE', { size: 11.5, fill: C.soft });
    s += line(22, 76, 70, 62, { stroke: C.soft, sw: 1.25 });
    return s;
  },

  // ── Attention: basics ─────────────────
  attention: () => {
    // The current word's q is scored against every prior k, the scores are softmaxed into weights (bars), and the v's are summed by weight to give the output o
    let s = '';
    const w = [0.08, 0.5, 0.12, 0.22, 0.08];
    const xs = w.map((_, i) => 62 + i * 30);
    s += math(46, 36, 'k', { size: 12, fill: C.k }) + math(46, 110, 'v', { size: 12, fill: C.v });
    s += dot(22, 70, 9, { fill: C.q }) + math(22, 74.5, 'q', { size: 12, fill: C.paper });
    s += arrow(32, 70, 52, 70, { stroke: C.soft });
    xs.forEach((x, i) => {
      s += box(x, 24, 14, 14, { fill: C.k, op: 0.85, r: 2 });
      s += box(x + 3, 88 - w[i] * 60, 8, Math.max(w[i] * 60, 1.5), { fill: C.ink, op: i === 1 ? 0.85 : 0.3, r: 1 });
      s += box(x, 98, 14, 14, { fill: C.v, op: 0.2 + w[i] * 1.4, r: 2 });
      s += line(x + 7, 113, 200, 132, { stroke: C.v, sw: 0.6 + w[i] * 5, sop: 0.35 + w[i] });
    });
    s += line(56, 88, 206, 88, { stroke: C.line });
    s += text(222, 74, '权重', { size: 11.5, fill: C.soft, anchor: 'end' });
    s += dot(204, 132, 8, { fill: C.paper, stroke: C.soft }) + text(204, 136.5, 'Σ', { size: 12, fill: C.ink });
    s += arrow(213, 132, 226, 132, { stroke: C.soft });
    s += box(228, 125, 10, 14, { fill: C.ink, op: 0.85, r: 2 });
    s += math(233, 119, 'o', { size: 12, fill: C.ink });
    return s;
  },
  'attention-scaling': () => {
    // The same set of scores: unscaled they are √d times larger and softmax collapses onto one word; divided by √d the variation is normal. The top word is the same either way.
    const z = [0.35, 0.95, -0.4, 0.55, 0.1, 1.35];
    const soft = (c: number) => { const e = z.map((x) => Math.exp(x * c)); const t = e.reduce((a, b) => a + b, 0); return e.map((x) => x / t); };
    const top = z.indexOf(Math.max(...z));
    const bars = (x0: number, v: number[], hi: boolean) => v.map((p, i) => box(x0 + i * 12, 108 - p * 70, 9, Math.max(p * 70, 1), { fill: hi && i === top ? C.bad : C.ink, op: i === top ? (hi ? 1 : 0.8) : 0.4, r: 1 })).join('');
    let s = bars(26, soft(8), true) + line(22, 108, 100, 108, { stroke: C.soft });
    s += bars(140, soft(1), false) + line(136, 108, 214, 108, { stroke: C.soft });
    s += text(61, 128, '不缩放', { size: 11.5 });
    s += text(166, 128, '除以', { size: 11.5, anchor: 'end' }) + sqrtD(170, 128, 11.5, C.soft);
    s += arrow(106, 72, 128, 72, { stroke: C.soft });
    return s;
  },

  'attention-sink': () => {
    // Left: without a sink, leftover weight piles onto the first token (the first column is very dark);
    // right: with an extra learnable sink column (dashed), surplus weight has somewhere to go and the first column returns to normal.
    // Colors: the first word's column uses o1 and the sink column o2, with shade showing weight; the other words are merged into neutral gray
    let s = '';
    const n = 5, c = 12, g = 1.8, st = c + g;
    const mat = (x: number, y: number, sink: boolean) => {
      let o = '';
      for (let r = 0; r < n; r++) for (let k = 0; k <= r; k++) {
        const op = !sink && k === 0 ? 0.85 : 0.15 + rnd(r, k + (sink ? 7 : 0)) * 0.35;
        o += box(x + k * st, y + r * st, c, c, { fill: k === 0 ? C.o1 : C.ink, op, r: 1.5 });
      }
      if (sink) for (let r = 0; r < n; r++) o += box(x - st, y + r * st, c, c, { fill: C.o2, op: 0.8, stroke: C.ink, sw: 1, dash: '2 1.5', r: 1.5 });
      return o;
    };
    s += mat(22, 34, false) + text(56, 24, '堆在第一个词', { size: 11.5, fill: C.ink });
    s += text(22 + st / 2 - 1, 120, '第一个词', { size: 11.5, fill: C.o1, anchor: 'start' });
    s += mat(158, 34, true) + text(178, 24, '另加 sink', { size: 11.5, fill: C.ink });
    s += text(158 - st + 6, 120, 'sink', { size: 11.5, fill: C.o2 });
    s += text(120, 142, '用不完的权重有了去处', { size: 11.5, fill: C.soft, aux: true });
    return s;
  },

  // ── Attention: smaller KV cache ───────
  mha: () => headRows(8),
  mqa: () => headRows(1),
  gqa: () => headRows(2),
  mla: () => mlaFig(true),

  // ── Attention: attending to fewer tokens ───
  swa: () => {
    // Each word sees only the most recent w (including itself)
    const x = 104, y = 30, w = 3;
    let s = causalAxes(x, y) + causal(x, y, (r, c) => r - c < w);
    const yb = y + CN * CS + 4;
    s += path(`M ${x + (CN - w) * CS} ${yb} v 4 h ${w * CS - CG} v -4`, { stroke: C.ink, sw: 1.1 });
    s += math(x + (CN - w / 2) * CS, yb + 16, 'w', { size: 12, fill: C.ink });
    return s;
  },
  dsa: () => {
    // The indexer first scores the prior context, and each word picks only the top k (here k = 3)
    const x = 104, y = 30, k = 3;
    const score = (r: number, c: number) => rnd(r, c * 7 + 3);
    const pick = (r: number) => Array.from({ length: r + 1 }, (_, c) => c).sort((a, b) => score(r, b) - score(r, a)).slice(0, k);
    const chosen = Array.from({ length: CN }, (_, r) => new Set(pick(r)));
    let s = causalAxes(x, y) + causal(x, y, (r, c) => chosen[r].has(c));
    // Score bars for the last row, aligned with the columns; they are the current word's scores, so they share the last row's color (o1), with shade showing whether each was selected
    const last = CN - 1, yb = y + CN * CS + 4;
    for (let c = 0; c <= last; c++) {
      const v = 0.2 + rnd(last, c * 7 + 3) * 0.8;
      s += box(x + c * CS + 1.5, yb + 20 - v * 16, CC - 3, v * 16, { fill: C.o1, op: chosen[last].has(c) ? 0.85 : 0.25, r: 0.8 });
    }
    s += text(x - 6, yb + 17, '打分', { size: 11.5, fill: C.soft, anchor: 'end' });
    return s;
  },
  csa: () => compressFig(4),
  hca: () => compressFig(128),

  // ── Attention: no KV cache ────────────
  'gated-deltanet': () => deltaFig(false),
  kda: () => deltaFig(true),

  // ── FFN ───────────────────────────────
  swiglu: () => {
    // x (d dims) is projected into two d_ff-dim paths: the upper is the value, the lower passes through SiLU as the gate; after elementwise multiplication, it is projected back to d dims
    // The two branches use distinguishing colors: value o1, gate o2, with shade showing each element's magnitude; the product and the input and output use neutral ink
    let s = '';
    const cell = 8, gap = 1.6, st = cell + gap;
    const row = (x: number, y: number, n: number, fill: string, op: (i: number) => number) => vec(x, y, n, { dir: 'h', cell, gap, fill, op });
    const gate = [0.85, 0.05, 0.6, 0.9, 0.1, 0.7];
    // Input x: 4 cells stacked vertically
    s += vec(14, 52, 4, { cell, gap, fill: C.ink, op: (i) => 0.35 + rnd(i) * 0.4 }) + math(18, 102, 'x', { size: 12, fill: C.soft });
    s += arrow(26, 58, 44, 34, { stroke: C.soft }) + arrow(26, 84, 44, 104, { stroke: C.soft });
    s += row(48, 26, 6, C.o1, (i) => 0.3 + rnd(i, 3) * 0.55) + text(48, 20, '值', { size: 11.5, fill: C.o1, anchor: 'start' });
    s += row(48, 100, 6, C.o2, (i) => 0.06 + gate[i] * 0.8) + text(48, 124, 'SiLU', { size: 11.5, fill: C.o2, anchor: 'start' });
    const mx = 48 + 3 * st - 1;
    s += dot(mx, 67, 7, { fill: C.paper, stroke: C.soft }) + text(mx, 71, '⊙', { size: 11.5, fill: C.ink });
    s += arrow(mx, 37, mx, 58, { stroke: C.soft }) + arrow(mx, 97, mx, 76, { stroke: C.soft });
    s += arrow(mx + 9, 67, 116, 67, { stroke: C.soft });
    s += vec(120, 38, 6, { cell, gap, fill: C.ink, op: (i) => 0.06 + gate[i] * (0.3 + rnd(i, 3) * 0.55) });
    s += math(124, 108, 'd', { size: 12, fill: C.soft, sub: 'ff' });
    s += trap(134, 67, 40, 58, 38);
    s += vec(180, 48, 4, { cell, gap, fill: C.ink, op: (i) => 0.35 + rnd(i, 9) * 0.4 }) + math(184, 98, 'd', { size: 12, fill: C.soft });
    s += text(154, 108, '投回', { size: 11.5, fill: C.soft });
    return s;
  },
  moe: () => moeFig(true),

  'hyper-connections': () => {
    // Left: one residual stream, with sublayer F branching off and adding back; right: 4 residual streams, F reads from all 4 and writes to all 4, mixed between layers by a 4×4 matrix.
    // The single stream on the left is residual purple; the 4 on the right are 4 individuals in distinguishing colors o1–o4, and row i of the mixing matrix (output to stream i) shares its color, with shade showing the mixing weight
    let s = '';
    s += arrow(12, 98, 96, 98, { stroke: C.r, sw: 2, head: 5 });
    s += path('M 32 98 V 56 H 40', { stroke: C.soft }) + box(40, 44, 28, 24, { fill: C.paper, stroke: C.soft, r: 3 }) + math(54, 60, 'F', { size: 12 });
    s += path('M 68 56 H 78 V 94', { stroke: C.soft }) + dot(78, 98, 3.5, { fill: C.paper, stroke: C.r, sw: 1.1 });
    s += text(54, 124, '1 条', { size: 11.5, fill: C.soft });
    const lanes = [86, 94, 102, 110];
    lanes.forEach((y, i) => { s += line(112, y, 232, y, { stroke: OBJ[i], sw: 1.5 }); });
    s += grid(118, 30, 4, 4, 8, 1.5, (r, k) => ({ fill: OBJ[r], op: r === k ? 0.85 : 0.12 + rnd(r, k) * 0.25 }));
    s += text(113, 50, '混合', { size: 11.5, fill: C.soft, anchor: 'end' });
    s += box(184, 34, 28, 24, { fill: C.paper, stroke: C.soft, r: 3 }) + math(198, 50, 'F', { size: 12 });
    lanes.forEach((y) => { s += line(172, y, 190, 58, { stroke: C.soft, sw: 0.9 }); s += line(206, 58, 224, y, { stroke: C.soft, sw: 0.9 }); });
    s += text(172, 126, '4 条', { size: 11.5, fill: C.soft });
    s += text(120, 141, '混合矩阵：数不小于 0，每行每列和为 1', { size: 11.5, fill: C.soft, aux: true });
    return s;
  },

  // ── Residuals and normalization ───────
  residual: () => {
    // Left: without residuals, every layer replaces the vector wholesale, and the signal has only one path through all layers;
    // right: with residuals, each layer only computes a delta added back to the trunk, and the trunk gains a direct path that bypasses every sublayer.
    // Gradient magnitudes are not drawn: residuals guarantee a direct path, not equal gradient magnitudes in every layer
    let s = '';
    s += text(58, 18, '没有残差', { size: 11.5, fill: C.ink });
    for (let i = 0; i < 4; i++) {
      const x = 14 + i * 26;
      s += box(x, 52, 18, 18, { fill: C.paper, stroke: C.soft, r: 2.5 }) + math(x + 9, 65, 'F', { size: 11 });
      if (i < 3) s += arrow(x + 19, 61, x + 25, 61, { stroke: C.soft });
    }
    s += text(58, 96, '每层整个换掉', { size: 11.5, aux: true });
    s += text(178, 18, '有残差', { size: 11.5, fill: C.ink });
    s += arrow(128, 82, 232, 82, { stroke: C.r, sw: 2, head: 5 });
    for (let i = 0; i < 4; i++) {
      const x = 134 + i * 24;
      s += box(x, 42, 16, 16, { fill: C.paper, stroke: C.soft, r: 2.5 }) + math(x + 8, 54, 'F', { size: 10.5 });
      s += line(x + 4, 82, x + 4, 58, { stroke: C.soft });
      s += arrow(x + 12, 58, x + 12, 78.5, { stroke: C.soft });
      s += dot(x + 12, 82, 3.5, { fill: C.paper, stroke: C.r, sw: 1.1 });
    }
    s += text(180, 104, '直通的主干', { size: 11.5, fill: C.r });
    s += text(180, 120, '每层只加一个改动量', { size: 11.5, aux: true });
    return s;
  },
  rmsnorm: () => {
    // The same vector: LayerNorm subtracts the mean and then divides by the standard deviation; RMSNorm skips the mean and divides only by the root mean square.
    // Drawn as a row of components: the raw vector on the left (mixed signs, overall offset), the two normalized results on the right; the dashed line is 0.
    // The two normalizations are two individuals: LayerNorm uses o1, RMSNorm o2, and the raw vector neutral ink
    let s = '';
    const vals = [1.6, 2.4, 0.9, 2.9, 1.3, 2.1];
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const rms = Math.sqrt(vals.reduce((a, b) => a + b * b, 0) / vals.length);
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
    const col = (x0: number, vs: number[], k: number, label: string, fill: string, op: number) => {
      let o = line(x0 - 4, 82, x0 + 6 * 10 + 2, 82, { stroke: C.line, dash: '2 2' });
      vs.forEach((v, i) => { const h = v * k; o += box(x0 + i * 10, h >= 0 ? 82 - h : 82, 7, Math.abs(h), { fill, op, r: 1 }); });
      return o + text(x0 + 29, 128, label, { size: 11.5, fill: fill === C.ink ? C.soft : fill });
    };
    s += col(14, vals, 16, '原始', C.ink, 0.45);
    s += col(92, vals.map((v) => (v - mean) / sd), 22, 'LayerNorm', C.o1, 0.75);
    s += col(170, vals.map((v) => v / rms), 26, 'RMSNorm', C.o2, 0.85);
    s += text(120, 146, '减均值、除标准差 / 只除均方根', { size: 11.5, aux: true });
    return s;
  },
  'qk-norm': () => {
    // Qwen3's QK-Norm is RMSNorm: it scales q and k so the root mean square of their components is 1, putting their lengths near a circle of radius about √d (then a per-dimension weight is applied).
    // Before normalization the lengths vary (dashed); afterwards they all land near this circle, so dot products cannot blow up just because one vector is especially long.
    let s = '';
    const cx = 108, cy = 76, R = 44;
    s += dot(cx, cy, R, { fill: 'none', stroke: C.soft, dash: '3 3' });
    const q0 = -0.55, k0 = -2.35;
    s += line(cx, cy, cx + Math.cos(q0) * 72, cy + Math.sin(q0) * 72, { stroke: C.q, sw: 1.25, dash: '3 3' });
    s += line(cx, cy, cx + Math.cos(k0) * 24, cy + Math.sin(k0) * 24, { stroke: C.k, sw: 1.25, dash: '3 3' });
    s += arrow(cx, cy, cx + Math.cos(q0) * R, cy + Math.sin(q0) * R, { stroke: C.q, sw: 2 });
    s += arrow(cx, cy, cx + Math.cos(k0) * R, cy + Math.sin(k0) * R, { stroke: C.k, sw: 2 });
    s += math(cx + Math.cos(q0) * 78, cy + Math.sin(q0) * 78, 'q', { size: 12, fill: C.q });
    s += math(cx + Math.cos(k0) * R - 8, cy + Math.sin(k0) * R - 2, 'k', { size: 12, fill: C.k });
    s += text(cx + R - 12, cy + 44, 'γ = 1 时半径 √d', { size: 11.5, anchor: 'start', aux: true });
    s += text(120, 140, '虚线：归一化前长短不一', { size: 11.5, aux: true });
    return s;
  },

  'ngram-embedding': () => {
    // The combination of the last few tokens (an n-gram) is hashed into an address into a very large table, from which only a few rows are read.
    // Following Engram Eqs. 3–5: the retrieved vector splits into k and v paths; the gate α is computed (σ) from the current hidden state h_t together with k,
    // then multiplied with v and added to the residual stream. Projections and convolution are omitted. The residual stream is drawn as a vertical line; h_t is taken before the add-back point.
    // Colors: the bracketed n-gram (大发明) and the rows it retrieves share distinguishing color o1; k and v use concept colors; since the figure has K orange and V green, o2 and o4 are not used
    let s = '';
    '四大发明'.split('').forEach((ch, i) => { s += box(14 + i * 24, 30, 20, 22, i > 0 ? { fill: C.o1, op: 0.25, r: 2 } : { fill: C.paper, stroke: C.line, r: 2 }) + text(24 + i * 24, 46, ch, { fixed: true, size: 12.5, fill: C.ink, font: 'serif' }); });
    s += path('M 38 25 V 20 H 108 V 25', { stroke: C.ink, sw: 1.1 });
    s += arrow(74, 56, 74, 70, { stroke: C.soft }) + text(80, 67, '哈希', { size: 11.5, fill: C.soft, anchor: 'start' });
    s += box(46, 74, 56, 64, { stroke: C.soft, r: 3 });
    for (let i = 1; i < 8; i++) s += line(46, 74 + i * 8, 102, 74 + i * 8, { stroke: C.fill });
    [2, 5].forEach((i) => { s += box(47, 75 + i * 8, 54, 7, { fill: C.o1, op: 0.85, r: 0 }); });
    s += line(102, 100, 116, 100, { stroke: C.soft }) + dot(116, 100, 2, { fill: C.soft });
    s += path('M 116 100 V 62 H 149', { stroke: C.soft }) + math(121, 80, 'k', { size: 11.5, anchor: 'start', fill: C.k });
    s += path('M 116 100 V 116 H 151', { stroke: C.soft }) + math(128, 112, 'v', { size: 11.5, anchor: 'start', fill: C.v });
    s += dot(158, 62, 8, { fill: C.paper, stroke: C.soft }) + math(158, 66, 'σ', { size: 11.5 });
    s += text(158, 46, '门', { size: 11.5, fill: C.soft });
    s += path('M 210 62 H 170', { stroke: C.soft, sw: 1, dash: '2.5 2.5' }) + arrow(172, 62, 167, 62, { stroke: C.soft });
    s += math(190, 56, 'h', { size: 11.5, fill: C.ink, sub: 't' });
    s += arrow(158, 70, 158, 109, { stroke: C.soft }) + math(163, 92, 'α', { size: 11.5, anchor: 'start' });
    s += dot(158, 116, 6, { fill: C.paper, stroke: C.soft }) + text(158, 120, '×', { size: 11, fill: C.ink });
    s += arrow(164, 116, 207, 116, { stroke: C.soft });
    s += arrow(212, 26, 212, 134, { stroke: C.r, sw: 2, head: 5 }) + text(212, 18, '残差流', { size: 11.5, fill: C.r });
    s += dot(212, 116, 4.5, { fill: C.paper, stroke: C.r, sw: 1.1 });
    s += text(160, 146, '省略了投影和卷积', { size: 11.5, fill: C.soft, aux: true });
    return s;
  },

  // ── Output ────────────────────────────
  sampling: () => {
    // Not always the top choice: sample by probability; this time the second-ranked word was drawn. The probabilities are illustrative, not measured output from any model, and the drawn item is only one possible outcome
    // Colors: the drawn word uses distinguishing color o1; the other candidates are merged into neutral gray
    let s = '';
    const ps = [['小说', 0.38], ['杂志', 0.21], ['漫画', 0.12], ['笔记本', 0.08], ['其他', 0.21]] as const;
    ps.forEach(([w, p], i) => {
      const y = 24 + i * 21;
      s += text(64, y + 9.5, w, { size: 11.5, fill: i === 4 ? C.soft : C.ink, anchor: 'end', font: i === 4 ? 'ui' : 'serif' });
      s += box(72, y, p * 260, 13, i === 1 ? { fill: C.o1, op: 0.85, r: 2 } : { fill: C.ink, op: i === 4 ? 0.12 : 0.3, r: 2 });
      s += text(78 + p * 260, y + 10, `${Math.round(p * 100)}%`, { size: 11.5, anchor: 'start' });
    });
    s += line(72, 20, 72, 128, { stroke: C.soft });
    s += path('M 210 51 L 158 51', { stroke: C.ink, sw: 1 }) + text(212, 55, '抽到', { size: 11.5, anchor: 'start', fill: C.ink });
    s += text(120, 144, '示意概率，不是模型实测；抽中的也只是可能的结果之一', { size: 11.5, aux: true });
    return s;
  },
  mtp: () => {
    // DeepSeek-V3's MTP is sequential: the main model predicts the next token, and the MTP module continues from the main model's representation to predict one more.
    // The three tokens use distinguishing colors o1, o2, o3: t_{i+1} is both the main model's output and the MTP module's input, so the two places share a color
    let s = '';
    s += box(26, 52, 72, 40, { fill: C.paper, stroke: C.ink, sw: 1.25, r: 4 }) + text(62, 76, '主模型', { size: 11.5, fill: C.ink });
    s += box(138, 52, 72, 40, { fill: C.paper, stroke: C.ink, sw: 1.25, r: 4 }) + text(174, 76, 'MTP 模块', { size: 11.5, fill: C.ink });
    s += arrow(100, 72, 136, 72, { stroke: C.ink, sw: 1.25 }) + math(118, 66, 'h', { size: 11.5, fill: C.soft });
    s += arrow(62, 120, 62, 94, { stroke: C.soft }) + math(62, 134, 't', { size: 12, fill: C.o1, sub: 'i' });
    s += arrow(174, 120, 174, 94, { stroke: C.soft }) + math(174, 134, 't', { size: 12, fill: C.o2, sub: 'i+1' });
    s += arrow(62, 50, 62, 30, { stroke: C.ink }) + math(62, 22, 't', { size: 12, fill: C.o2, sub: 'i+1' });
    s += arrow(174, 50, 174, 30, { stroke: C.ink }) + math(174, 22, 't', { size: 12, fill: C.o3, sub: 'i+2' });
    s += link(80, 20, 156, 20) + text(118, 14, '共享输出头', { size: 11.5 });
    return s;
  },

  // ── Engineering ───────────────────────
  'kv-cache': () => {
    // Each prior word's K and V are computed once and stored (hatched); a new word computes only its own row and appends it.
    // The new word's q is scored against every earlier row and discarded after use, so q is not cached.
    let s = '';
    const rows = 6, y0 = 22, rh = 15, xK = 54, xV = 102, w = 42;
    s += math(xK + w / 2, y0 - 4, 'K', { size: 12, fill: C.k }) + math(xV + w / 2, y0 - 4, 'V', { size: 12, fill: C.v });
    for (let i = 0; i < rows; i++) {
      const y = y0 + 4 + i * rh, last = i === rows - 1;
      if (!last) {
        s += cached(xK, y, w, 11) + box(xK, y, w, 11, { stroke: C.k, sw: 1.1, r: 2 });
        s += cached(xV, y, w, 11) + box(xV, y, w, 11, { stroke: C.v, sw: 1.1, r: 2 });
      } else {
        s += box(xK, y, w, 11, { fill: C.k, op: 0.85, r: 2 }) + box(xV, y, w, 11, { fill: C.v, op: 0.85, r: 2 });
      }
      s += line(152, y + 5.5, 184, y0 + 4 + (rows - 1) * rh + 5.5, { stroke: C.q, sw: 1, sop: 0.55 });
    }
    s += box(184, y0 + 4 + (rows - 1) * rh - 3, 26, 17, { stroke: C.q, sw: 1.25, dash: '3 2', r: 3 });
    s += math(197, y0 + 4 + (rows - 1) * rh + 10, 'q', { size: 12, fill: C.q });
    s += text(197, y0 + 4 + rows * rh + 14, '用完就丢', { size: 11.5, fill: C.soft });
    s += text(48, y0 + 4 + (rows - 1) * rh + 9, '新', { size: 11.5, fill: C.ink, anchor: 'end' });
    s += legendCached(54, 136, '推理时缓存');
    return s;
  },
  'paged-attention': () => {
    // A request's 4 logical blocks are laid out in order; in GPU memory they are scattered across different physical blocks. The indices correspond, so the connecting lines cross.
    // The 4 blocks use distinguishing colors o1–o4 (light tint), each logical block matching the physical block holding it; other requests' blocks are neutral gray
    let s = '';
    const lx = 16, ly = 30;
    const px = 104, py = 24, cw = 22, ch = 17, cols = 5, gx = 3, gy = 4;
    const mine: [number, number][] = [[2, 1], [0, 3], [3, 0], [1, 4]];
    const other: [number, number][] = [[0, 0], [1, 1], [2, 3], [3, 2], [0, 4], [1, 2]];
    const cellX = (c: number) => px + c * (cw + gx), cellY = (r: number) => py + r * (ch + gy);
    mine.forEach(([r, c], i) => { s += link(lx + 34, ly + i * 21 + 8, cellX(c), cellY(r) + ch / 2, { stroke: C.ink, sw: 1 }); });
    for (let i = 0; i < 4; i++) { s += box(lx, ly + i * 21, 34, 16, { fill: OBJ[i], op: 0.3, r: 2 }); s += text(lx + 17, ly + i * 21 + 12, String(i), { fixed: true, size: 11.5, fill: C.ink, font: 'mono' }); }
    s += text(lx + 17, 128, '逻辑块', { size: 11.5 });
    for (let r = 0; r < 4; r++) for (let c = 0; c < cols; c++) {
      const mi = mine.findIndex(([a, b]) => a === r && b === c), isOther = other.some(([a, b]) => a === r && b === c);
      s += box(cellX(c), cellY(r), cw, ch, mi >= 0 ? { fill: OBJ[mi], op: 0.3, r: 2 } : { fill: isOther ? C.ink : C.fill, op: isOther ? 0.22 : 1, r: 2 });
      if (mi >= 0) s += text(cellX(c) + cw / 2, cellY(r) + 12.5, String(mi), { size: 11.5, fill: C.ink, font: 'mono' });
    }
    s += text(px + 2.5 * (cw + gx), 128, '物理块', { size: 11.5 });
    s += box(176, 136, 8, 8, { fill: C.ink, op: 0.22, r: 1.5 }) + text(188, 143.5, '别的请求', { size: 11.5, anchor: 'start', aux: true });
    return s;
  },
  'radix-attention': () => {
    // Prefix tree: requests with the same beginning share the leading nodes. Hit nodes are hatched (KV already cached), newly added ones have solid outlines, evicted ones are dashed with an ×.
    // The two requests' distinct endings (问题 1, 问题 2) use distinguishing colors o1 and o2, so readers can see that they share the nodes above;
    // the figure has failure red (×), so o3 is not used
    let s = '';
    const node = (x: number, y: number, t: string, kind: 'hit' | 'new' | 'evict', tint?: string) => {
      let o = '';
      if (kind === 'hit') o += cached(x - 26, y - 10, 52, 20, { r: 4, tint }) + box(x - 26, y - 10, 52, 20, { stroke: C.ink, sw: 1.25, r: 4 });
      if (kind === 'new') o += box(x - 26, y - 10, 52, 20, { fill: C.paper, r: 4 }) + (tint ? box(x - 26, y - 10, 52, 20, { fill: tint, op: 0.28, r: 4 }) : '') + box(x - 26, y - 10, 52, 20, { stroke: C.ink, sw: 1.5, r: 4 });
      if (kind === 'evict') o += box(x - 26, y - 10, 52, 20, { stroke: C.soft, dash: '3 2', r: 4 }) + path(`M ${x + 30} ${y - 4} l 7 7 m 0 -7 l -7 7`, { stroke: C.bad, sw: 1.25 });
      return o + text(x, y + 4, t, { size: 11.5, fill: kind === 'evict' ? C.soft : C.ink });
    };
    s += line(120, 38, 70, 60, { stroke: C.soft }) + line(120, 38, 170, 60, { stroke: C.soft });
    s += line(70, 80, 40, 98, { stroke: C.soft }) + line(70, 80, 100, 98, { stroke: C.soft });
    s += node(120, 28, '系统提示', 'hit') + node(70, 70, '文档 A', 'hit') + node(170, 70, '文档 B', 'evict');
    s += node(40, 108, '问题 1', 'hit', C.o1) + node(100, 108, '问题 2', 'new', C.o2);
    return s;
  },
  hicache: () => {
    // Three storage tiers laid out at equal width: KV blocks that don't fit in GPU memory move to host memory and then to external storage (SSD, distributed storage, etc.), and are fetched back into GPU memory when needed.
    // The three tiers use distinguishing colors o1, o2, o3: each tier's name and the blocks it holds (light tint under the hatching) share a color; empty slots are neutral gray
    let s = '';
    const tiers = ['显存', '内存', '外部存储'];
    tiers.forEach((t, i) => {
      const y = 24 + i * 36;
      s += text(54, y + 15, t, { size: 11.5, fill: OBJ[i], anchor: 'end' });
      for (let j = 0; j < 6; j++) {
        const used = i === 0 ? j < 6 : i === 1 ? j < 4 : j < 2;
        s += used ? cached(60 + j * 22, y + 2, 18, 18, { r: 2, tint: OBJ[i] }) + box(60 + j * 22, y + 2, 18, 18, { stroke: C.ink, sw: 1.1, r: 2 }) : box(60 + j * 22, y + 2, 18, 18, { fill: C.fill, r: 2 });
      }
    });
    s += arrow(196, 30, 196, 100, { stroke: C.soft, sw: 1.25 }) + arrow(212, 100, 212, 30, { stroke: C.ink, sw: 1.25 });
    s += text(238, 140, '挪出 / 取回', { size: 11.5, anchor: 'end' });
    return s;
  },
  'flash-attention': () => {
    // The N×N score table is never stored (dashed box). Each step loads one tile of Q, K and V into SRAM and computes that small tile of scores on the fly,
    // updates the row's running max and row sum via online softmax, rescales the existing output, then multiplies by V and accumulates into O.
    // What is written to GPU memory is O plus two statistics per row (m, ℓ); the figure draws only the main output O and omits the statistics.
    let s = '';
    const x = 56, y = 34, n = 76;
    s += box(x, y, n, n, { stroke: C.soft, dash: '3 3', r: 2 });
    s += text(x + n / 2, y + n / 2 + 4, 'N×N', { size: 11.5, fill: C.soft });
    s += text(x + n / 2, y + n + 14, '不存下来', { size: 11.5 });
    s += box(x - 14, y, 9, n, { fill: C.paper, stroke: C.q, sw: 1.1, r: 2 }) + box(x - 14, y + 38, 9, 19, { fill: C.q, op: 0.85, r: 2 });
    s += box(x, y - 14, n, 9, { fill: C.paper, stroke: C.k, sw: 1.1, r: 2 }) + box(x + 19, y - 14, 19, 9, { fill: C.k, op: 0.85, r: 2 });
    s += math(x - 9.5, y + n + 14, 'Q', { size: 12, fill: C.q });
    s += math(x + n + 6, y - 6, 'K', { size: 12, fill: C.k, anchor: 'start' });
    const sx = 166, sy = 30, sw = 62, sh = 54;
    s += box(sx, sy, sw, sh, { stroke: C.ink, sw: 1.25, r: 3 });
    s += text(sx + sw / 2, sy - 5, '片上 SRAM', { size: 11.5, fill: C.ink });
    s += box(sx + 6, sy + 8, 7, 18, { fill: C.q, op: 0.85, r: 1.5 }) + box(sx + 17, sy + 8, 18, 7, { fill: C.k, op: 0.85, r: 1.5 }) + box(sx + 39, sy + 8, 7, 18, { fill: C.v, op: 0.85, r: 1.5 });
    s += box(sx + 17, sy + 19, 18, 18, { fill: C.ink, op: 0.7, r: 1.5 });
    s += text(sx + sw / 2, sy + sh - 6, '现算现用', { size: 10.5, fill: C.soft, aux: true });
    s += arrow(x - 4, y + 47, sx - 3, sy + 18, { stroke: C.q, sw: 1.1 }) + arrow(x + 40, y - 10, sx - 3, sy + 10, { stroke: C.k, sw: 1.1 });
    s += arrow(sx + sw / 2, sy + sh + 2, sx + sw / 2, 108, { stroke: C.ink, sw: 1.25 });
    s += box(sx + 2, 110, sw - 4, 9, { fill: C.ink, op: 0.85, r: 2 });
    s += math(sx + 8, 134, 'O', { size: 12, fill: C.ink }) + text(sx + 16, 134, '写回', { size: 10.5, anchor: 'start', aux: true });
    return s;
  },
  'speculative-decoding': () => {
    // The small model guesses 4 tokens and the large model verifies all of them in one forward pass: the first 2 are accepted, the 3rd is rejected and replaced by one from the large model, and the rest are discarded.
    // Tokens from the two models use distinguishing colors: the small model's guesses o1, the large model's replacement o2; verification results use “对了” (correct) green and failure red, so o3 and o4 are not used
    let s = '';
    const x0 = 60, step = 36, w = 28;
    s += text(x0 - 10, 44, '猜', { size: 11.5, fill: C.o1, anchor: 'end' });
    s += text(x0 - 10, 88, '验', { size: 11.5, fill: C.soft, anchor: 'end' });
    for (let i = 0; i < 4; i++) {
      const x = x0 + i * step, rej = i === 2, void_ = i === 3;
      s += box(x, 30, w, 20, { fill: C.o1, op: void_ ? 0.1 : 0.28, r: 3 });
      if (rej) s += line(x + 4, 40, x + w - 4, 40, { stroke: C.bad, sw: 1.4 });
      if (void_) { s += text(x + w / 2, 66, '作废', { size: 11.5, fill: C.soft }); continue; }
      s += line(x + w / 2, 52, x + w / 2, 72, { stroke: C.line });
      s += box(x, 74, w, 20, { fill: rej ? C.bad : C.good, op: 0.15, stroke: rej ? C.bad : C.good, sw: 1.4, r: 3 });
      s += rej ? path(`M ${x + 9} 79 l 10 10 m 0 -10 l -10 10`, { stroke: C.bad, sw: 1.5 }) : path(`M ${x + 8} 84 l 4 4 l 8 -9`, { stroke: C.good, sw: 1.6 });
      if (rej) { s += line(x + w / 2, 96, x + w / 2, 104, { stroke: C.line }); s += box(x, 106, w, 20, { fill: C.o2, op: 0.35, r: 3 }); s += text(x - 6, 120, '大模型补', { size: 11.5, fill: C.o2, anchor: 'end' }); }
    }
    s += text(238, 120, '本轮得 3 个', { size: 11.5, fill: C.ink, anchor: 'end' });
    return s;
  },
  'continuous-batching': () => {
    // Top: static batching; after a short request finishes, its slot sits idle (dashed) until the longest one is done. Bottom: continuous batching; a freed slot takes a new request immediately.
    // The original 4 requests use distinguishing colors o1–o4, with the same request in the same color in both rows; the 5 new requests admitted later are merged into neutral gray
    let s = '';
    const x0 = 52, unit = 15, rh = 9, gap = 3;
    const lens = [6, 3, 5, 2];
    const row = (y: number, i: number) => y + i * (rh + gap);
    s += text(x0 - 8, 36, '静态', { size: 11.5, fill: C.soft, anchor: 'end' });
    lens.forEach((L, i) => {
      s += box(x0, row(26, i), L * unit, rh, { fill: OBJ[i], op: 0.55, r: 2 });
      if (L < 6) s += box(x0 + L * unit + 1, row(26, i), (6 - L) * unit - 1, rh, { stroke: C.soft, dash: '2 2', r: 2 });
    });
    s += text(x0 - 8, 94, '连续', { size: 11.5, fill: C.soft, anchor: 'end' });
    const fill = [[6, 4], [3, 6], [5, 4], [2, 5, 3]];
    fill.forEach((seq, i) => {
      let x = x0;
      seq.forEach((L, j) => { s += box(x, row(84, i), L * unit - 1.5, rh, j === 0 ? { fill: OBJ[i], op: 0.55, r: 2 } : { fill: C.ink, op: 0.4, r: 2 }); x += L * unit; });
    });
    s += arrow(x0, 136, 226, 136, { stroke: C.soft, sw: 1 }) + text(226, 149, '时间', { size: 11.5, anchor: 'end' });
    return s;
  },
  'expert-parallel': () => {
    // 8 experts spread over 4 GPUs. A token on GPU 0 is routed to two experts and sent to GPU 1 and GPU 3 respectively.
    // The 4 GPUs use light tints of distinguishing colors o1–o4, so readers can see the token cross GPUs; whether an expert is selected is still shown in neutral ink
    let s = '';
    for (let i = 0; i < 4; i++) {
      const x = 14 + i * 56;
      s += box(x, 84, 48, 32, { fill: OBJ[i], op: 0.22, r: 3 });
      s += text(x + 24, 132, `GPU ${i}`, { size: 11.5, font: 'mono', fill: OBJ[i] });
      for (let j = 0; j < 2; j++) {
        const on = (i === 1 && j === 1) || (i === 3 && j === 0);
        s += box(x + 7 + j * 19, 93, 15, 15, { fill: on ? C.ink : C.fill, op: on ? 0.85 : 1, r: 2 });
      }
    }
    s += dot(38, 72, 5.5, { fill: C.ink, op: 0.85 });
    s += path('M 42 68 C 60 44, 100 44, 115 84', { stroke: C.ink, sw: 1.25 });
    s += arrow(114, 80, 116, 88, { stroke: C.ink, sw: 1.25 });
    s += path('M 42 68 C 70 26, 180 26, 196 84', { stroke: C.ink, sw: 1.25 });
    s += arrow(195, 80, 197, 88, { stroke: C.ink, sw: 1.25 });
    s += text(38, 58, 'token', { size: 11.5, fill: C.soft });
    return s;
  },
  mrope: () => {
    // An image cut into 3×3 patches: each patch has two position indices (row, column); M-RoPE splits the rotary dimensions into three sections, rotated by time, row and column respectively.
    // The three sections correspond to three axes, in distinguishing colors o1 (time), o2 (row), o3 (column); “行” and “列” on the left share colors with the row and column numbers on the patches.
    // These three sections are rotary dimensions shared by q and k, not the query itself, so Q blue is not used
    let s = '';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s += box(20 + c * 26, 28 + r * 26, 22, 22, { fill: C.ink, op: 0.12 + ((r * 3 + c) % 4) * 0.12, stroke: C.line, r: 2 });
    s += spans(59, 18, [['图像块（'], ['行', C.o2], [', '], ['列', C.o3], ['）']], { size: 11.5 });
    s += spans(31, 44, [['0', C.o2], [',', C.ink], ['0', C.o3]], { size: 10.5 }) + spans(83, 96, [['2', C.o2], [',', C.ink], ['2', C.o3]], { size: 10.5 });
    const seg = [['时间', 0.3], ['行', 0.55], ['列', 0.8]] as const;
    s += arrow(106, 66, 126, 66, { stroke: C.soft });
    seg.forEach(([lab, op], i) => {
      const y = 34 + i * 30;
      s += box(134, y, 92, 18, { fill: OBJ[i], op: 0.25, r: 2 });
      s += text(140, y + 13, lab, { size: 11.5, fill: C.ink, anchor: 'start' });
      s += dot(214, y + 9, 5, { fill: C.paper, stroke: OBJ[i], sw: 1 }) + line(214, y + 9, 214 + 4 * Math.cos(op * 6), y + 9 - 4 * Math.sin(op * 6), { stroke: OBJ[i], sw: 1.1 });
    });
    s += text(180, 136, '旋转维度分三段', { size: 11.5 });
    return s;
  },
  mamba: () => {
    // State space: a fixed-size state h; for each incoming token it first decays, then is written via B and read via C;
    // Mamba makes the step size Δ, B and C depend on the current token, hence “selective”. A is a fixed parameter; the decay exp(Δ·A) varies with the token through Δ
    let s = '';
    s += grid(98, 34, 4, 4, 9, 2, (r, c) => ({ fill: C.r, op: 0.18 + rnd(r, c) * 0.4, stroke: C.r }));
    s += math(118, 98, 'h', { size: 12, fill: C.ink, sub: 't' });
    s += arrow(34, 56, 92, 56, { stroke: C.soft }) + math(26, 60, 'x', { size: 12, sub: 't' });
    s += text(62, 48, '写入 B', { size: 11.5 });
    s += arrow(146, 56, 204, 56, { stroke: C.soft }) + math(214, 60, 'y', { size: 12, sub: 't' });
    s += text(176, 48, '读出 C', { size: 11.5 });
    s += path('M 104 84 C 92 118, 148 118, 136 84', { stroke: C.soft, sw: 1.1 }) + text(120, 128, '衰减（由 Δ 随 token 变）', { size: 11.5 });
    s += text(120, 146, '状态大小固定，不存 K、V', { size: 11.5, aux: true });
    return s;
  },
  'moe-routing': () => {
    // Load on 8 experts: on the left, without balancing, a few experts are swamped while the rest sit idle; on the right, after adding a bias, expert loads are close to even.
    // The two swamped experts on the left are the problem values, in failure red; the rest are neutral ink
    let s = '';
    const bad = [0.95, 0.85, 0.2, 0.1, 0.08, 0.06, 0.05, 0.04];
    const good = [0.55, 0.5, 0.48, 0.52, 0.46, 0.5, 0.47, 0.52];
    const col = (x0: number, vs: number[], lab: string) => {
      let o = line(x0 - 2, 110, x0 + 8 * 11, 110, { stroke: C.line });
      vs.forEach((v, i) => { const h = v * 70; o += box(x0 + i * 11, 110 - h, 8, h, { fill: v > 0.7 ? C.bad : C.ink, op: v > 0.7 ? 0.85 : 0.45, r: 1 }); });
      return o + text(x0 + 43, 128, lab, { size: 11.5 });
    };
    s += col(16, bad, '不管：挤在几个上');
    s += col(132, good, '加偏置：大致均匀');
    s += text(120, 22, '每个专家分到的 token', { size: 11.5, fill: C.ink });
    return s;
  },
  'lm-head': () => {
    // The last layer's vector h is multiplied by a large “vocabulary × dimension” matrix, giving one score per token; this matrix can be shared with the input Embedding table.
    // The highest-scoring word uses distinguishing color o1: its row in the matrix and its score share the color; the other words are merged into neutral gray
    let s = '';
    s += vec(20, 40, 6, { cell: 9, gap: 2, fill: C.ink, op: (i) => 0.3 + (i % 3) * 0.2 }) + math(24, 118, 'h', { size: 12 });
    s += text(25, 32, 'd 维', { size: 11.5, aux: true });
    s += box(52, 30, 92, 74, { fill: C.fill, stroke: C.line, r: 3 });
    s += box(52, 30 + 9.25, 92, 9.25, { fill: C.o1, op: 0.3, r: 0 });
    for (let i = 1; i < 8; i++) s += line(52, 30 + i * 9.25, 144, 30 + i * 9.25, { stroke: C.paper, sw: 1 });
    s += text(98, 122, '词表 × d', { size: 11.5 });
    s += text(98, 138, '可与 Embedding 共用', { size: 11.5, aux: true });
    s += arrow(150, 66, 168, 66, { stroke: C.soft });
    const sc = [0.3, 0.9, 0.2, 0.5, 0.15, 0.4, 0.1];
    sc.forEach((v, i) => { s += box(176, 32 + i * 10, v * 50, 7, v > 0.8 ? { fill: C.o1, op: 0.85, r: 1 } : { fill: C.ink, op: 0.35, r: 1 }); });
    s += text(238, 122, '每个词一个分', { size: 11.5, anchor: 'end' });
    return s;
  },
  'chunked-prefill': () => {
    // Timelines: on top, a long input's prefill runs in one go and other requests' decode steps are blocked; below, it is cut into small chunks that alternate with decode steps.
    // The two kinds of request use distinguishing colors: the long input's prefill o1, other requests' decode steps o2, so readers can see the bottom row alternate between them
    let s = '';
    const y1 = 40, y2 = 100;
    s += text(14, y1 - 12, '一次做完', { size: 11.5, anchor: 'start' });
    s += box(14, y1, 120, 16, { fill: C.o1, op: 0.3, r: 2 }) + text(74, y1 + 12, '预填充', { size: 11.5, fill: C.ink });
    for (let i = 0; i < 5; i++) s += box(138 + i * 18, y1, 14, 16, { fill: C.o2, op: 0.3, r: 2 });
    s += text(120, y1 + 32, '别人的生成要等它做完', { size: 11.5, aux: true });
    s += text(14, y2 - 12, '切成小块', { size: 11.5, anchor: 'start' });
    for (let i = 0; i < 5; i++) {
      s += box(14 + i * 44, y2, 26, 16, { fill: C.o1, op: 0.3, r: 2 });
      s += box(42 + i * 44, y2, 12, 16, { fill: C.o2, op: 0.3, r: 2 });
    }
    s += arrow(14, 132, 230, 132, { stroke: C.soft, sw: 1 }) + text(230, 146, '时间', { size: 11.5, anchor: 'end' });
    return s;
  },
  'pd-disaggregation': () => {
    // Two GPU groups: the left only does prefill, the right only token-by-token generation, with the KV cache transferred between them. The two groups use light tints of distinguishing colors o1 and o2
    let s = '';
    const gpu = (x: number, lab: string, fill: string) => box(x, 40, 70, 56, { fill, op: 0.22, r: 4 }) + text(x + 35, 74, lab, { size: 11.5, fill: C.ink });
    s += gpu(16, '预填充', C.o1) + text(51, 30, 'GPU 组 A', { size: 11.5 });
    s += gpu(154, '逐词生成', C.o2) + text(189, 30, 'GPU 组 B', { size: 11.5 });
    s += cached(104, 58, 32, 20, { r: 2 }) + box(104, 58, 32, 20, { stroke: C.ink, sw: 1.1, r: 2 });
    s += arrow(88, 68, 102, 68, { stroke: C.soft }) + arrow(138, 68, 152, 68, { stroke: C.soft });
    s += text(120, 112, '搬 KV cache', { size: 11.5, fill: C.ink });
    s += text(120, 128, '两边各按自己的瓶颈配置', { size: 11.5, aux: true });
    return s;
  },
  gptq: () => {
    // One row of weights quantized column by column: the error of the quantized columns (solid) is compensated, using second-order information, onto the not-yet-quantized columns (arrow).
    // The column being quantized uses distinguishing color o1; the other columns are merged into neutral colors (quantized in ink, not yet quantized in light gray)
    let s = '';
    for (let j = 0; j < 8; j++) {
      const x = 22 + j * 24, done = j < 3, cur = j === 3;
      s += box(x, 50, 18, 34, done ? { fill: C.ink, op: 0.8, r: 2 } : cur ? { fill: C.o1, op: 0.55, r: 2 } : { fill: C.fill, stroke: C.line, r: 2 });
    }
    s += text(58, 40, '已量化', { size: 11.5, fill: C.ink });
    s += text(170, 40, '还没量化', { size: 11.5 });
    s += path('M 103 90 C 118 112, 150 112, 166 92', { stroke: C.soft, sw: 1.1 }) + arrow(160, 98, 166, 91, { stroke: C.soft });
    s += text(130, 124, '把误差补到后面的列', { size: 11.5, fill: C.ink });
    s += text(130, 140, '用校准输入的 Hessian', { size: 11.5, aux: true });
    return s;
  },
  awq: () => {
    // One group of weights shares a scale: the channel with large activation (thick input line) is multiplied by s before quantization, and the activation side is divided by s, leaving the output unchanged.
    // Activations and weights are two different things, in distinguishing colors o1 and o2 (labels matching), with shade showing magnitude: the salient channel dark, the rest light
    let s = '';
    const acts = [0.3, 0.35, 1.0, 0.3, 0.4, 0.25];
    acts.forEach((a, i) => {
      const y = 30 + i * 16;
      s += line(18, y + 5, 54, y + 5, { stroke: C.o1, sw: a > 0.9 ? 3 : 1.25, sop: a > 0.9 ? 1 : 0.55 });
      s += box(60, y, a > 0.9 ? 44 : 22, 10, { fill: C.o2, op: a > 0.9 ? 0.85 : 0.35, r: 1.5 });
    });
    s += text(36, 22, '激活', { size: 11.5, fill: C.o1 }) + text(82, 22, '权重', { size: 11.5, fill: C.o2 });
    s += text(118, 70, '× s', { size: 12, fill: C.ink, anchor: 'start' });
    s += text(180, 56, '重要通道放大', { size: 11.5, fill: C.ink });
    s += text(180, 74, '再量化', { size: 11.5, fill: C.ink });
    s += text(180, 96, '激活 ÷ s', { size: 11.5, fill: C.o1 });
    s += text(180, 120, '输出不变', { size: 11.5, aux: true });
    return s;
  },
  smoothquant: () => {
    // Left: one activation channel is especially large (an outlier) while the weights are all similar; right: after per-channel division by s the activations flatten, and the weights, multiplied by s, become slightly uneven.
    // Activations o1, weights o2 (labels matching), the same on both sides so readers can follow how each changes; the outlier activation is a problem value in failure red (hence no o3)
    let s = '';
    const act = [0.2, 0.25, 1.0, 0.22, 0.18];
    const w = [0.4, 0.45, 0.42, 0.38, 0.44];
    // 5 bars per group, bar width 6, spacing 8, group width 38
    const bars = (x0: number, vs: number[], k: number, fill: string, out = -1) => vs.map((v, i) => box(x0 + i * 8, 76 - v * k, 6, v * k, { fill: i === out ? C.bad : fill, op: i === out ? 0.85 : 0.7, r: 1 })).join('');
    s += bars(14, act, 50, C.o1, 2) + text(31, 92, '激活', { size: 11.5, fill: C.o1 });
    s += bars(62, w, 50, C.o2) + text(79, 92, '权重', { size: 11.5, fill: C.o2 });
    s += arrow(108, 54, 126, 54, { stroke: C.soft });
    const s2 = act.map((a, i) => Math.sqrt(a / w[i]));
    s += bars(138, act.map((a, i) => a / s2[i]), 50, C.o1);
    s += bars(190, w.map((v, i) => v * s2[i]), 50, C.o2);
    s += text(186, 92, '都比较平', { size: 11.5, fill: C.ink });
    s += text(120, 22, '把激活的难度挪一半给权重', { size: 11.5, fill: C.ink });
    s += text(120, 128, '激活 ÷ s，权重 × s', { size: 11.5, aux: true });
    return s;
  },
  qat: () => {
    // Forward: weights first pass through “fake quantization” (snapped to the grid) and are then used in computation; backward: the derivative of rounding is treated as 1 and passed straight back (STE).
    // Forward and backward are two passes, in distinguishing colors o1 and o2: arrows and annotations share colors; boxes stay neutral
    let s = '';
    s += box(16, 44, 46, 26, { fill: C.paper, stroke: C.soft, r: 3 }) + text(39, 61, '权重', { size: 11.5, fill: C.ink });
    s += arrow(64, 57, 86, 57, { stroke: C.o1, sw: 1.5 });
    s += box(88, 44, 60, 26, { fill: C.ink, op: 0.12, stroke: C.ink, sw: 1.1, r: 3 }) + text(118, 61, '伪量化', { size: 11.5, fill: C.ink });
    s += arrow(150, 57, 172, 57, { stroke: C.o1, sw: 1.5 });
    s += box(174, 44, 50, 26, { fill: C.paper, stroke: C.soft, r: 3 }) + text(199, 61, '前向', { size: 11.5, fill: C.ink });
    s += text(118, 32, '前向：用量化后的值', { size: 11.5, fill: C.o1 });
    s += path('M 199 74 C 199 106, 39 106, 39 74', { stroke: C.o2, sw: 1.5, dash: '3 2.5' }) + arrow(42, 82, 39, 75, { stroke: C.o2 });
    s += text(120, 120, '反向：把取整当作恒等（STE）', { size: 11.5, fill: C.o2 });
    return s;
  },
  quantization: () => {
    // 4 bits allow only 16 values: original values (the diagonal) are rounded to the nearest of evenly spaced steps.
    // Original and quantized values are two curves in distinguishing colors o1 and o2, with labels matching
    let s = '';
    const x0 = 26, y0 = 124, L = 186;
    s += line(x0, y0, x0 + L, y0, { stroke: C.soft }) + line(x0, y0, x0, y0 - 104, { stroke: C.soft });
    s += line(x0, y0, x0 + L, y0 - 100, { stroke: C.o1, sw: 1.5, dash: '3 3' });
    let st = `M ${x0} ${y0}`;
    const n = 16;
    for (let i = 0; i < n; i++) { const y = y0 - ((i + 0.5) / n) * 100; st += ` V ${y} H ${x0 + ((i + 1) / n) * L}`; }
    s += path(st, { stroke: C.o2, sw: 1.75 });
    s += text(x0 + L, y0 - 104, '原值', { size: 11.5, anchor: 'end', fill: C.o1 });
    s += text(x0 + L, y0 + 14, '4 位：16 个取值', { size: 11.5, anchor: 'end', fill: C.o2 });
    return s;
  },
};

// Some components are drawn differently for different models (e.g. Kimi Linear's MLA has no RoPE); variant selects the drawing
const variants: Record<string, () => string> = {
  'mla:nope': () => mlaFig(false),
  'mla:nope0': () => mlaFig(false, false),
  'moe:noshared': () => moeFig(false),
};

// scale: text magnification in thumbnails (see thumbScale in kit.ts); defaults to 1
// Components with no illustration yet (e.g. post-training pages whose entry was just created and whose text is still to be written): draw a blank so the page doesn't break.
// Once a real illustration exists, add it to figs and this path is no longer reached.
function pending() {
  return box(6, 6, 228, 138, { stroke: C.soft, sw: 1, r: 10, dash: '5 5', sop: 0.45 })
    + text(120, 82, '待写', { size: 13, fill: C.soft });
}

export function figure(id: string, variant?: string, scale = 1): string {
  const v = variant && variants[`${id}:${variant}`];
  const f = v || figs[id] || pending;
  return thumbScale(scale, () => svg(f(), id));
}
