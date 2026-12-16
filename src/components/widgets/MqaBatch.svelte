<script lang="ts">
  // MQA: the more sequences generated at once, the thinner the weights are amortized; MHA's KV cache is one copy per sequence and can't be amortized.
  // The reader changes one variable: how many sequences are generated at once (b). MHA and MQA are shown in two rows, one above the other; everything else is fixed.
  // Sources and formulas: see scripts/mqa/mqa_batch.py:
  //   Llama-2-7B shapes (config.json: 32 layers, 32 heads × 128 dims, num_key_value_heads 32; weights 13,476,839,424 bytes, FP16), context 4096;
  //   the MQA variant only reduces K and V to 1 group, with weights treated as unchanged (Shazeer 2019 §4.1 adds the saved parameters to the FFN, keeping the total constant).
  //   H100 SXM: 3.35 TB/s, 989 TFLOPS dense BF16, 80 GB. Per-step time is estimated as max(bytes read / bandwidth, FLOPs / compute), an upper-bound estimate.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { mqaBatchText } from '../../i18n/widgets/MqaBatch';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/MqaBatch.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = mqaBatchText(locale);
  const L = 32, H = 32, D = 128, N = 4096;
  const W = 13_476_839_424, P = W / 2;
  const BW = 3.35e12, PEAK = 989e12, MEM = 80e9;
  const bs = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512];
  const kv = (g: number) => 2 * L * g * D * N * 2;
  function run(b: number, g: number) {
    const bytes = W + b * kv(g);
    const t = Math.max(bytes / BW, (b * (2 * P + 4 * N * L * H * D)) / PEAK);
    return { bytes, per: bytes / b, tps: b / t, fits: bytes <= MEM };
  }
  const capMha = Math.floor((MEM - W) / kv(H));
  const bestMha = run(capMha, H);
  let bi = $state(3);
  let dragging = $state(false);
  let b = $derived(bs[bi]);
  let rows = $derived([
    { id: 'mha', name: 'MHA', sub: s.rows.mha, g: H, ...run(b, H) },
    { id: 'mqa', name: 'MQA', sub: s.rows.mqa, g: 1, ...run(b, 1) },
  ]);
  let mha = $derived(rows[0]);
  let mqa = $derived(rows[1]);

  // x-axis: 0 to 100 GB, linear; values beyond it are drawn at the edge with their real size written out
  const MAX = 100e9;
  const x = (v: number) => Math.min(v / MAX, 1) * 100;
  const gb = (v: number) => (v >= 100e9 ? Math.round(v / 1e9).toLocaleString('en-US') : (v / 1e9).toFixed(1));
  const gb2 = (v: number) => (v < 0.995e9 ? (v / 1e9).toFixed(3) : (v / 1e9).toFixed(2));
  const tps = (v: number) => Math.round(v).toLocaleString('en-US');
  // while dragging, the bars follow the pointer directly; clicking a tick or using the arrow keys slides to the new value (dur-3)
  function commit() { dragging = false; }
  function down() { dragging = true; }
</script>

