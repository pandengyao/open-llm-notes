<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  // MoE routing collapse and bias-based balancing (illustrative simulation). Uses the same random numbers and parameters as scripts/moe-routing/collapse_sim.py, so the numbers should match.
  // Only one mechanism is kept: the more tokens an expert receives, the "better it learns" and the higher it scores at the next step (rich get richer).
  // - 8 experts, 2 chosen per token; 256 tokens per step, 300 training steps.
  // - Score s = x·e_i + q_i: x is 8-dim standard normal, e_i is the expert centroid (×0.3), and q_i tracks 1.0 × (load / mean − 1) at rate 0.1.
  // - The bias b_i is added only for selection (pick the two with the highest s + b), never to the output weights; after each step, b is decreased by γ for experts loaded above the mean and increased by γ for those below
  //   (DeepSeek-V3, arXiv 2412.19437 §2.1.2). The slider changes only γ.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { moeRoutingBiasText } from '../../i18n/widgets/MoeRoutingBias';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/MoeRoutingBias.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = moeRoutingBiasText(locale);
  const E = 8, K = 2, D = 8, T = 256, STEPS = 300, ETA = 0.1, A = 1.0;
  const stops = [0, 0.005, 0.01, 0.02, 0.05, 0.1];
  let gi = $state(0);
  let gamma = $derived(stops[gi]);
  let dragging = $state(false);

  function rng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  function gauss(r: () => number) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  type Run = { load: number[]; b: number[]; hist: number[] };
  function run(g: number, seed = 2024): Run {
    const r = rng(seed);
    const e = Array.from({ length: E }, () => Array.from({ length: D }, () => gauss(r) * 0.3));
    let q = new Array(E).fill(0), b = new Array(E).fill(0), last: number[] = [];
    const hist: number[] = [];
    const avg = (T * K) / E;
    const idx = Array.from({ length: E }, (_, i) => i);
    for (let step = 0; step < STEPS; step++) {
      const load = new Array(E).fill(0);
      for (let t = 0; t < T; t++) {
        const x = Array.from({ length: D }, () => gauss(r));
        const s = e.map((ei, i) => { let a = 0; for (let j = 0; j < D; j++) a += x[j] * ei[j]; return a + q[i]; });
        const sel = [...idx].sort((i, j) => -(s[i] + b[i]) + (s[j] + b[j])).slice(0, K);
        for (const i of sel) load[i]++;
      }
      q = q.map((v, i) => (1 - ETA) * v + ETA * A * ((load[i] / (T * K)) * E - 1));
      b = b.map((v, i) => (load[i] > avg ? v - g : load[i] < avg ? v + g : v));
      hist.push(Math.max(...load) / avg);
      last = load;
    }
    return { load: last, b, hist };
  }
  // compute each γ setting only once
  const cache = new Map<number, Run>();
  let res = $derived.by(() => { if (!cache.has(gamma)) cache.set(gamma, run(gamma)); return cache.get(gamma)!; });
  // Precompute the other settings when idle (about 0.15 s each), so dragging the slider doesn't stutter
  $effect(() => {
    let i = 0;
    const next = () => { while (i < stops.length && cache.has(stops[i])) i++; if (i >= stops.length) return; cache.set(stops[i], run(stops[i])); setTimeout(next, 30); };
    const id = setTimeout(next, 300);
    return () => clearTimeout(id);
  });
  // Bar length: the share of tokens this expert received (2 chosen per token, so the mean is 2/8 = 25%, the max 100%)
  let share = $derived(res.load.map((l) => l / T));
  let peak = $derived(Math.max(...res.load) / ((T * K) / E));
  let idle = $derived(res.load.filter((l) => l / (T * K) < 0.02).length);
  let prevG = $state(0);
  function pick(i: number) { prevG = gamma; gi = i; }

  // Line of "busiest / mean" over training: 300 steps
  const W = 260, H = 56, MAXR = 4;
  let line = $derived(res.hist.map((v, s) => `${s === 0 ? 'M' : 'L'} ${((s / (STEPS - 1)) * W).toFixed(1)} ${(H - (Math.min(v, MAXR) / MAXR) * H).toFixed(1)}`).join(' '));
  const fmtG = (g: number) => (g === 0 ? s.gNone : String(g));

  function restoreDefaults() {
    gi = 0;
    prevG = 0;
    dragging = false;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure mrb" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab" for="mrb-g">{s.gamma}</label>
        <div class="track-wrap">
          <input id="mrb-g" type="range" min="0" max={stops.length - 1} step="1" value={gi} oninput={(e) => pick(+(e.currentTarget as HTMLInputElement).value)} aria-valuetext="γ = {gamma}"
            onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
          <div class="ticks" aria-hidden="true">
            {#each stops as v, i}<span class:on={i === gi} style="left: {(i / (stops.length - 1)) * 100}%">{v}</span>{/each}
          </div>
        </div>
        <output class="num" for="mrb-g">{gamma}</output>
      </div>
    </div>

    <div class="chart" role="img" aria-label={s.chartLabel(peak.toFixed(2))}>
      <div class="mean-key">{s.mean}</div>
      <div class="plot">
        {#each share as p, i}
          <div class="col" style:--share={`${p * 100}%`}>
            <span class="expert">{s.expert(i + 1)}</span>
            <div class="meter">
              <div class="bar" class:bad={p > 0.5} class:idle={res.load[i] / (T * K) < 0.02}></div>
            </div>
            <span class="pct num">{Math.round(p * 100)}%</span>
            <small class="bias num">b = {res.b[i] >= 0 ? '+' : '−'}{Math.abs(res.b[i]).toFixed(2)}</small>
          </div>
        {/each}
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={peak > 2}>{peak.toFixed(2)}<small>{s.stats.peak.unit}</small></span>
        <span class="k">{s.stats.peak.k}</span>
        <span class="k2">{s.stats.peak.k2}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={idle > 0}>{idle}<small>{s.stats.idle.unit}</small></span>
        <span class="k">{s.stats.idle.k}</span>
        <span class="k2">{s.stats.idle.k2}</span>
      </div>
      <div class="stat trend">
        <svg viewBox="-2 -4 {W + 4} {H + 25}" class="spark" aria-hidden="true">
          <line x1="0" x2={W} y1={H - H / MAXR} y2={H - H / MAXR} class="one" />
          <path d={line} class="trace" />
          <text x="0" y={H + 13} class="ax">{s.stats.line.first}</text>
          <text x={W} y={H + 13} class="ax end">{s.stats.line.last}</text>
        </svg>
        <span class="k">{s.stats.line.k}</span>
        <span class="k2">{s.stats.line.k2}</span>
      </div>
      {#key gi}<p class="state">
        {#if gamma === 0}
          {s.states.none}
        {:else if peak > 2}
          {s.states.slow(prevG !== gamma ? s.changed(prevG, gamma) : '')}
        {:else}
          {s.states.ok(prevG !== gamma ? s.changed(prevG, gamma) : '')}
        {/if}
      </p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 3.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .chart { max-width: 40rem; margin: 1rem auto 0; }
  .mean-key { display: flex; align-items: center; justify-content: flex-end; gap: .4rem; font-size: var(--t-micro); color: var(--fig-text); }
  .mean-key::before { content: ''; width: 1.5rem; border-top: 1px dashed var(--fig-soft); }
  .plot { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: .5rem; margin-top: .6rem; }
  .col { display: grid; grid-template: 'value' auto 'bar' 10rem 'name' auto 'bias' auto / 1fr; text-align: center; white-space: nowrap; font-size: var(--t-caption); }
  .expert { grid-area: name; padding-top: .35rem; }
  .pct { grid-area: value; color: var(--ink); }
  .bias { grid-area: bias; font-size: var(--t-micro); color: var(--soft); }
  .meter { grid-area: bar; display: flex; align-items: end; position: relative; border-bottom: 1px solid var(--fig-line); }
  .meter::after { content: ''; position: absolute; inset: auto 0 25%; border-top: 1px dashed var(--fig-soft); }
  .bar { width: 100%; height: var(--share); background: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); border-radius: 5px 5px 1px 1px; transition: height var(--dur-3) var(--ease-move), width var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .bar.idle { background: var(--fig-fill); box-shadow: inset 0 0 0 1px var(--fig-line); }
  .bar.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .mrb.dragging .bar { transition-duration: 0ms; }
  /* Transpose, rather than shrinking eight expert names and signed biases. */
  @container (width < 39rem) {
    .plot { grid-template-columns: minmax(0, 1fr); }
    .col { grid-template: 'name bar value bias' auto / 2.5rem minmax(0, 1fr) 2.6rem 4rem; gap: .4rem; align-items: center; text-align: end; }
    .expert { text-align: start; padding: 0; }
    .meter { height: 1rem; background: var(--fig-fill); border: none; }
    .meter::after { inset: -.25rem auto -.25rem 25%; border: none; border-left: 1px dashed var(--fig-soft); }
    .bar { width: var(--share); height: 100%; border-radius: 1px 3px 3px 1px; }
    .bar.idle { background: var(--fig-soft); box-shadow: none; }
  }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .spark { width: 100%; height: auto; max-height: 4.6rem; display: block; }
  .spark .trace { fill: none; stroke: var(--fig-ink); stroke-width: 1.5; }
  .spark .one { stroke: var(--fig-soft); stroke-dasharray: 3 3; stroke-width: 1; }
  /* Drawing units: in the three-column readout the sparkline is shown at 0.7–0.8×, so 14 units render at 10–11 px */
  .spark .ax { font-size: 14px; fill: var(--fig-text); }
  .spark .end { text-anchor: end; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 34rem) {
    /* A third of the width left the sparkline about 80 px wide (its labels about 3 px); it takes a row of its own */
    .readout { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .trend { grid-column: 1 / -1; }
    .spark { max-width: 18rem; }
    .spark .ax { font-size: 11px; }
  }
</style>
