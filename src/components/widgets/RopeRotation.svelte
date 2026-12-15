<script lang="ts">
  // Two tokens a fixed distance apart, shifted later together. Compare two ways of adding position to q and k:
  // - Adding a position vector: q = q₀ + p(m), k = k₀ + p(n). Expanding the dot product, the terms q₀·p(n) and p(m)·k₀ depend on both content and absolute position, so any shift changes the score.
  // - Rotation (RoPE): q = R(mθ)q₀, k = R(nθ)k₀. The dot product = q₀ᵀ R((n−m)θ) k₀, which depends only on n − m.
  // Only one pair of dimensions (one 2D plane) is drawn, and the vectors and θ are illustrative; a real model has dozens of dimension pairs per head, each with its own θ.
  // Only one variable changes at a time: the slider changes only "how far both are shifted"; the gap between them is chosen separately with the buttons above.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { ropeRotationText } from '../../i18n/widgets/RopeRotation';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/RopeRotation.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = ropeRotationText(locale);
  const TH = 0.45;                       // radians rotated per position (illustrative)
  const q0 = [1.0, 0.25], k0 = [0.75, -0.55];
  const P = 0.7;                          // length of the position vector (illustrative)
  const gaps = [1, 3, 6];
  let gap = $state(3);
  let shift = $state(0);
  let mode: 'add' | 'rope' = $state('rope');
  let dragging = $state(false);
  const MAXS = 24;

  const rot = (v: number[], a: number) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
  const pos = (t: number) => [P * Math.cos(t * TH), P * Math.sin(t * TH)];
  const add = (a: number[], b: number[]) => [a[0] + b[0], a[1] + b[1]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1];
  // q is at the later position m, k at the earlier position n = m − gap
  const vecs = (md: 'add' | 'rope', s: number, g: number) => {
    const m = g + s, n = s;
    return md === 'rope' ? { q: rot(q0, m * TH), k: rot(k0, n * TH), m, n } : { q: add(q0, pos(m)), k: add(k0, pos(n)), m, n };
  };
  let cur = $derived(vecs(mode, shift, gap));
  let score = $derived(dot(cur.q, cur.k));
  let base = $derived(dot(vecs(mode, 0, gap).q, vecs(mode, 0, gap).k));
  let curve = $derived(Array.from({ length: MAXS + 1 }, (_, s) => { const v = vecs(mode, s, gap); return dot(v.q, v.k); }));
  let other = $derived(Array.from({ length: MAXS + 1 }, (_, s) => { const v = vecs(mode === 'rope' ? 'add' : 'rope', s, gap); return dot(v.q, v.k); }));
  let spread = $derived(Math.max(...curve) - Math.min(...curve));

  // Two drawings. Wide: the q, k circle and the score curve side by side (560 units, shown at about 1.1×). Narrow,
  // for phones: the curve goes under the circle (300 units, shown at about 0.88×); in the wide drawing the labels
  // shrank to about 5 px there.
  type Geo = { cls: string; VW: number; VH: number; CX: number; CY: number; R: number; capY: number; GX: number; GW: number; GY: number; GH: number; gcap: [number, number] };
  const WIDE: Geo = { cls: 'wide', VW: 560, VH: 230, CX: 130, CY: 120, R: 70, capY: 222, GX: 300, GW: 230, GY: 40, GH: 150, gcap: [300, 24] };
  const NARROW: Geo = { cls: 'narrow', VW: 300, VH: 352, CX: 150, CY: 86, R: 60, capY: 176, GX: 24, GW: 236, GY: 214, GH: 108, gcap: [24, 202] };
  const ang = (v: number[]) => Math.atan2(v[1], v[0]);
  const tip = (g: Geo, v: number[]) => [g.CX + v[0] * g.R, g.CY - v[1] * g.R];
  let qa = $derived(ang(cur.q)), ka = $derived(ang(cur.k));
  // small arc between the two vectors, from k round to q
  const arc = (g: Geo) => {
    let d = qa - ka; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const r = 26, a0 = ka, a1 = ka + d;
    const p0 = [g.CX + Math.cos(a0) * r, g.CY - Math.sin(a0) * r], p1 = [g.CX + Math.cos(a1) * r, g.CY - Math.sin(a1) * r];
    return `M ${p0[0]} ${p0[1]} A ${r} ${r} 0 0 ${d > 0 ? 0 : 1} ${p1[0]} ${p1[1]}`;
  };
  // The score curve: how the score changes as both are shifted later
  const LO = -1.4, HI = 2.2;
  const gy = (g: Geo, v: number) => g.GY + g.GH - ((v - LO) / (HI - LO)) * g.GH;
  const gx = (g: Geo, s: number) => g.GX + (s / MAXS) * g.GW;
  const line = (g: Geo, arr: number[]) => arr.map((v, s) => `${s ? 'L' : 'M'} ${gx(g, s)} ${gy(g, v)}`).join(' ');
  const f2 = (x: number) => (Math.abs(x) < 0.005 ? '0.00' : x.toFixed(2));
