<script lang="ts">
  // What do more heads cost? It depends on "what is held fixed". Based on the base model of Vaswani et al. 2017 (arXiv 1706.03762): d_model = 512, baseline 8 heads of 64 dims each (§3.2.2).
  // The reader changes one variable: the head count h. The toggle on top only decides "which quantity is held fixed":
  //   - total width h·d_h fixed at 512: the larger h, the narrower each head;
  //   - per-head width d_h fixed at 64: the larger h, the wider the total.
  // All formulas are counted directly from tensor shapes (nothing measured):
  //   the KV cache stores 2·h·d_h numbers per token per layer (h·d_h each for K and V);
  //   projection parameters: four matrices W^Q, W^K, W^V, W^O, each d_model × (h·d_h), 4·d_model·h·d_h in total;
  //   multiply-adds per (query, key) pair: h·d_h for QKᵀ plus h·d_h for the weighted sum AV, 2·h·d_h in total;
  //   score matrices: one n×n matrix per head, h in total.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { mhaCostText } from '../../i18n/widgets/MhaCost';
  import Rich from '../common/Rich.svelte';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/MhaCost.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = mhaCostText(locale);
  const DM = 512, BASE_H = 8, BASE_D = 64;
  const hs = [1, 2, 4, 8, 16, 32];
  let fix: 'total' | 'width' = $state('total');
  let hi = $state(3);
  let dragging = $state(false);
  let h = $derived(hs[hi]);
  let dh = $derived(fix === 'total' ? DM / h : BASE_D);
  let tot = $derived(h * dh);
  let kv = $derived(2 * tot);
  let params = $derived(4 * DM * tot);
  let macs = $derived(2 * tot);
  const base = { kv: 2 * BASE_H * BASE_D, params: 4 * DM * BASE_H * BASE_D, macs: 2 * BASE_H * BASE_D, mats: BASE_H };
  const fmt = (x: number) => x.toLocaleString('en-US');
  const mil = (x: number) => (x / 1e6).toFixed(2);
  const ratio = s.ratio;
  let note = $state<'' | 'fix' | 'h'>('');
  function setFix(f: 'total' | 'width') { if (f !== fix) note = 'fix'; fix = f; }

  // Bar chart: the x-axis is the total width of q (also of K, V, and the output before concatenation), scaled to 2048 dims; the dashed box is the 512-dim baseline
  const SW = 640, UNIT = SW / 2048;
</script>

<figure class="figure mc" class:dragging>
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label={s.fixLabel}>
      <button type="button" class="chip-btn" role="radio" aria-checked={fix === 'total'} onclick={() => setFix('total')}>{s.fixTotal} <i>h·d<sub>h</sub></i> = 512</button>
      <button type="button" class="chip-btn" role="radio" aria-checked={fix === 'width'} onclick={() => setFix('width')}>{s.fixWidth} <i>d<sub>h</sub></i> = 64</button>
    </div>

    <div class="slider">
      <label class="lab" for="mc-h">{s.heads} <i>h</i></label>
      <div class="track-wrap">
        <input id="mc-h" type="range" min="0" max={hs.length - 1} step="1" bind:value={hi} aria-valuetext={s.headsValue(h)}
          oninput={() => (note = 'h')}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each hs as v, i}<span class:on={i === hi} style="left: {(i / (hs.length - 1)) * 100}%">{v}</span>{/each}
        </div>
      </div>
      <output class="num" for="mc-h">{h}</output>
    </div>

    <!-- The captions are HTML so they keep their size when the strip shrinks to a phone's width (in the drawing they were about 4 px there) -->
    <svg viewBox="0 0 {SW} 35" preserveAspectRatio="none" class="strip" role="img" aria-label={s.aria(h, dh, tot)}>
      <rect x="0.5" y="4.5" width={512 * UNIT} height="26" rx="3" class="basebox" />
      {#each Array(h) as _, i}
        <rect x={i * dh * UNIT + 1} y="6" width={Math.max(dh * UNIT - 2, 1)} height="23" rx="2.5" class="seg" />
      {/each}
    </svg>
    <p class="caps"><span>{s.baseline}</span><span>{s.current(h, dh, tot)}</span></p>

    <div class="readout">
      <div class="stat">
        <span class="v num">{fmt(kv)}</span>
        <span class="k">{s.stats.kv}</span>
        <span class="k2">2 × <i>h</i> × <i>d<sub>h</sub></i>{ratio(kv, base.kv)}</span>
      </div>
      <div class="stat">
        <span class="v num">{mil(params)}<small>M</small></span>
        <span class="k">{s.stats.params}</span>
        <span class="k2">4 × 512 × <i>h</i> × <i>d<sub>h</sub></i>{ratio(params, base.params)}</span>
      </div>
      <div class="stat">
        <span class="v num">{fmt(macs)}</span>
        <span class="k">{s.stats.macs}</span>
        <span class="k2">2 × <i>h</i> × <i>d<sub>h</sub></i>{ratio(macs, base.macs)}</span>
      </div>
      <div class="stat">
        <span class="v num">{h}<small>{s.matsUnit}</small></span>
        <span class="k">{s.stats.mats}</span>
        <span class="k2"><Rich parts={s.matsFormula} />{ratio(h, base.mats)}</span>
      </div>
      <p class="state">
        {#if fix === 'total'}
          {s.states.total(note === 'h' ? s.headsChanged(h) : '', dh, h)}
        {:else}
          {s.states.width(note === 'h' ? s.headsChanged(h) : '', h, tot)}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    <Rich parts={s.caption} />
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  figure :global(i) { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }
  .slider { max-width: 36rem; margin: 0.8rem auto 0; display: grid; grid-template-columns: auto 1fr 3rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .strip { display: block; width: 100%; max-width: 40rem; margin: 0.6rem auto 0; height: auto; aspect-ratio: 640 / 35; overflow: visible; }
  .strip rect { vector-effect: non-scaling-stroke; }
  /* Phones: at 1:1 the strip would be about 14 px tall; it only carries widths, so it is stretched to a readable height */
  @container (max-width: 34rem) {
    .strip { aspect-ratio: auto; height: 1.6rem; }
  }
  .basebox { fill: none; stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 3 3; }
  .seg { fill: color-mix(in srgb, var(--fig-ink) 22%, var(--surface)); stroke: var(--fig-ink); stroke-width: 0.8; }
  .caps { max-width: 40rem; margin: 0.1rem auto 0; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.1rem 1rem; font-family: var(--font-ui); font-size: 0.72rem; color: var(--fig-text, var(--fig-soft)); font-variant-numeric: tabular-nums; }

  .readout { max-width: 46rem; margin: 1.1rem auto 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; line-height: 1.4; min-height: calc(1.4em * 2); }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
