<script lang="ts">
  // The same already-computed prefix: loading it back into GPU memory from another storage tier vs. re-running prefill, amortized per token.
  // Formulas and values match scripts/hicache/break_even.py. Idealized estimate: ignores queuing, startup latency, overlap and multi-GPU sharding.
  // Only one variable changes: the model. Storage-tier bandwidths are fixed (nominal values, illustrative).
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { hiCacheBreakEvenText } from '../../i18n/widgets/HiCacheBreakEven';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/HiCacheBreakEven.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = hiCacheBreakEvenText(locale);
  const PEAK = 989e12, MFU = 0.5, L = 8192;
  type M = { id: string; label: string; layers: number; kvPerLayer: number; params: number; heads: number; dqk: number; dv: number; note: string };
  const models: M[] = [
    { id: 'q06', label: 'Qwen3-0.6B', layers: 28, kvPerLayer: 2 * 8 * 128, params: 0.44e9, heads: 16, dqk: 128, dv: 128, note: s.notes.q06 },
    { id: 'q32', label: 'Qwen3-32B', layers: 64, kvPerLayer: 2 * 8 * 128, params: 31.2e9, heads: 64, dqk: 128, dv: 128, note: s.notes.q32 },
    { id: 'dsv3', label: 'DeepSeek-V3', layers: 61, kvPerLayer: 576, params: 37e9, heads: 128, dqk: 192, dv: 128, note: s.notes.dsv3 },
  ];
  const links = [
    { id: 'cpu', ...s.links.cpu, bw: 64e9 },
    { id: 'net', ...s.links.net, bw: 50e9 },
    { id: 'ssd', ...s.links.ssd, bw: 7e9 },
  ];
  let mi = $state(0);
  let m = $derived(models[mi]);
  let kvBytes = $derived(m.layers * m.kvPerLayer * 2);
  let flops = $derived(2 * m.params + 2 * m.layers * m.heads * (m.dqk + m.dv) * (L / 2));
  let tRe = $derived(flops / (PEAK * MFU));
  let rows = $derived(links.map((k) => ({ ...k, t: kvBytes / k.bw })));
  let breakEven = $derived(kvBytes / tRe);
  let slower = $derived(rows.filter((r) => r.t > tRe));

  // log scale: 0.5 µs to 500 µs
  const LO = Math.log10(0.5e-6), HI = Math.log10(500e-6);
  const w = (t: number) => Math.max(1, Math.min(100, ((Math.log10(t) - LO) / (HI - LO)) * 100));
  const ticks = [1e-6, 10e-6, 100e-6].map((t) => ({ pos: w(t), t: `${Math.round(t * 1e6)} µs` }));
  const us = (t: number) => (t < 10e-6 ? (t * 1e6).toFixed(1) : (t * 1e6).toFixed(0));
  const kib = (b: number) => (b / 1024).toFixed(1);
  const gbs = (b: number) => (b < 10e9 ? (b / 1e9).toFixed(1) : (b / 1e9).toFixed(0));
</script>

