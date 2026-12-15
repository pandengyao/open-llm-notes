<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  import data from './residual-depth.json';
  // A deep network at random init, untrained: what is left of two orthogonal inputs A and B after passing through L layers (illustrative, scripts/residual/depth_toy.py).
  // Plain stack: h ← RMSNorm(W·ReLU(h)), each layer replaces the whole vector; every layer normalizes, so the RMS stays at 1 and values neither vanish nor explode.
  // Residual: h ← h + 0.15·W2·ReLU(W1·RMSNorm(h)), each layer only adds an update onto the trunk.
  // The figure shows the result for the first set of random weights; the small readout text is the median over 32 sets. Dragging the layer count deepens the same network and the bars slide to new values; switching the stacking scheme is a different network, cross-faded as a whole.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { residualDepthText } from '../../i18n/widgets/ResidualDepth';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/ResidualDepth.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = residualDepthText(locale);
  type Row = { L: number; self: number; pair: number; rms: number; ex_self: number; ex_pair: number; outA: number[]; outB: number[] };
  const modes = data.modes as unknown as Record<'plain' | 'res', Row[]>;
  const stops: number[] = data.stops;
  let mode: 'plain' | 'res' = $state('plain');
  let step = $state(3);
  let dragging = $state(false);
  let row = $derived(modes[mode][step]);
  const D = data.d;
  const CLIP = 2.9;
  // Two drawings of the same bars. Wide: input and output panels side by side (740 units, shown at 0.8–1×).
  // Narrow, for phones: the output panel goes under the input panel, so the drawing is 300 units wide and its text
  // stays at about 10–11 px; the side-by-side drawing shrank to a third there and its labels to about 4 px.
  type Geo = {
    cls: string; VW: number; VH: number; K: number; PW: number;
    inX: number; outX: number; inY: number[]; outY: number[];
    names: { x: number; y: number; r: number }[];
    headIn: [number, number]; headOut: [number, number];
    arrow: string; mid: [number, number]; midCls: string;
  };
  const WIDE: Geo = {
    cls: 'wide', VW: 740, VH: 232, K: 13, PW: 300,
    inX: 92, outX: 420, inY: [62, 170], outY: [62, 170],
    names: [{ x: 40, y: 62, r: 0 }, { x: 40, y: 170, r: 1 }],
    headIn: [242, 16], headOut: [570, 16],
    // The gap between the panels only fits the arrowhead (the path has zero length, as before).
    arrow: 'M 406 116 H 406', mid: [406, 106], midCls: 'mid',
  };
  const NARROW: Geo = {
    cls: 'narrow', VW: 300, VH: 300, K: 8.5, PW: 264,
    inX: 30, outX: 30, inY: [52, 112], outY: [224, 284],
    names: [{ x: 12, y: 52, r: 0 }, { x: 12, y: 112, r: 1 }, { x: 12, y: 224, r: 0 }, { x: 12, y: 284, r: 1 }],
    headIn: [162, 14], headOut: [162, 186],
    arrow: 'M 162 140 V 166', mid: [172, 157], midCls: 'mid start',
  };
  const h = (g: Geo, v: number) => Math.max(-CLIP, Math.min(CLIP, v)) * g.K;
  const f2 = (x: number) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2);
  let lost = $derived(row.ex_pair > 0.9);
</script>

