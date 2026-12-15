<script lang="ts">
  // A 224×224 image is cut into P×P patches, each becoming one token. Drag the slider to change the patch side P and see how the token count and the number of attention scores change.
  // All numbers come from formulas: token count N = (224 / P)²; ViT attention is bidirectional, so one head in one layer computes N² scores;
  // each flattened patch has P × P × 3 numbers (RGB), linearly projected to one D-dim vector (Dosovitskiy et al., 2020, arXiv:2010.11929, §3.1, Eq. 1).
  // The third readout is Qwen2-VL's approach: after the ViT, an MLP merges each adjacent 2×2 group of tokens into one before feeding the language model (arXiv:2409.12191, §2.1).
  // The image content is illustrative.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { vitPatchText } from '../../i18n/widgets/VitPatch';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/VitPatch.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = vitPatchText(locale);
  const IMG = 224;
  const stops = [1, 2, 4, 8, 14, 16, 28];
  let si = $state(5);
  let P = $derived(stops[si]);
  let dragging = $state(false);
  let g = $derived(IMG / P);
  let N = $derived(g * g);
  let pairs = $derived(N * N);
  let raw = $derived(P * P * 3);
  let toLm = $derived(N / 4);
  const big = s.count;
  const fmt = (n: number) => n.toLocaleString('en-US');
  // Draw at most this many tokens in the token strip on the right; the rest become “…”
  const SHOW = 56;
  let shown = $derived(Math.min(N, SHOW));
  // each token's gray level: the brightness of the illustrative image at the patch's center point
  function lum(x: number, y: number) {
    const sun = Math.hypot(x - 168, y - 54) < 26 ? 0.15 : 0;
    const hill1 = y > 150 - 40 * Math.sin((x / 224) * Math.PI) ? 0.55 : 0;
    const hill2 = y > 180 - 24 * Math.cos((x / 224) * Math.PI * 1.4) ? 0.75 : 0;
    const trunk = x > 56 && x < 66 && y > 120 && y < 160 ? 0.85 : 0;
    const crown = Math.hypot(x - 61, y - 108) < 22 ? 0.62 : 0;
    return Math.max(0.08 + sun, hill1, hill2, trunk, crown);
  }
  let tok = $derived(Array.from({ length: shown }, (_, k) => { const r = Math.floor(k / g), c = k % g; return lum((c + 0.5) * P, (r + 0.5) * P); }));
  let lines = $derived(Array.from({ length: g - 1 }, (_, i) => (i + 1) * P));
</script>

