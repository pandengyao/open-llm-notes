<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  // How much less memory traffic the tiled implementation actually does: it depends on how many q rows a block holds (Br), not on sequence length.
  // Measurement basis (one head, one forward pass, BF16 at 2 bytes per number; leading terms only; ignores m, ℓ, masking, and L2 cache hits):
  // - Standard implementation (FA1 appendix, Algorithm 0): write and read S, write and read P, 4N² in total; read Q, K, V and write O, 4Nd in total.
  // - Tiled implementation (FA2 loop order): keep Br rows of q on chip at a time and sweep over all of K and V.
  //   Q read once and O written once: 2Nd; K and V read once per q block: 2Nd · N/Br.
  // Values match scripts/flash-attention/io_count.py.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { flashIoText } from '../../i18n/widgets/FlashIo';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/FlashIo.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = flashIoText(locale);
  const N = 16384, d = 128, BYTES = 2;
  const opts = [16, 32, 64, 128, 256];
  let Br = $state(128);
  const std = (4 * N * N + 4 * N * d) * BYTES;
  const qo = 2 * N * d * BYTES;
  let passes = $derived(Math.ceil(N / Br));
  let kv = $derived(2 * N * d * passes * BYTES);
  let blk = $derived(qo + kv);
  let r = $derived(blk / std);

  const GiB = 2 ** 30, MiB = 2 ** 20;
  const fmt = (b: number) => (b >= GiB ? `${(b / GiB).toFixed(2)} GiB` : `${(b / MiB).toFixed(0)} MiB`);
  // linear scale; the longest bar is the tiled implementation at Br = 16
  const MAX = qo + 2 * N * d * Math.ceil(N / 16) * BYTES;
  const w = (x: number) => (x / MAX) * 100;
  const ticks = [0, 2, 4, 6, 8].map((g) => ({ pos: w(g * GiB), t: g === 0 ? '0' : `${g} GiB` }));
  let ratioText = $derived(r >= 1 ? `×${r.toFixed(r < 1.05 ? 2 : 1)}` : `1 / ${(1 / r).toFixed(1)}`);

  function restoreDefaults() {
    Br = 128;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure fio">
  <div class="figure-body">
    <div class="controls" role="radiogroup" aria-label={s.brLabel}>
      <span class="grp-label">{s.br}</span>
      {#each opts as o}
        <button type="button" class="chip-btn" role="radio" aria-checked={Br === o} onclick={() => (Br = o)}>{o}</button>
      {/each}
    </div>

    <ol class="kernel-flow" aria-label={s.flowLabel}>
      <li><strong>{s.flow.load.h}</strong><span>{s.flow.load.t(Br)}</span></li>
      <li><strong>{s.flow.compute.h}</strong><span>{s.flow.compute.t}</span></li>
      <li><strong>{s.flow.store.h}</strong><span>{s.flow.store.t}</span></li>
    </ol>

    <div class="chart" role="img" aria-label={s.chartLabel(fmt(std), fmt(blk))}>
      <span class="name">{s.std}</span>
      <div class="track">
        <div class="bar std" style="width: {w(std - 4 * N * d * BYTES)}%"></div>
        <div class="bar std-io" style="left: {w(std - 4 * N * d * BYTES)}%; width: {w(4 * N * d * BYTES)}%"></div>
      </div>
      <span class="val num"><b>{fmt(std)}</b></span>

      <span class="name">{s.tiled}</span>
      <div class="track">
        <div class="bar kv" style="width: {w(kv)}%"></div>
        <div class="bar qo" style="left: {w(kv)}%; width: {w(qo)}%"></div>
      </div>
      <span class="val num"><b>{fmt(blk)}</b></span>

      <span class="name"></span>
      <div class="axis">
        {#each ticks as t}<span class="tick" style="left: {t.pos}%">{t.t}</span>{/each}
      </div>
      <span></span>
    </div>
    <div class="legend" aria-hidden="true">
      <span><i class="sw sw-std"></i>{s.legend.std}</span>
      <span><i class="sw sw-kv"></i>{s.legend.kv}</span>
      <span><i class="sw sw-qo"></i>{s.legend.qo}</span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={r > 1.05}>{ratioText}</span>
        <span class="k">{s.stats.ratio.k}</span>
        <span class="k2">{s.stats.ratio.k2}</span>
      </div>
      <div class="stat">
        <span class="v num">{s.stats.passes.v(passes.toLocaleString('en-US'))}</span>
        <span class="k">{s.stats.passes.k}</span>
        <span class="k2">{s.stats.passes.k2(N.toLocaleString('en-US'), Br)}</span>
      </div>
      <p class="state">
        {#if Br < 64}
          {s.states.small(Br, passes)}
        {:else if Br === 64}
          {s.states.b64}
        {:else if Br === 128}
          {s.states.b128}
        {:else}
          {s.states.b256}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    {s.caption[0]}<code>scripts/flash-attention/io_count.py</code>{s.caption[1]}
  </figcaption>
</figure>

<style>
  .controls { display: flex; align-items: center; justify-content: center; gap: 0.4rem; margin-bottom: 1.3rem; flex-wrap: wrap; }
  .grp-label { font-size: 0.88rem; color: var(--soft); margin-right: 0.2rem; }

  .kernel-flow { list-style: none; max-width: 44rem; margin: 0 auto var(--space-4); padding: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) minmax(0, 1fr); gap: var(--space-2); }
  .kernel-flow li { display: grid; align-content: start; gap: 0.2rem; border-top: 1px solid var(--line); padding-top: var(--space-2); font-size: 0.78rem; line-height: 1.5; color: var(--soft); }
  .kernel-flow strong { font-weight: 650; color: var(--ink); }
  @container (max-width: 30rem) {
    .kernel-flow { grid-template-columns: minmax(0, 1fr); }
    .kernel-flow li { grid-template-columns: 5.2rem minmax(0, 1fr); }
  }

  .chart { max-width: 44rem; margin: 0 auto; display: grid; grid-template-columns: 6rem 1fr 6.5rem; column-gap: 0.9rem; row-gap: 0.15rem; align-items: center; }
  .name { font-size: 0.82rem; color: var(--soft); text-align: right; height: 2.4rem; line-height: 2.4rem; }
  .track { position: relative; height: 1.15rem; }
  .bar { position: absolute; top: 0; bottom: 0; left: 0; border-radius: 3px; transition: width var(--dur-3) var(--ease-move), left var(--dur-3) var(--ease-move); }
  .bar.std { background: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); }
  .bar.kv { background: color-mix(in srgb, var(--fig-ink) 62%, var(--surface)); }
  .bar.std-io, .bar.qo { background: var(--fig-ink); }
  .val { font-size: 0.82rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .val b { color: var(--ink); font-weight: 650; }
  .axis { position: relative; height: 1.4rem; border-top: 1px solid var(--line); }
  .tick { position: absolute; top: 0.3rem; transform: translateX(-50%); font-size: 0.68rem; color: var(--faint); white-space: nowrap; }

  .legend { max-width: 44rem; margin: 0.4rem auto 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 1.1rem; font-size: 0.74rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { width: 0.85rem; height: 0.7rem; border-radius: 2px; display: inline-block; }
  .sw-std { background: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); }
  .sw-kv { background: color-mix(in srgb, var(--fig-ink) 62%, var(--surface)); }
  .sw-qo { background: var(--fig-ink); }
  /* Narrow figures: the fixed name column would leave the bars almost no width, so each name moves
     above its bar, the bars and the axis take the remaining width, and the legend starts at the same left edge. */
  @container (max-width: 34rem) {
    .chart { grid-template-columns: minmax(0, 1fr) 4.6rem; column-gap: 0.6rem; }
    .name { grid-column: 1 / -1; height: auto; line-height: 1.4; text-align: left; margin-top: 0.5rem; }
    .name:first-child { margin-top: 0; }
    .name:empty { display: none; }
    .legend { justify-content: flex-start; gap: 0.3rem 1rem; }
  }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
