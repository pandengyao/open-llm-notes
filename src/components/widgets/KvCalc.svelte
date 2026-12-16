<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  // KV cache calculator: pick a model and drag the context length to see how large one sequence's cache is, compared with one 80 GB GPU.
  // Data comes from src/data/kv.ts (every number traced to a config.json field). Counts only KV (and linear-attention state), not weights or activations.
  //
  // Two bars:
  // - The total bar uses a log scale (1 MiB to 4 TiB): each doubling of length moves the bar one small tick, so the reader sees it grow steadily;
  //   the model is drawn solid, the baseline (MHA in every layer) hollow, the previous model leaves a dashed tick, and the 80 GB GPU is a vertical line.
  // - The breakdown bar is a 100% stack: which kinds of layers make up this model's cache, and which parts don't grow with length.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { kvCalcText } from '../../i18n/widgets/KvCalc';
  import Rich from '../common/Rich.svelte';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/KvCalc.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = kvCalcText(locale);
  import { kvModels, kvBytes, fmtBytes, type KvModel } from '../../data/kv';
  import { fade } from 'svelte/transition';
  import ModelPicker from '../common/ModelPicker.svelte';
  import { t } from '../../lib/motion';

  // every tick is one doubling, matching "double the length again" one to one
  const lens = Array.from({ length: 11 }, (_, i) => 1024 * 2 ** i);
  const lenLabel = (n: number) => (n >= 1048576 ? `${n / 1048576}M` : `${n / 1024}K`);
  let li = $state(lens.indexOf(131072));
  let L = $derived(lens[li]);
  // When arriving from a model page's "view in calculator" link, the URL carries ?kv=<model id>: use it as soon as the component loads, rather than showing the default model and then switching
  const wanted = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('kv') : null;
  const initialModel = wanted && kvModels.some((x) => x.id === wanted) ? wanted : 'deepseek-v3';
  let id = $state(initialModel);
  let dragging = $state(false); // While the length slider is dragged, the bars and ticks follow the pointer directly
  // When opened with ?kv=, the server renders the default model; until the component loads, hide the content (keeping its space), then show the target model in one go,
  // so the reader never sees "V3 first, then a jump to something else"
  let mounted = $state(false);
  $effect(() => { mounted = true; });
  let m: KvModel = $derived(kvModels.find((x) => x.id === id)!);
  const GPU = 80 * 1e9; // one 80 GB GPU (nominal GPU capacity is in decimal bytes)

  let r = $derived(kvBytes(m, L));
  let base = $derived(kvBytes(m, L, true));
  let grow = $derived(li < lens.length - 1 ? kvBytes(m, L * 2).total / r.total : null);
  let fixedShare = $derived(r.parts.filter((p) => p.fixed).reduce((a, p) => a + p.bytes, 0) / r.total);
  const GiB = 2 ** 30, MiB = 2 ** 20, KiB = 2 ** 10, TiB = 2 ** 40;
  // Numbers show the real size (KiB below 1 MiB); only positions on the log axis are clamped at 1 MiB
  const fmt = (b: number) => fmtBytes(b).v;
  const unit = (b: number) => fmtBytes(b).unit;
  // extra storage per additional token: based on the part that grows with length (the slope at long enough lengths)
  let perTok = $derived((kvBytes(m, 2 ** 22).total - kvBytes(m, 2 ** 21).total) / 2 ** 21);
  let fit = $derived(GPU / r.total);
  let over = $derived(L > m.maxLen);
  // Position of the maximum length on the slider: each tick is one doubling, so it is log2(max / 1K) / 10
  let limitAt = $derived(Math.min(1, Math.log2(m.maxLen / lens[0]) / (lens.length - 1)));
  let ratio = $derived(base.total / r.total);

  // log scale: 1 MiB at the far left, 16 TiB at the far right
  const LO = 20, SPAN = 24; // 1 MiB to 16 TiB: V4-Pro's baseline is 15.25 TiB at 1M
  const lx = (b: number) => Math.max(0, Math.min(1, (Math.log2(Math.max(b, 1)) - LO) / SPAN)) * 100;
  const scaleTicks = [{ b: MiB, t: '1 MiB' }, { b: GiB, t: '1 GiB' }, { b: TiB, t: '1 TiB' }];

  // When the model changes, the previous model's total leaves a dashed tick so the reader can tell whether it grew or shrank
  let prevId = $state('');
  function pick(x: KvModel) {
    if (x.id === id) return;
    prevId = id;
    id = x.id;
  }
  let prevM = $derived(kvModels.find((x) => x.id === prevId));
  let prevNow = $derived(prevM ? kvBytes(prevM, L).total : 0);
  let segs = $derived(r.parts.filter((p) => p.bytes > 0));

  function restoreDefaults() {
    li = lens.indexOf(131072);
    id = initialModel;
    prevId = '';
    dragging = false;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure calc" id="kv-calc" class:dragging data-ready={mounted ? '' : undefined}>
  <div class="figure-body">
    <div class="pick">
      <ModelPicker {locale} value={id} onpick={(v) => { const x = kvModels.find((k) => k.id === v); if (x) pick(x); }} ids={kvModels.map((k) => k.id)} label={s.model} />
    </div>

    <div class="slider">
      <label class="lab" for="kv-len">{s.length}</label>
      <div class="track-wrap">
        <input id="kv-len" type="range" min="0" max={lens.length - 1} step="1" bind:value={li} aria-valuetext={s.lengthValue(L)}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        {#if m.maxLen < lens[lens.length - 1]}
          <div class="beyond" aria-hidden="true" style="--at: {limitAt}"></div>
        {/if}
        <div class="ticks" aria-hidden="true">
          {#each lens as v, i}<span class:on={i === li} class:over={v > m.maxLen} style="left: {(i / (lens.length - 1)) * 100}%">{lenLabel(v)}</span>{/each}
        </div>
      </div>
      <output class="num" for="kv-len">{L.toLocaleString('en-US')}<small>{s.lengthUnit}</small></output>
    </div>
    <p class="limit-note" class:warn={over}>
      {#if over}{s.limit.over(m.short, lenLabel(m.maxLen), m.maxLenNote, m.extLen)}
      {:else if m.maxLen < lens[lens.length - 1]}{s.limit.partial(m.short, lenLabel(m.maxLen))}
      {:else}{s.limit.full(m.short, lenLabel(m.maxLen))}{/if}
    </p>

    <div class="bars">
      <span class="rl">{s.total}</span>
      <div class="scale">
        <div class="axis" aria-hidden="true">
          {#each scaleTicks as tk}<span class="tk" style="left: {lx(tk.b)}%">{tk.t}</span>{/each}
          <span class="gpu-l" style="left: {lx(GPU)}%">{s.gpu}</span>
        </div>
        <div class="lane">
          {#each Array(SPAN - 1) as _, i}<span class="cell-line" class:major={i === 9 || i === 19} style="left: {((i + 1) / SPAN) * 100}%" aria-hidden="true"></span>{/each}
          <span class="gpu" style="left: {lx(GPU)}%" aria-hidden="true"></span>
          <!-- The hollow baseline bar moves its right end (clip-path) so the stroke width stays constant; the solid bar uses scaleX and touches only the compositing layer -->
          <span class="bar base" style="clip-path: inset(0 {100 - lx(base.total)}% 0 0)" title={s.named(s.base, `${fmt(base.total)} ${unit(base.total)}`)}></span>
          <span class="base-end" style="transform: translateX({lx(base.total)}cqw)" aria-hidden="true"></span>
          <span class="bar main" class:over style="transform: scaleX({lx(r.total) / 100})" title={s.named(m.short, `${fmt(r.total)} ${unit(r.total)}`)}></span>
          {#if prevM && prevId !== id}<span class="ghost" class:flip={lx(prevNow) > 80} style="transform: translateX({lx(prevNow)}cqw)" in:fade={t(2)}><span class="ghost-l">{prevM.short}</span></span>{/if}
        </div>
        <div class="keys">
          <span><i class="key main"></i>{m.short} <b class="num">{fmt(r.total)} {unit(r.total)}</b></span>
          <span><i class="key base"></i>{s.keys.base} <b class="num">{fmt(base.total)} {unit(base.total)}</b></span>
          {#if prevM && prevId !== id}<span><i class="key prev"></i>{s.keys.prev(prevM.short)} <b class="num">{fmt(prevNow)} {unit(prevNow)}</b></span>{/if}
        </div>
      </div>

      <span class="rl">{s.share}</span>
      <div>
        <div class="stack">
          {#each segs as p (p.label)}
            <span class="seg" style="flex: 0 0 {(p.bytes / r.total) * 100}%; background: {p.color}" title={s.named(p.label, `${fmt(p.bytes)} ${unit(p.bytes)}`)}></span>
          {/each}
        </div>
        {#key id}<ul class="legend" in:fade={t(2)}>
          {#each segs as p (p.label)}
            <li><span class="sw" style="background: {p.color}"></span>{p.label}<span class="num">{fmt(p.bytes)} {unit(p.bytes)}</span>{#if p.fixed === 'state'}<span class="fixed">{s.fixed.state}</span>{:else if p.fixed === 'window' && p.n(L * 2) === p.n(L)}<span class="fixed">{s.fixed.window}</span>{/if}</li>
          {/each}
        </ul>{/key}
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{(perTok / KiB).toFixed(1)}<small>KiB</small></span>
        <span class="k">{s.stats.perTok.k}</span>
        <span class="k2">{s.stats.perTok.k2(m.grouped)}</span>
      </div>
      <div class="stat">
        <span class="v num">{ratio >= 10 ? ratio.toFixed(0) : ratio.toFixed(1)}<small>{s.stats.ratio.unit}</small></span>
        <span class="k">{s.stats.ratio.k}</span>
        <span class="k2">{s.stats.ratio.k2}</span>
      </div>
      <div class="stat">
        <!-- The metric is always "how many sequences fit on one GPU"; never switch units between 条 (sequences) and 张 (GPUs). When not even one sequence fits, state separately how many GPUs are needed -->
        <span class="v num" class:bad={fit < 1}>{fit >= 1 ? Math.floor(fit).toLocaleString('en-US') : s.stats.fit.none}<small>{s.stats.fit.unit}</small></span>
        <span class="k">{s.stats.fit.k}</span>
        <span class="k2">{s.stats.fit.k2(fit)}</span>
      </div>
      {#key id}<p class="state" in:fade={t(2)}>
        {m.why}{#if grow}{s.grow(grow.toFixed(grow > 1.95 ? 0 : 2), fixedShare > 0.05 ? (fixedShare * 100).toFixed(0) : null)}{/if}
      </p>{/key}
    </div>
  </div>
  <details class="how">
    <summary>{s.how(m.name)}</summary>
    <ul>
      {#each m.parts as p (p.label)}<li><span class="sw" style="background: {p.color}"></span><span><strong>{p.label}</strong>{s.colon}{p.how}{p.width === 4 ? s.fourBytes : ''}</span></li>{/each}
      {#if m.source}<li><span aria-hidden="true"></span><a href={m.source}>{s.source}</a></li>{/if}
      <li><span class="sw base-sw"></span><span><strong>{s.base}</strong>{s.baseline(m.mhaHow, m.mha.toLocaleString('en-US'))}</span></li>
    </ul>
  </details>
  <figcaption class="caption">
    <Rich parts={s.caption} />{#if m.caveat}<br /><span class="cav">{m.caveat}</span>{/if}
  </figcaption>
</figure>

<style>
  /* One row per architecture: group name on the left, that group's models on the right */
  .pick { max-width: 46rem; margin: 0 auto 1.25rem; }
  .slider { max-width: 42rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 9rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.05rem; font-weight: 650; color: var(--ink); text-align: right; white-space: nowrap; }
  .slider output small { font-size: 0.78rem; font-weight: 500; color: var(--soft); margin-left: 0.25em; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; container-type: inline-size; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  /* Hatch the part of the track beyond the model's maximum length */
  .beyond { position: absolute; top: 15px; height: 6px; left: calc(9px + (100% - 18px) * var(--at)); right: 9px; border-radius: 3px; background: repeating-linear-gradient(45deg, var(--soft) 0 1.2px, transparent 1.2px 4px); opacity: 0.7; pointer-events: none; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: var(--t-micro); color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); font-weight: 650; }
  .ticks span.over { text-decoration: line-through; text-decoration-color: color-mix(in srgb, var(--soft) 60%, transparent); }
  .limit-note { max-width: 42rem; height: calc(1.5em * 2); margin: 0.1rem auto 0; font-size: 0.78rem; line-height: 1.5; color: var(--soft); }
  .limit-note.warn { color: var(--text); }

  .bars { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: 3rem 1fr; column-gap: 1rem; row-gap: 1.1rem; align-items: start; }
  .rl { font-size: 0.8rem; color: var(--soft); text-align: right; padding-top: 1.35rem; }
  .rl + div .stack { margin-top: 0.15rem; }
  .bars > .rl:nth-of-type(2) { padding-top: 0.1rem; }
  .scale { position: relative; }
  .axis { position: relative; height: 1.2rem; }
  .tk { position: absolute; transform: translateX(-50%); font-size: 0.72rem; color: var(--soft); white-space: nowrap; }
  .tk:first-child { transform: none; }
  .gpu-l { position: absolute; transform: translateX(-50%); font-size: 0.72rem; color: var(--ink); font-weight: 600; white-space: nowrap; }
  .gpu { position: absolute; top: -4px; bottom: -4px; z-index: 2; border-left: 1.5px dashed var(--fig-ink); }
  .lane { position: relative; height: 30px; border-radius: 4px; background: var(--wash); }
  /* On a model change or a click on a length: the bar moves to the new length over dur-3 (move easing); while the slider is dragged it follows the pointer directly */
  .lane { container-type: inline-size; }
  .bar { position: absolute; left: 0; right: 0; border-radius: 3px; }
  /* Hollow baseline bar: the top, bottom and left borders span the full bar and are clipped to length with clip-path; the right end is a separate vertical segment that moves along, so the end cap always stays intact */
  .bar.base { top: 3px; height: 24px; border: 1.5px solid var(--fig-soft); border-right: none; border-radius: 3px 0 0 3px; background: transparent; box-sizing: border-box; transition: clip-path var(--dur-3) var(--ease-move); }
  .base-end { position: absolute; left: -1.5px; top: 3px; height: 24px; width: 3px; border: 1.5px solid var(--fig-soft); border-left: none; border-radius: 0 3px 3px 0; box-sizing: border-box; transition: transform var(--dur-3) var(--ease-move); }
  .calc.dragging .base-end { transition-duration: 0ms; }
  .bar.main { top: 8px; height: 14px; background: var(--fig-ink); transform-origin: left center; transition: transform var(--dur-3) var(--ease-move); }
  .ghost { position: absolute; left: 0; top: 100%; height: 6px; width: 0; border-left: 2px solid var(--fig-soft); transition: transform var(--dur-3) var(--ease-move); }
  .calc.dragging .bar, .calc.dragging .ghost, .calc.dragging .seg { transition-duration: 0ms; }
  .ghost-l { position: absolute; left: 4px; top: 4px; white-space: nowrap; font-size: 0.72rem; color: var(--fig-text); }
  .ghost.flip .ghost-l { left: auto; right: 4px; }
  .cell-line { position: absolute; top: 0; bottom: 0; border-left: 1px solid color-mix(in srgb, var(--fig-soft) 22%, transparent); }
  .cell-line.major { border-color: color-mix(in srgb, var(--fig-soft) 60%, transparent); }
  .bar.main.over { background: repeating-linear-gradient(45deg, var(--fig-ink) 0 3px, color-mix(in srgb, var(--fig-ink) 45%, var(--surface)) 3px 5px); }
  .key.prev { width: 2px; height: 10px; background: var(--fig-soft); margin-right: 0.5rem; vertical-align: -0.05em; }
  .keys { display: flex; flex-wrap: wrap; align-content: flex-start; gap: 0.3rem 1.4rem; min-height: calc(2 * 1.2rem + 0.3rem); line-height: 1.2rem; margin-top: 1.7rem; font-size: 0.78rem; color: var(--soft); }
  .keys b { color: var(--ink); font-weight: 650; margin-left: 0.25rem; }
  .key { display: inline-block; width: 12px; height: 8px; margin-right: 0.4rem; border-radius: 2px; vertical-align: 0.05em; }
  .key.main { background: var(--fig-ink); }
  .key.base { border: 1.5px solid var(--fig-soft); box-sizing: border-box; }

  .stack { display: flex; gap: 1.5px; height: 14px; border-radius: 3px; overflow: hidden; }
  .seg { height: 100%; min-width: 3px; transition: flex-basis var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .legend { list-style: none; margin: 0.55rem 0 0; padding: 0; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 0.3rem 1.2rem; min-height: calc(3 * 1.25rem + 2 * 0.3rem); font-size: 0.78rem; line-height: 1.25rem; color: var(--soft); }
  .legend li { display: inline-flex; align-items: center; gap: 0.4rem; }
  .legend .num { color: var(--ink); white-space: nowrap; }
  .fixed { font-size: var(--t-micro); white-space: nowrap; padding: 0 0.35rem; border-radius: var(--r-sm); background: var(--wash); color: var(--text); }
  @container (width < 26rem) {
    .legend li { width: 100%; display: grid; grid-template-columns: 10px minmax(0, 1fr) auto; gap: 0 .4rem; }
    .legend .num { grid-column: 3; }
    .legend .fixed { grid-column: 2; justify-self: start; }
  }
  .sw { width: 10px; height: 10px; border-radius: 2px; flex: none; }

  /* Three equal-width columns, captions may wrap: number positions don't shift with caption length */
  .readout { max-width: 46rem; margin: 1.5rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 4); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .how { margin: 0; padding: 0.7rem 2rem 0.9rem; border-top: 1px solid var(--line); font-size: 0.82rem; color: var(--text); }
  .how summary { cursor: pointer; color: var(--ink); font-weight: 600; }
  .how ul { list-style: none; margin: 0.6rem 0 0; padding: 0; display: grid; gap: 0.35rem; }
  .how li { display: grid; grid-template-columns: 10px 1fr; gap: 0.6rem; align-items: baseline; line-height: 1.6; }
  .how strong { color: var(--ink); font-weight: 600; }
  .base-sw { border: 1.5px solid var(--fig-soft); box-sizing: border-box; }
  /* Fixed-height caption: the per-model measurement-basis notes vary in length, so the text below must not jump */
  .calc { scroll-margin-top: 0.5rem; }
  :global(html.kv-deeplink) .calc:not([data-ready]) .figure-body, :global(html.kv-deeplink) .calc:not([data-ready]) .how { visibility: hidden; }
  .calc :global(.caption) { min-height: 183px; box-sizing: border-box; }
  .cav { color: var(--text); }
  /* Density depends on the actual track between the label and the output. */
  @container (width < 23rem) {
    .ticks span:nth-child(even) { display: none; }
  }
  @container (max-width: 34rem) {
    .slider { grid-template-columns: minmax(0, 1fr) auto; column-gap: 0.7rem; row-gap: 0; }
    .track-wrap { grid-column: 1 / -1; grid-row: 2; }
    .slider output { grid-column: 2; grid-row: 1; }
    .bars { grid-template-columns: 2.4rem minmax(0, 1fr); column-gap: 0.65rem; }
    .axis .tk:nth-child(3) { inset-inline-start: auto !important; inset-inline-end: 0; transform: none; }
    .limit-note { height: auto; min-height: 3.6em; }
    .how { padding-inline: 1rem; }
  }
  @container (width < 18rem) {
    .bars { grid-template-columns: 1.7rem minmax(0, 1fr); column-gap: .4rem; }
  }
</style>