<figure class="figure vitp" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="vp-p">{s.patch} <i>P</i></label>
      <div class="track-wrap">
        <input id="vp-p" type="range" min="0" max={stops.length - 1} step="1" bind:value={si} aria-valuetext={s.patchValue(P, fmt(N))}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">{#each stops as v, i}<span class:on={i === si} style="left: {(i / (stops.length - 1)) * 100}%">{v === 1 ? s.onePixel : v}</span>{/each}</div>
      </div>
      <output class="num">{P} × {P}</output>
    </div>

    <div class="body">
      <svg viewBox="-2 -2 {IMG + 4} {IMG + 22}" class="pic" role="img" aria-label={s.picLabel(g)}>
        <rect x="0" y="0" width={IMG} height={IMG} class="sky" />
        <circle cx="168" cy="54" r="26" class="sun" />
        <path d={`M 0 ${IMG} L 0 150 ${Array.from({ length: 33 }, (_, i) => { const x = (i / 32) * IMG; return `L ${x} ${150 - 40 * Math.sin((x / IMG) * Math.PI)}`; }).join(' ')} L ${IMG} ${IMG} Z`} class="h1" />
        <path d={`M 0 ${IMG} ${Array.from({ length: 33 }, (_, i) => { const x = (i / 32) * IMG; return `L ${x} ${180 - 24 * Math.cos((x / IMG) * Math.PI * 1.4)}`; }).join(' ')} L ${IMG} ${IMG} Z`} class="h2" />
        <rect x="56" y="120" width="10" height="40" class="trunk" />
        <circle cx="61" cy="108" r="22" class="crown" />
        {#each lines as v}
          <line x1={v} x2={v} y1="0" y2={IMG} class="gl" style="stroke-width: {P < 4 ? 0.2 : 0.8}" />
          <line y1={v} y2={v} x1="0" x2={IMG} class="gl" style="stroke-width: {P < 4 ? 0.2 : 0.8}" />
        {/each}
        <rect x="0" y="0" width={P} height={P} class="first" />
        <rect x="0" y="0" width={IMG} height={IMG} class="frame" />
        <text x={IMG / 2} y={IMG + 16} class="cap">{s.picCap(g)}</text>
      </svg>

      <div class="side">
        <p class="sh">{s.seq}</p>
        <div class="toks" aria-hidden="true">
          {#each tok as l, k}<span class="tk" class:first={k === 0} style="--l: {l * 100}%"></span>{/each}
          <span class="more" style="opacity: {N > SHOW ? 1 : 0}">{s.more(fmt(N))}</span>
        </div>
        <p class="sh">{s.flatten(P, fmt(raw))}</p>
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={N > 4096}>{fmt(N)}</span>
        <span class="k">{s.stats.tokens.k}</span>
        <span class="k2">{s.stats.tokens.k2(P)}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={N > 4096}>{big(pairs)}</span>
        <span class="k">{s.stats.scores.k}</span>
        <span class="k2">{s.stats.scores.k2(fmt(N))}</span>
      </div>
      <div class="stat">
        <span class="v num">{fmt(toLm)}</span>
        <span class="k">{s.stats.merged.k}</span>
        <span class="k2">{s.stats.merged.k2}</span>
      </div>
      <p class="state" class:bad={N > 4096}>
        {#if P === 1}
          {s.states.pixel}
        {:else if P < 8}
          {s.states.small(fmt(N), big(pairs), fmt(Math.round(pairs / 38416)))}
        {:else if P === 8}
          {s.states.p8}
        {:else if P === 16}
          {s.states.p16}
        {:else if P === 14}
          {s.states.p14}
        {:else}
          {s.states.large(P, fmt(N))}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .slider { max-width: 38rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 4.4rem; gap: 1rem; align-items: start; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  i { font-family: 'KaTeX_Math', serif; }
  .slider output { font-size: 1.1rem; font-weight: 650; color: var(--ink); text-align: right; white-space: nowrap; }
  .track-wrap { position: relative; padding-bottom: 1.5rem; }
  .track-wrap input { width: 100%; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .body { display: grid; grid-template-columns: 15rem minmax(0, 1fr); gap: 1.8rem; align-items: start; max-width: 46rem; margin: 0.6rem auto 0; }
  .pic { display: block; width: 100%; height: auto; }
  .sky { fill: var(--fig-fill); }
  .sun { fill: color-mix(in srgb, var(--fig-ink) 22%, var(--surface)); }
  .h1 { fill: color-mix(in srgb, var(--fig-ink) 45%, var(--surface)); }
  .h2 { fill: color-mix(in srgb, var(--fig-ink) 68%, var(--surface)); }
  .trunk { fill: color-mix(in srgb, var(--fig-ink) 80%, var(--surface)); }
  .crown { fill: color-mix(in srgb, var(--fig-ink) 58%, var(--surface)); }
  .gl { stroke: var(--surface); }
  .first { fill: none; stroke: var(--fig-ink); stroke-width: 2; }
  .frame { fill: none; stroke: var(--fig-line); }
  .cap { font-size: 10.5px; fill: var(--fig-text); text-anchor: middle; }

  .side { display: flex; flex-direction: column; gap: 0.7rem; }
  .sh { margin: 0; font-size: 0.8rem; line-height: 1.6; color: var(--soft); min-height: 1.6em; }
  .toks { display: flex; flex-wrap: wrap; gap: 3px; align-content: flex-start; min-height: calc(4 * 20px + 3 * 3px); }
  .tk { width: 17px; height: 20px; border-radius: 2px; background: color-mix(in srgb, var(--fig-ink) var(--l), var(--surface)); box-shadow: inset 0 0 0 1px var(--fig-line); }
  .vitp:not(.dragging) .tk { transition: background-color var(--dur-2) var(--ease-out); }
  .tk.first { box-shadow: inset 0 0 0 2px var(--fig-ink); }
  .more { font-size: 0.78rem; color: var(--soft); align-self: center; margin-left: 0.3rem; white-space: nowrap; transition: opacity var(--dur-2) var(--ease-out); }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.8rem; row-gap: 0.5rem; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; white-space: nowrap; transition: color var(--dur-2) var(--ease-out); }
  .vitp.dragging .v { transition: none; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: 2.6em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
  @container (max-width: 26rem) {
    .body { grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    .pic { max-width: 15rem; margin-inline: auto; }
    .slider { grid-template-columns: minmax(0, 1fr) auto; gap: 0 0.75rem; }
    .track-wrap { grid-column: 1 / -1; grid-row: 2; }
    .slider output { grid-column: 2; grid-row: 1; }
    .ticks span:nth-child(even):not(:last-child) { display: none; }
  }
</style>
