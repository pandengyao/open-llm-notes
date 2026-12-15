<script lang="ts">
  // Toy comparison of SwiGLU and ReLU FFNs (illustrative): with the same parameter budget (SwiGLU unit count rounded down, so slightly fewer actual params), each fits a 2D function; compare the errors.
  // Only one variable changes: the parameter budget (slider); the tabs switch the target function (a different experiment, cross-faded as a whole).
  // The data was trained by scripts/swiglu/swiglu_fit.py and is stored in swiglu-fit.json in this directory:
  //   input (x1, x2) ∈ [-2, 2]²; a ReLU FFN has 4 params per hidden unit, SwiGLU has 7 (3 for each of the two input projections, 1 for the output), all with biases;
  //   full-batch Adam for 8000 steps, best of 8 random initializations. Error = RMSE on the test grid ÷ RMS of the target.
  // Values are drawn on a 25 × 25 grid: the top row is the function value (grayscale), the bottom row is the deviation from the target (deeper red = larger error).
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { swigluFitText } from '../../i18n/widgets/SwigluFit';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/SwigluFit.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = swigluFitText(locale);
  import { fade } from 'svelte/transition';
  import { tick } from 'svelte';
  import { t, DUR, EASE, reduced } from '../../lib/motion';
  import data from './swiglu-fit.json';

  type Fit = { units: number; params: number; err: number; y: number[] };
  type Budget = { params: number; relu: Fit; swiglu: Fit };
  const D = data as unknown as { grid: number; range: number; targets: Record<string, { y: number[]; budgets: Budget[] }> };
  const tabs = [
    { id: 'mul', ...s.tabs.mul },
    { id: 'max', ...s.tabs.max },
  ];
  let ti = $state(0);
  let bi = $state(1);
  let prevBi = $state(1);
  let dragging = $state(false);
  let tg = $derived(D.targets[tabs[ti].id]);
  let b = $derived(tg.budgets[bi]);
  let stops = $derived(tg.budgets.map((x) => x.params));
  function setB(v: number) { if (v === bi) return; prevBi = bi; bi = v; }
  // Switching the target function is a different experiment, cross-faded as a whole (dur-2). Instead of rebuilding with {#key}, swap only the paths, then fade the whole block in from 0.
  let mapsEl: HTMLDivElement | undefined = $state();
  async function tab(i: number) {
    if (i === ti) return;
    ti = i; prevBi = bi;
    await tick();
    mapsEl?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced() ? 80 : DUR[2], easing: EASE.out });
  }
  function tabKey(e: KeyboardEvent, i: number) {
    const n = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length : -1;
    if (n < 0) return; e.preventDefault(); tab(n);
    (e.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[n]?.focus();
  }

  const N = D.grid, CS = 6;
  const S = N * CS;
  // Grayscale: mapped from the target's min to max; error: deepest red at a deviation of 0.5 (both targets use the same absolute scale)
  let lo = $derived(Math.min(...tg.y));
  let hi = $derived(Math.max(...tg.y));
  const shade = (v: number) => 0.05 + 0.85 * Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  const ERR_FULL = 0.5;
  const redOp = (e: number) => Math.min(1, Math.abs(e) / ERR_FULL);
  // row r is x2 from -2 to 2, drawn with x2 pointing up
  const cx = (i: number) => (i % N) * CS;
  const cy = (i: number) => (N - 1 - Math.floor(i / N)) * CS;
  // 625 cells per map. Drawing one rect per cell meant a tab switch updated 3125 elements (measured at 35–50 ms per frame),
  // so opacity is quantized into 24 levels, one path per level: at most 24 elements per map, and the banding is invisible to the eye.
  const LV = 24;
  type Layer = { d: string; o: number };
  function layers(vals: number[], op: (v: number, i: number) => number): Layer[] {
    const ds: string[] = Array(LV + 1).fill('');
    for (let i = 0; i < vals.length; i++) {
      const k = Math.round(op(vals[i], i) * LV);
      if (k > 0) ds[k] += `M${cx(i)} ${cy(i)}h${CS}v${CS}h-${CS}z`;
    }
    return ds.map((d, k) => ({ d, o: k / LV })).filter((x) => x.d);
  }
  let mapT = $derived(layers(tg.y, (v) => shade(v)));
  let mapR = $derived(layers(b.relu.y, (v) => shade(v)));
  let errR = $derived(layers(b.relu.y, (v, i) => redOp(v - tg.y[i])));
  let mapS = $derived(layers(b.swiglu.y, (v) => shade(v)));
  let errS = $derived(layers(b.swiglu.y, (v, i) => redOp(v - tg.y[i])));
  const pct = (e: number) => (e < 0.0005 ? '< 0.1' : e < 0.1 ? (e * 100).toFixed(1) : (e * 100).toFixed(0));
  let changed = $derived(prevBi !== bi);
</script>

<figure class="figure sgf" class:dragging>
  <div class="figure-body">
    <div class="tabs" role="tablist" aria-label={s.tabsLabel}>
      {#each tabs as tb, i}
        <button type="button" role="tab" class="tab" id="sgf-tab-{i}" aria-controls="sgf-panel" aria-selected={ti === i} tabindex={ti === i ? 0 : -1} onclick={() => tab(i)} onkeydown={(e) => tabKey(e, i)}>{tb.label}</button>
      {/each}
    </div>

    <div class="slider">
      <label class="lab" for="sgf-b">{s.budget}</label>
      <div class="track-wrap">
        <input id="sgf-b" type="range" min="0" max={stops.length - 1} step="1" value={bi} aria-valuetext={s.budgetValue(stops[bi])}
          oninput={(e) => setB(+(e.currentTarget as HTMLInputElement).value)}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each stops as v, i}<span class:on={i === bi} style="left: {(i / (stops.length - 1)) * 100}%">{v}</span>{/each}
        </div>
      </div>
      <output class="num" for="sgf-b">{stops[bi]}<small>{s.unit}</small></output>
    </div>

    <div id="sgf-panel" role="tabpanel" aria-labelledby="sgf-tab-{ti}">
      <div class="maps" bind:this={mapsEl}>
        <div class="col">
          <p class="ch">{s.target}<span>{tabs[ti].note}</span></p>
          <svg shape-rendering="crispEdges" viewBox="0 0 {S} {S}" role="img" aria-label={s.targetLabel}>
            <rect width={S} height={S} class="bg" />
            {#each mapT as p}<path d={p.d} class="g" style="opacity: {p.o}" />{/each}
          </svg>
          <p class="cap">{s.scale}</p>
        </div>
        <div class="col">
          <p class="ch">ReLU FFN<span class="num">{s.size(b.relu.units, b.relu.params)}</span></p>
          <svg shape-rendering="crispEdges" viewBox="0 0 {S} {S}" role="img" aria-label={s.fitLabel('ReLU FFN')}>
            <rect width={S} height={S} class="bg" />
            {#each mapR as p}<path d={p.d} class="g" style="opacity: {p.o}" />{/each}
          </svg>
          <svg shape-rendering="crispEdges" viewBox="0 0 {S} {S}" class="err" role="img" aria-label={s.errLabel('ReLU FFN')}>
            <rect width={S} height={S} class="bg" />
            {#each errR as p}<path d={p.d} class="r" style="opacity: {p.o}" />{/each}
          </svg>
        </div>
        <div class="col">
          <p class="ch">SwiGLU FFN<span class="num">{s.size(b.swiglu.units, b.swiglu.params)}</span></p>
          <svg shape-rendering="crispEdges" viewBox="0 0 {S} {S}" role="img" aria-label={s.fitLabel('SwiGLU FFN')}>
            <rect width={S} height={S} class="bg" />
            {#each mapS as p}<path d={p.d} class="g" style="opacity: {p.o}" />{/each}
          </svg>
          <svg shape-rendering="crispEdges" viewBox="0 0 {S} {S}" class="err" role="img" aria-label={s.errLabel('SwiGLU FFN')}>
            <rect width={S} height={S} class="bg" />
            {#each errS as p}<path d={p.d} class="r" style="opacity: {p.o}" />{/each}
          </svg>
        </div>
      </div>
      <p class="row-l"><span>{s.rows[0]}</span><span>{s.rows[1]}</span></p>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={b.relu.err > 0.05}>{pct(b.relu.err)}<small>%</small></span>
        <span class="k">{s.stats.relu.k}</span>
        <span class="k2">{s.stats.relu.k2}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={b.swiglu.err > 0.05}>{pct(b.swiglu.err)}<small>%</small></span>
        <span class="k">{s.stats.swiglu.k}</span>
        <span class="k2">{s.stats.swiglu.k2}</span>
      </div>
      {#key `${ti}-${bi}`}<p class="state" in:fade={t(2)}>
        {#if ti === 0}
          {#if bi === 0}
            {s.states.mulMin(pct(b.relu.err), pct(b.swiglu.err))}
          {:else}
            {s.states.mul(changed ? s.changed(stops[prevBi], stops[bi]) : '', b.relu.units, pct(b.relu.err))}
          {/if}
        {:else}
          {s.states.max(changed ? s.changed(stops[prevBi], stops[bi]) : '', pct(b.relu.err), pct(b.swiglu.err))}
        {/if}
      </p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .tabs { display: flex; justify-content: center; gap: 0.2rem; margin-bottom: 1rem; }
  .tab { font: inherit; font-size: 0.82rem; min-height: 32px; padding: 0 0.8rem; border: 1px solid transparent; border-radius: var(--r-sm); background: none; color: var(--soft); cursor: pointer; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab[aria-selected='true'] { color: var(--ink); background: var(--wash); border-color: var(--line); }

  .slider { max-width: 40rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 3.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .slider output small { font-size: 0.8rem; font-weight: 500; color: var(--soft); }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .maps { max-width: 40rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; }
  .ch { margin: 0 0 0.45rem; font-size: 0.86rem; color: var(--ink); display: flex; flex-direction: column; }
  .ch span { font-size: 0.72rem; color: var(--soft); }
  .col svg { width: 100%; display: block; border-radius: 4px; }
  .col svg.err { margin-top: 0.6rem; }
  .bg { fill: var(--surface); stroke: var(--fig-line); stroke-width: 1; }
  /* Cells are drawn per level as paths; on a budget change they switch straight to the new values (following the pointer, like dragging); on a target-function change the whole block fades in */
  .g { fill: var(--fig-ink); }
  .r { fill: var(--c-bad); }
  .cap { margin: 0.4rem 0 0; font-size: 0.72rem; color: var(--soft); }
  .row-l { max-width: 40rem; margin: 0.6rem auto 0; display: flex; justify-content: space-between; gap: 1rem; font-size: 0.72rem; color: var(--soft); }

  .readout { max-width: 40rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: 1.5em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
