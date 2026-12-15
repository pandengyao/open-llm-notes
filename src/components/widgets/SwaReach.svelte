<script lang="ts">
  // SWA: each layer sees only the last W tokens (itself included); relayed through L layers, how far back can the last token of the top layer reach among the input tokens?
  // Only one variable changes: the layer count L (slider). The window W is switched with the small buttons above, each giving a different illustrative setup.
  // Drawing: the x-axis is input position (N in total), the y-axis is layer (input at the bottom, layer L at the top).
  // From the current token at the top, draw its "visibility cone" downward: in the output of layer L−k, the positions it can indirectly depend on are i − k(W−1) … i.
  // A "keyword" is placed far away, and the status sentence says whether it is within the visible range. Illustrative data; positions and words are made up.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { swaReachText } from '../../i18n/widgets/SwaReach';
  import Rich from '../common/Rich.svelte';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/SwaReach.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = swaReachText(locale);
  const N = 40, MAXL = 14;           // 14 layers: with any of the three windows (3, 4, 6) the slider can reach the keyword; W = 3 needs 14 layers
  const Ws = [3, 4, 6];
  let wi = $state(1);
  let W = $derived(Ws[wi]);
  let Lc = $state(1);
  let dragging = $state(false);
  const target = 12;                 // keyword position (0-indexed), N−1−12 = 27 tokens before the current token
  const last = N - 1;
  const dist = last - target;        // 27
  // leftmost position inside the cone for row r (0 = output of the top layer L, L = the input)
  const left = (depth: number) => Math.max(0, last - depth * (W - 1));
  // The theoretical reach L(W−1)+1 ignores where the sequence starts; this figure has only N inputs, so the actual coverage can't exceed N
  let reach = $derived(Lc * (W - 1) + 1);
  let cover = $derived(Math.min(N, reach));
  let atStart = $derived(reach > N);
  let ok = $derived(reach > dist);
  let need = $derived(Math.ceil(dist / (W - 1)));

  // Two drawings. Wide: 610 units, shown at about 1×. Narrow, for phones: 300 units (shown at about 0.88×), narrower
  // cells and rows labeled with the layer number only; in the wide drawing the labels shrank to about 5 px there.
  type Geo = { cls: string; narrow: boolean; CX: number; CY: number; X0: number; Y0: number; VW: number; H: number };
  const geo = (cls: string, narrow: boolean, CX: number, CY: number, X0: number, Y0: number, padR: number): Geo =>
    ({ cls, narrow, CX, CY, X0, Y0, VW: X0 + N * CX + padR, H: Y0 + (MAXL + 1) * CY + 30 });
  const WIDE = geo('wide', false, 13, 17, 70, 18, 20);
  const NARROW = geo('narrow', true, 6.5, 14, 30, 22, 10);
  const px = (g: Geo, i: number) => g.X0 + i * g.CX;
  // rows: layer = 0 is the input, layer = Lc is the top layer
  const rowY = (g: Geo, layer: number) => g.Y0 + (MAXL - layer) * g.CY;
  const bd = (g: Geo) => `M ${px(g, last - W + 1) + 1} ${rowY(g, Lc) - 3} v -4 H ${px(g, last) + g.CX - 1} v 4`;
</script>