</script>

{#snippet pic(g: Geo)}
  {@const { CX, CY, R } = g}
  {@const tq = tip(g, cur.q)}
  {@const tk = tip(g, cur.k)}
  <svg viewBox="0 0 {g.VW} {g.VH}" class={g.cls} role="img" aria-label={s.aria(cur.m, cur.n, f2(score))}>
    <circle cx={CX} cy={CY} r={R} class="ring" />
    <line x1={CX - R - 10} y1={CY} x2={CX + R + 10} y2={CY} class="axis" />
    <line x1={CX} y1={CY - R - 10} x2={CX} y2={CY + R + 10} class="axis" />
    <path d={arc(g)} class="arc" />
    <line x1={CX} y1={CY} x2={tk[0]} y2={tk[1]} class="kv" />
    <circle cx={tk[0]} cy={tk[1]} r="4" class="kd" />
    <line x1={CX} y1={CY} x2={tq[0]} y2={tq[1]} class="qv" />
    <circle cx={tq[0]} cy={tq[1]} r="4" class="qd" />
    <text x={tq[0] + 8} y={tq[1] - 6} class="vq">q<tspan dy="4" class="sub">{cur.m}</tspan></text>
    <text x={tk[0] + 8} y={tk[1] + 14} class="vk">k<tspan dy="4" class="sub">{cur.n}</tspan></text>
    <text x={CX} y={g.capY} class="cap">{s.circleCap}</text>

    <text x={g.gcap[0]} y={g.gcap[1]} class="cap left">{s.curveCap}</text>
    <line x1={g.GX} y1={gy(g, 0)} x2={g.GX + g.GW} y2={gy(g, 0)} class="axis" />
    <path d={line(g, other)} class="ghost" />
    <path d={line(g, curve)} class="curve" class:bad={mode === 'add'} />
    <circle cx={gx(g, shift)} cy={gy(g, score)} r="4.5" class="now" class:bad={mode === 'add'} />
    <text x={g.GX} y={g.GY + g.GH + 20} class="tick">0</text>
    <text x={g.GX + g.GW} y={g.GY + g.GH + 20} class="tick end">{s.shifted(MAXS)}</text>
    <text x={g.GX + g.GW + 6} y={gy(g, curve[MAXS]) + 4} class="tag">{mode === 'rope' ? s.tags.rope : s.tags.add}</text>
    <text x={g.GX + g.GW + 6} y={gy(g, other[MAXS]) + 4} class="tag soft">{mode === 'rope' ? s.tags.add : s.tags.rope}</text>
  </svg>
{/snippet}

<figure class="figure rope" class:dragging>
  <div class="figure-body">
    <div class="top">
      <div class="modes" role="radiogroup" aria-label={s.modesLabel}>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'add'} onclick={() => (mode = 'add')}>{s.modes.add}</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'rope'} onclick={() => (mode = 'rope')}>{s.modes.rope}</button>
      </div>
      <div class="gaps" role="radiogroup" aria-label={s.gapsLabel}>
        <span class="lab">{s.gapsLead}</span>
        {#each gaps as g}<button type="button" class="step-btn" role="radio" aria-checked={gap === g} onclick={() => (gap = g)}>{s.gap(g)}</button>{/each}
      </div>
    </div>

    <div class="slider">
      <label class="lab" for="rr-s">{s.shift}</label>
      <input id="rr-s" type="range" min="0" max={MAXS} step="1" bind:value={shift} aria-valuetext={s.shiftValue(shift)}
        onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} />
      <output class="num">{shift}</output>
    </div>

    {@render pic(WIDE)}
    {@render pic(NARROW)}

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={mode === 'add' && Math.abs(score - base) > 0.01}>{f2(score)}</span>
        <span class="k">{s.stats.score.k}</span>
        <span class="k2">{s.stats.score.k2(cur.m, cur.n)}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={mode === 'add'}>{f2(spread)}</span>
        <span class="k">{s.stats.range.k(MAXS)}</span>
        <span class="k2">{s.stats.range.k2(gap)}</span>
      </div>
      <p class="state" class:bad={mode === 'add' && shift > 0} class:good={mode === 'rope' && shift > 0}>
        {#if mode === 'rope'}
          {s.states.rope(shift, f2(score), gap)}
        {:else}
          {s.states.add(shift, gap, f2(base), f2(score))}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .top { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.6rem 1.4rem; margin-bottom: 0.9rem; }
  .modes, .gaps { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem; align-items: center; }
  .modes .chip-btn { white-space: nowrap; }
  .lab { font-size: 0.86rem; color: var(--soft); white-space: nowrap; }
  .step-btn { font: inherit; font-size: 0.8rem; min-height: 30px; padding: 0 0.6rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  .step-btn[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }
  .slider { max-width: 36rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 2rem; gap: 1rem; align-items: center; }
  .slider input { width: 100%; }
  .slider output { font-size: 1.1rem; font-weight: 650; color: var(--ink); text-align: right; }
  svg { display: block; width: 100%; max-width: 44rem; margin: 0.6rem auto 0; overflow: visible; }
  svg.narrow { display: none; }
  @container (max-width: 36rem) {
    svg.wide { display: none; }
    svg.narrow { display: block; max-width: 19rem; }
    .narrow .tick, .narrow .tag { font-size: 12px; }
    .narrow .sub { font-size: 11.5px; }
  }
  .ring { fill: none; stroke: var(--fig-line); }
  .axis { stroke: var(--fig-line); stroke-width: 1; }
  .arc { fill: none; stroke: var(--fig-ink); stroke-width: 1.25; }
  .qv { stroke: var(--c-query); stroke-width: 2.5; }
  .kv { stroke: var(--c-key); stroke-width: 2.5; }
  .qd { fill: var(--c-query); } .kd { fill: var(--c-key); }
  .vq, .vk { font-family: 'KaTeX_Math', serif; font-style: italic; font-size: 15px; }
  .vq { fill: var(--c-query); } .vk { fill: var(--c-key-ink); }
  .sub { font-family: var(--font-ui); font-style: normal; font-size: 10px; }
  .cap { font-size: 12px; fill: var(--fig-text); text-anchor: middle; }
  .cap.left { text-anchor: start; }
  .tick { font-size: 11px; fill: var(--fig-text); }
  .tick.end { text-anchor: end; }
  .tag { font-size: 11.5px; fill: var(--fig-ink); }
  .tag.soft { fill: var(--fig-text); }
  .curve { fill: none; stroke: var(--fig-ink); stroke-width: 2; }
  .curve.bad { stroke: var(--c-bad); }
  .ghost { fill: none; stroke: var(--fig-line); stroke-width: 1.5; stroke-dasharray: 4 3; }
  .now { fill: var(--surface); stroke: var(--fig-ink); stroke-width: 2; }
  .now.bad { stroke: var(--c-bad); }

  .readout { max-width: 44rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.5rem; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
  .state.good { color: var(--c-value-ink); }
</style>