<figure class="figure mb" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="mb-b">{s.batch}</label>
      <div class="track-wrap">
        <input id="mb-b" type="range" min="0" max={bs.length - 1} step="1" bind:value={bi} aria-valuetext={s.batchValue(b)}
          onpointerdown={down} onpointerup={commit} onkeydown={() => { if (!dragging) down(); }} onkeyup={commit} onblur={commit} onpointercancel={commit} onlostpointercapture={commit} />
        <div class="ticks" aria-hidden="true">
          {#each bs as v, i}<span class:on={i === bi} style="left: {(i / (bs.length - 1)) * 100}%">{v}</span>{/each}
        </div>
      </div>
      <output class="num" for="mb-b">{b}<small>{s.batchUnit}</small></output>
    </div>

    <div class="chart" role="img" aria-label={s.aria(gb(mha.bytes), gb(mqa.bytes))}>
      <div class="axis-row" aria-hidden="true">
        <span></span>
        <span class="axis">
          {#each [0, 20, 40, 60, 80, 100] as v}<span style="left: {v}%">{v}</span>{/each}
          <span class="unit" style="left: 100%">GB</span>
        </span>
        <span></span>
      </div>
      {#each rows as r (r.id)}
        <div class="row">
          <span class="rl"><span class="rn">{r.name}</span><span class="rs">{r.sub}</span></span>
          <span class="lane">
            <i class="mem" style="left: 80%"></i>
            <span class="seg w" style="width: {x(W)}%"></span>
            <span class="seg c" class:over={!r.fits} style="left: {x(W)}%; width: {x(r.bytes) - x(W)}%"></span>
            {#if r.bytes > MAX}<span class="clip" aria-hidden="true"></span>{/if}
          </span>
          <span class="rv num" class:bad={!r.fits}>{gb(r.bytes)} GB</span>
        </div>
      {/each}
      <div class="legend" aria-hidden="true">
        <span><i class="sw w"></i>{s.legend.weights(b)}</span>
        <span><i class="sw c"></i>{s.legend.cache}</span>
        <span><i class="sw m"></i>{s.legend.memory}</span>
      </div>
    </div>

    <div class="readout">
      {#each rows as r (r.id)}
        <div class="stat">
          <span class="v num" class:bad={!r.fits}>{r.fits ? tps(r.tps) : s.noFit}{#if r.fits}<small>token/s</small>{/if}</span>
          <span class="k">{s.stats.k(r.name)}</span>
          <span class="k2">{s.stats.k2(r.fits, gb2(r.per), gb(r.bytes), capMha, r.g === H)}</span>
        </div>
      {/each}
      <p class="state">
        {#if b <= 2}
          {s.states.few(b, gb2(mha.per), gb2(mqa.per))}
        {:else if mha.fits}
          {s.states.fits(b, gb2(mha.per), gb2(mqa.per))}
        {:else}
          {s.states.over(b, gb(mha.bytes), capMha, tps(bestMha.tps), gb(mqa.bytes), tps(mqa.tps), (mqa.tps / bestMha.tps).toFixed(1))}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .slider { max-width: 38rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 4.2rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.88rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .slider output small { font-size: 0.78rem; font-weight: 500; color: var(--soft); margin-left: 0.15rem; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }
  /* Ten positions stay selectable; label every third one on the shortest tracks. */
  @container (width < 18rem) {
    .ticks span:not(:nth-child(3n + 1)) { width: 1px; height: .35rem; top: .35rem; font-size: 0; background: var(--rule); }
    .ticks span.on:not(:nth-child(3n + 1)) { background: var(--accent); }
  }

  .chart { max-width: 46rem; margin: 1rem auto 0; }
  .axis-row, .row { display: grid; grid-template-columns: 9.5rem 1fr 5.5rem; gap: 0.9rem; }
  .axis-row { height: 1.2rem; }
  .axis { position: relative; }
  .axis span { position: absolute; transform: translateX(-50%); font-size: var(--t-micro); color: var(--soft); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .axis span.unit { transform: translateX(0.9rem); }
  .row { align-items: center; min-height: 3rem; }
  .rl { display: flex; flex-direction: column; line-height: 1.3; }
  .rn { font-size: 0.95rem; font-weight: 650; color: var(--ink); }
  .rs { font-size: 0.72rem; color: var(--soft); }
  .lane { position: relative; height: 1.6rem; background: var(--fig-fill); border-radius: 3px; overflow: hidden; }
  .mem { position: absolute; top: 0; bottom: 0; border-left: 1.5px dashed var(--fig-soft); z-index: 2; }
  .seg { position: absolute; top: 0; bottom: 0; left: 0; transition: width var(--dur-3) var(--ease-move), left var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .seg.w { background: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); }
  .seg.c { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--c-key) 70%, var(--surface)) 0 3px, color-mix(in srgb, var(--c-value) 45%, var(--surface)) 3px 6px); }
  .seg.c.over { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .mb.dragging .seg { transition-duration: 0ms; }
  .clip { position: absolute; right: 0; top: 0; bottom: 0; width: 10px; background: linear-gradient(90deg, transparent, var(--surface)); z-index: 1; }
  .rv { font-size: 0.86rem; color: var(--text); text-align: right; }
  .rv.bad { color: var(--c-bad-ink); }
  .legend { display: flex; flex-wrap: wrap; gap: 0.4rem 1.2rem; justify-content: center; margin-top: 0.6rem; font-size: 0.72rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { display: inline-block; width: 0.9rem; height: 0.6rem; border-radius: 2px; }
  .sw.w { background: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); }
  .sw.c { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--c-key) 70%, var(--surface)) 0 3px, color-mix(in srgb, var(--c-value) 45%, var(--surface)) 3px 6px); }
  .sw.m { width: 0; height: 0.8rem; border-left: 1.5px dashed var(--fig-soft); border-radius: 0; }

  .readout { max-width: 46rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.85rem; font-weight: 600; margin-left: 0.3rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  /* Narrow figures: the fixed label and value columns would leave the bars no width, so each row label
     moves above its bar. The slider's narrow layout is the shared rule in global.css. */
  @container (max-width: 34rem) {
    .axis-row, .row { grid-template-columns: minmax(0, 1fr) 4.6rem; column-gap: 0.6rem; row-gap: 0.25rem; }
    .axis-row > span:first-child { display: none; }
    .rl { grid-column: 1 / -1; flex-direction: row; align-items: baseline; gap: 0.5rem; }
    .row { min-height: 0; margin-top: 0.5rem; }
  }
</style>