{#snippet grid(g: Geo)}
  {@const CX = g.CX}
  {@const CY = g.CY}
  {@const d = bd(g)}
  <svg viewBox="0 0 {g.VW} {g.H}" class="grid {g.cls}" role="img" aria-label={s.aria(W, Lc, cover)}>
    {#if g.narrow}<text x={g.X0 - 4} y={g.Y0 - 8} class="rl">{s.layerHead}</text>{/if}
    {#each Array(MAXL + 1) as _, layer}
      {@const y = rowY(g, layer)}
      {@const active = layer <= Lc}
      {@const depth = Lc - layer}
      <text x={g.X0 - (g.narrow ? 4 : 10)} y={y + CY / 2 + (g.narrow ? 3.5 : 5)} class="rl" class:off={!active}>{layer === 0 ? s.input : g.narrow ? layer : s.layer(layer)}</text>
      {#each Array(N) as _, i}
        {@const inCone = active && i >= left(depth)}
        <rect x={px(g, i) + (g.narrow ? 0.6 : 1)} y={y + 2} width={CX - (g.narrow ? 1.2 : 2)} height={CY - (g.narrow ? 4 : 5)} rx={g.narrow ? 1.2 : 2}
          class="c" class:on={inCone} class:top={active && layer === Lc && i === last} class:off={!active}
          class:tgt={i === target && layer === 0} class:miss={i === target && layer === 0 && !ok} />
      {/each}
    {/each}
    <!-- Window-width ruler: drawn on the top layer, spanning W tokens back from the current token -->
    <path {d} style="d: path('{d}')" class="brace" />
    <text x={px(g, last - W / 2 + 1)} y={rowY(g, Lc) - 10} class="bl">W = {W}</text>
    <text x={px(g, target) + CX / 2} y={rowY(g, 0) + CY + 12} class="tl" class:miss-t={!ok}>{s.key}</text>
    <text x={g.narrow ? px(g, last) + CX : px(g, last) + CX / 2} y={rowY(g, 0) + CY + 12} class="tl" class:end={g.narrow}>{s.current}</text>
    <text x={px(g, target) + CX / 2} y={rowY(g, 0) + CY + 24} class="tl soft">{s.distance(dist)}</text>
  </svg>
{/snippet}

<figure class="figure swa" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab" for="swa-l">{s.layers} <i>L</i></label>
        <input id="swa-l" type="range" min="1" max={MAXL} step="1" bind:value={Lc} aria-valuetext={s.layersValue(Lc)}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <output class="num" for="swa-l">{Lc}</output>
      </div>
      <span class="ws" role="radiogroup" aria-label={s.windowLabel}>
        <span class="wl">{s.window} <i>W</i></span>
        {#each Ws as w, i}<button type="button" class="w-btn" role="radio" aria-checked={wi === i} onclick={() => (wi = i)}>{w}</button>{/each}
      </span>
    </div>

    {@render grid(WIDE)}
    {@render grid(NARROW)}

    <div class="readout">
      <div class="stat">
        <span class="v num">{cover}</span>
        <span class="k">{s.stats.cover.k}</span>
        <span class="k2">{#if atStart}<Rich parts={s.stats.cover.atStart(reach, N)} />{:else}<i>L</i>(<i>W</i> − 1) + 1 = {Lc} × {W - 1} + 1{/if}</span>
      </div>
      <div class="stat">
        <span class="v num">{need}<small>{s.layersUnit}</small></span>
        <span class="k">{s.stats.need.k(W)}</span>
        <span class="k2">{s.stats.need.k2(dist, W - 1)}</span>
      </div>
      <div class="stat">
        <span class="v num">{W}</span>
        <span class="k">{s.stats.cache.k}</span>
        <span class="k2">{s.stats.cache.k2}</span>
      </div>
      <p class="state" class:bad={!ok}>
        {#if Lc === 1}
          <Rich parts={s.states.one(W)} />
        {:else if !ok}
          {s.states.short(Lc, reach - 1, dist - reach + 1, W - 1)}
        {:else}
          {s.states.reached(Lc, W)}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.8rem 2rem; }
  .slider { display: grid; grid-template-columns: auto 16rem 2rem; align-items: center; gap: 0.9rem; }
  .lab, .wl { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  figure :global(i) { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .ws { display: inline-flex; align-items: center; gap: 0.3rem; padding-left: 1.2rem; border-left: 1px solid var(--line); }
  .wl { margin-right: 0.3rem; }
  .w-btn { font: inherit; font-size: 0.82rem; min-height: 32px; min-width: 2.4rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .w-btn:hover { color: var(--ink); background: var(--wash); }
  .w-btn[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }

  .grid { display: block; width: 100%; max-width: 44rem; margin: 1.2rem auto 0; height: auto; }
  .grid.narrow { display: none; }
  @container (max-width: 40rem) {
    .grid.wide { display: none; }
    .grid.narrow { display: block; max-width: 19rem; }
    .narrow .rl, .narrow .bl, .narrow .tl { font-size: 12px; }
  }
  .rl { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); text-anchor: end; transition: opacity var(--dur-2) var(--ease-out); }
  .rl.off { opacity: 0.35; }
  .c { fill: var(--fig-fill); transition: fill var(--dur-2) var(--ease-out), opacity var(--dur-2) var(--ease-out); }
  .c.off { opacity: 0.35; }
  .c.on { fill: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); }
  .c.top { fill: var(--fig-ink); }
  .swa.dragging .c, .swa.dragging .rl { transition-duration: 0ms; }
  .c.tgt { stroke: var(--fig-ink); stroke-width: 1.5; }
  .c.miss { fill: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); stroke: var(--c-bad); }
  .brace { fill: none; stroke: var(--fig-ink); stroke-width: 1.1; transition: d var(--dur-2) var(--ease-move); }
  .bl { font-family: var(--font-ui); font-size: 11.5px; fill: var(--ink); text-anchor: middle; }
  .tl { font-family: var(--font-ui); font-size: 11.5px; fill: var(--ink); text-anchor: middle; }
  .tl.soft { fill: var(--fig-text); }
  .tl.end { text-anchor: end; }
  .tl.miss-t { fill: var(--c-bad-ink); }

  .readout { max-width: 44rem; margin: 1.1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  figure :global(.bad-t) { color: var(--c-bad-ink); }
  @container (max-width: 26rem) {
    .slider { width: 100%; grid-template-columns: auto minmax(0, 1fr) auto; gap: 0.5rem; }
    .slider input { min-width: 0; }
  }
</style>