<figure class="figure hc">
  <div class="figure-body">
    <div class="controls" role="radiogroup" aria-label={s.modelsLabel}>
      {#each models as mm, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={mi === i} onclick={() => (mi = i)}>{mm.label}</button>
      {/each}
    </div>
    <p class="model-note">{s.modelNote(m.note, kib(kvBytes), (flops / 1e9).toFixed(1))}</p>

    <div class="chart" role="img" aria-label={s.chartLabel(us(tRe), rows.map((r) => ({ label: r.label, us: us(r.t) })))}>
      <span class="name">{s.recompute.name}<small>{s.recompute.sub}</small></span>
      <div class="track"><div class="bar re" style="width: {w(tRe)}%"></div><span class="re-mark" style="left: {w(tRe)}%"></span></div>
      <span class="val num">{us(tRe)} µs</span>
      {#each rows as r}
        <span class="name">{r.from}<small>{r.sub}</small></span>
        <div class="track"><div class="bar ld" class:bad={r.t > tRe} style="width: {w(r.t)}%"></div><span class="re-mark" style="left: {w(tRe)}%"></span></div>
        <span class="val num" class:bad={r.t > tRe}>{us(r.t)} µs</span>
      {/each}
      <span class="name"></span>
      <div class="axis">
        <span class="re-line" style="left: {w(tRe)}%"></span>
        {#each ticks as t}<span class="tick" style="left: {t.pos}%">{t.t}</span>{/each}
      </div>
      <span></span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{gbs(breakEven)} GB/s</span>
        <span class="k">{s.stats.breakEven.k}</span>
        <span class="k2">{s.stats.breakEven.k2}</span>
      </div>
      <div class="stat">
        <span class="v num">{s.stats.cpu.v(Math.round(tRe / rows[0].t))}</span>
        <span class="k">{s.stats.cpu.k}</span>
        <span class="k2">{s.stats.cpu.k2}</span>
      </div>
      <p class="state">
        {#if slower.length}
          {s.states.slow(m.label, (slower[0].t / tRe).toFixed(1))}
        {:else if m.id === 'q32'}
          {s.states.q32}
        {:else}
          {s.states.mla}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption[0]}<code>scripts/hicache/break_even.py</code>{s.caption[1]}
  </figcaption>
</figure>

<style>
  .controls { display: flex; justify-content: center; gap: 0.4rem; flex-wrap: wrap; }
  .model-note { text-align: center; margin: 0.7rem 0 1.2rem; font-size: 0.8rem; color: var(--soft); min-height: 1.5em; }
  .chart { max-width: 44rem; margin: 0 auto; display: grid; grid-template-columns: 9.5rem 1fr 4.5rem; column-gap: 0.9rem; row-gap: 0.5rem; align-items: center; }
  .name { font-size: 0.82rem; color: var(--text); text-align: right; display: flex; flex-direction: column; line-height: 1.25; }
  .name small { font-size: 0.68rem; color: var(--soft); }
  .track { position: relative; height: 1.15rem; }
  .bar { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 3px; transition: width var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .bar.re { background: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); }
  .bar.ld { background: var(--fig-ink); }
  .bar.ld.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .val { font-size: 0.82rem; color: var(--ink); font-variant-numeric: tabular-nums; transition: color var(--dur-2) var(--ease-out); }
  .val.bad { color: var(--c-bad-ink); }
  .axis { position: relative; height: 1.4rem; border-top: 1px solid var(--line); }
  .tick { position: absolute; top: 0.3rem; transform: translateX(-50%); font-size: 0.68rem; color: var(--faint); white-space: nowrap; }
  /* A dashed line at the end of the recompute bar runs through every row: a transfer bar that extends past it is slower than recomputing */
  .re-line { position: absolute; bottom: 100%; height: 9.6rem; border-left: 1.5px dashed var(--fig-soft); transition: left var(--dur-3) var(--ease-move); }
  /* The same reference drawn on each bar, for the narrow layout where the rows have no fixed height */
  .re-mark { display: none; position: absolute; top: -0.25rem; bottom: -0.25rem; border-left: 1.5px dashed var(--fig-soft); transition: left var(--dur-3) var(--ease-move); }
  /* Narrow figures: the fixed name column would leave the bars almost no width, so each name moves above
     its bar. The rows then vary in height, so the long dashed line gives way to a mark on every bar. */
  @container (max-width: 34rem) {
    .chart { grid-template-columns: minmax(0, 1fr) 4.5rem; column-gap: 0.6rem; row-gap: 0.25rem; }
    .name { grid-column: 1 / -1; flex-direction: row; flex-wrap: wrap; align-items: baseline; column-gap: 0.5rem; text-align: left; margin-top: 0.5rem; }
    .name:first-child { margin-top: 0; }
    .name:empty { display: none; }
    .re-line { display: none; }
    .re-mark { display: block; }
  }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