{#snippet strips(g: Geo)}
  {@const BW = g.PW / D}
  <svg viewBox="0 0 {g.VW} {g.VH}" class="strips {g.cls}" role="img" aria-label={s.stripsLabel(stops[step], f2(row.ex_self), f2(row.ex_pair))}>
    <text x={g.headIn[0]} y={g.headIn[1]} class="head">{s.headIn}</text>
    <text x={g.headOut[0]} y={g.headOut[1]} class="head">{s.headOut(stops[step])}</text>
    {#each g.names as n}<text x={n.x} y={n.y + 5} class="name">{n.r === 0 ? 'A' : 'B'}</text>{/each}
    {#each [0, 1] as r}
      {@const yi = g.inY[r]}
      {@const yo = g.outY[r]}
      {@const inp = r === 0 ? data.A : data.B}
      <line x1={g.inX - 4} x2={g.inX + g.PW + 4} y1={yi} y2={yi} class="base" />
      <line x1={g.outX - 4} x2={g.outX + g.PW + 4} y1={yo} y2={yo} class="base" />
      {#each inp as v, i}
        <rect x={g.inX + i * BW + 0.8} y={v >= 0 ? yi - h(g, v) : yi} width={BW - 1.6} height={Math.abs(h(g, v))} rx="1" class="bar in" />
      {/each}
      {#key mode}
        <g in:fade={t(2)}>
          {#each (r === 0 ? row.outA : row.outB) as v, i}
            <rect x={g.outX + i * BW + 0.8} y={yo - g.K} width={BW - 1.6} height={g.K} rx="1" class="bar out" class:bad={lost}
              style="transform-origin: 0 {yo}px; transform: scaleY({h(g, v) / g.K})" />
          {/each}
        </g>
      {/key}
    {/each}
    <path d={g.arrow} class="arrow" marker-end="url(#rd-arrow-{g.cls})" />
    <text x={g.mid[0]} y={g.mid[1]} class={g.midCls}>{s.layers(stops[step])}</text>
    <defs><marker id="rd-arrow-{g.cls}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M 0 0.5 L 7.5 4 L 0 7.5 Z" class="arrow-head" /></marker></defs>
  </svg>
{/snippet}

<figure class="figure rd" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="modes" role="radiogroup" aria-label={s.modesLabel}>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'plain'} onclick={() => (mode = 'plain')}>{s.modes.plain}</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'res'} onclick={() => (mode = 'res')}>{s.modes.res}</button>
      </div>
      <div class="slider">
        <label class="lab" for="rd-l">{s.depth}</label>
        <div class="track-wrap">
          <input id="rd-l" type="range" min="0" max={stops.length - 1} step="1" bind:value={step} aria-valuetext={s.layers(stops[step])}
            onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
          <div class="ticks" aria-hidden="true">
            {#each stops as v, i}<span class:on={i === step} style="left: {(i / (stops.length - 1)) * 100}%">{v}</span>{/each}
          </div>
        </div>
        <output class="num" for="rd-l">{stops[step]}</output>
      </div>
    </div>

    {@render strips(WIDE)}
    {@render strips(NARROW)}

    <div class="readout">
      <div class="stat">
        <span class="v num">{f2(row.ex_self)}</span>
        <span class="k">{s.stats.self.k}</span>
        <span class="k2">{s.stats.self.k2(f2(row.self))}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={lost}>{f2(row.ex_pair)}</span>
        <span class="k">{s.stats.pair.k}</span>
        <span class="k2">{s.stats.pair.k2(f2(row.pair))}</span>
      </div>
      <div class="stat">
        <span class="v num">{row.rms.toFixed(2)}</span>
        <span class="k">{s.stats.rms.k}</span>
        <span class="k2">{s.stats.rms.k2}</span>
      </div>
      {#key mode + step}
        <p class="state" class:bad={lost} in:fade={t(2)}>
          {#if mode === 'plain' && stops[step] === 1}
            {s.states.plainOne}
          {:else if mode === 'plain' && !lost}
            {s.states.plainMid(stops[step], f2(row.ex_pair))}
          {:else if mode === 'plain'}
            {s.states.plainDeep(stops[step])}
          {:else if stops[step] <= 16}
            {s.states.resShallow(stops[step])}
          {:else}
            {s.states.resDeep(stops[step], f2(row.ex_self))}
          {/if}
        </p>
      {/key}
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 0.9rem; }
  .modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 3.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); font-weight: 650; }

  .strips { display: block; width: 100%; max-width: 46rem; margin: 0.6rem auto 0; overflow: visible; }
  .strips.narrow { display: none; }
  @container (max-width: 40rem) {
    .strips.wide { display: none; }
    .strips.narrow { display: block; max-width: 19rem; }
  }
  .head { font-size: 12.5px; fill: var(--soft); text-anchor: middle; }
  .name { font-size: 15px; fill: var(--ink); text-anchor: middle; font-family: var(--font-serif); }
  .mid { font-size: 12px; fill: var(--soft); text-anchor: middle; }
  .mid.start { text-anchor: start; }
  .base { stroke: var(--fig-line); stroke-width: 1; }
  .arrow { stroke: var(--fig-soft); stroke-width: 1.3; fill: none; }
  .arrow-head { fill: var(--fig-soft); }
  .bar.in { fill: color-mix(in srgb, var(--fig-ink) 40%, var(--surface)); }
  .bar.out { fill: var(--fig-ink); transition: transform var(--dur-3) var(--ease-move), fill var(--dur-2) var(--ease-out); }
  .bar.out.bad { fill: color-mix(in srgb, var(--c-bad) 55%, var(--surface)); }
  :global([data-theme='dark']) .bar.out { fill: color-mix(in srgb, var(--fig-ink) 80%, var(--surface)); }
  :global([data-theme='dark']) .bar.out.bad { fill: color-mix(in srgb, var(--c-bad) 60%, var(--surface)); }
  .rd.dragging .bar.out { transition-duration: 0ms; }

  .readout { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); line-height: 1.5; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
</style>
