<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  // What happens to perplexity if the KV heads of a trained Qwen3-0.6B-Base are merged after the fact, with no further training.
  // All numbers are measured (scripts/gqa/, rerun 2026-11-26): first 8 × 1024 tokens of the WikiText-2 raw test set, float32, transformers 5.17.
  // The original model's perplexity is 16.59. Every tab includes a row for the original model; five rows of equal height, so the text below doesn't move when switching tabs.
  // Bars start at the original model's 16.59, so their length reads as "how many factors of 10 worse"; a dashed line at 151,936 marks blind uniform guessing.
  // Reveal: the guessing question above asks the reader to guess first; this chart starts covered and is shown only when the reader clicks the reveal button or any row.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { gqaMergeText } from '../../i18n/widgets/GqaMerge';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/GqaMerge.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = gqaMergeText(locale);
  type Row = { id: string; label: string; ppl: number; note: string };
  const BASE = 16.59;
  const base: Row = { id: 'base', ...s.rows.base, ppl: BASE };
  const sets: { id: string; label: string; cond: string; rows: Row[] }[] = [
    { id: 'groups', ...s.sets.groups, rows: [
      { id: 'g16', ...s.rows.g16, ppl: 16.59 },
      base,
      { id: 'g4', ...s.rows.g4, ppl: 302024 },
      { id: 'g2', ...s.rows.g2, ppl: 4349827 },
      { id: 'g1', ...s.rows.g1, ppl: 7575216 },
    ] },
    { id: 'ways', ...s.sets.ways, rows: [
      base,
      { id: 'mean', ...s.rows.mean, ppl: 302024 },
      { id: 'first', ...s.rows.first, ppl: 3097495 },
    ] },
    { id: 'layers', ...s.sets.layers, rows: [
      base,
      { id: 'l1', ...s.rows.l1, ppl: 662 },
      { id: 'l14', ...s.rows.l14, ppl: 17.27 },
      { id: 'l28', ...s.rows.l28, ppl: 17.72 },
      { id: 'skip1', ...s.rows.skip1, ppl: 2952 },
    ] },
    { id: 'kv', ...s.sets.kv, rows: [
      base,
      { id: 'k', ...s.rows.k, ppl: 1975 },
      { id: 'v', ...s.rows.v, ppl: 642 },
    ] },
  ];
  const ROWS = Math.max(...sets.map((x) => x.rows.length));
  let si = $state(0);
  let set = $derived(sets[si]);
  let revealed = $state(false);
  let pick = $state('');
  // On a tab switch or a click on the reveal button, select the first broken row of that tab by default; once the reader clicks a row themselves, keep it and never override it
  const firstBad = (i: number) => sets[i].rows.find((r) => r.ppl > BASE * 2)?.id ?? sets[i].rows[0].id;
  function tab(i: number) { si = i; if (revealed) pick = firstBad(i); }
  let row = $derived(set.rows.find((r) => r.id === pick));
  // Bars grow only on the first reveal; later tab switches just cross-fade instead of regrowing from zero
  let shown = $state(false);
  $effect(() => { if (revealed && !shown) setTimeout(() => (shown = true), 400); });
  function choose(id: string) { revealed = true; pick = id; }
  let chartEl: HTMLElement | undefined = $state();
  // Reveal: the cover fades out, the bars grow once from the original-model line, and focus moves to the default selected row
  function reveal() { revealed = true; pick = firstBad(si); queueMicrotask(() => chartEl?.querySelector<HTMLButtonElement>('.row[aria-checked="true"]')?.focus()); }
  // arrow keys move between tabs
  function tabKey(e: KeyboardEvent, i: number) {
    const n = e.key === 'ArrowRight' ? (i + 1) % sets.length : e.key === 'ArrowLeft' ? (i - 1 + sets.length) % sets.length : -1;
    if (n < 0) return; e.preventDefault(); tab(n);
    (e.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[n]?.focus();
  }

  // log scale: 10 to 10 million
  const LO = 1, HI = 7;
  const lx = (p: number) => ((Math.log10(p) - LO) / (HI - LO)) * 100;
  const ticks = [10, 100, 1e3, 1e4, 1e5, 1e6, 1e7];
  const tickLabel = s.ticks;
  const GUESS = 151936;
  const fmt = (p: number) => (p < 100 ? p.toFixed(2) : Math.round(p).toLocaleString('en-US'));
  const bad = (p: number) => p > BASE * 2;
  const ratio = s.ratio;
</script>

<figure class="figure merge">
  <div class="figure-body">
    <div class="tabs" role="tablist" aria-label={s.tabsLabel}>
      {#each sets as st, i}
        <button type="button" role="tab" class="tab" id="gm-tab-{i}" aria-controls="gm-panel" aria-selected={si === i} tabindex={si === i ? 0 : -1} onclick={() => tab(i)} onkeydown={(e) => tabKey(e, i)}>{st.label}</button>
      {/each}
    </div>

    <div id="gm-panel" role="tabpanel" aria-labelledby="gm-tab-{si}">
    <!-- Tab switch: the condition text and this whole set of experiments cross-fade (dur-2); the previous set's numbers are not "pushed" into the next set -->
    {#key si}<p class="cond" in:fade={t(2)}>{set.cond}</p>{/key}

    <div class="chart" role="radiogroup" aria-label={set.label} style="--rows: {ROWS}" bind:this={chartEl}>
      <div class="axis-row" aria-hidden="true">
        <span></span>
        <span class="axis">
          {#each ticks as tk}<span style="left: {lx(tk)}%">{tickLabel[tk]}</span>{/each}
        </span>
        <span></span>
      </div>
      <div class="rows">
        <div class="ov" aria-hidden="true"><span></span><span class="lane-ov"><i class="guess" style="left: {lx(GUESS)}%"></i></span><span></span></div>
        {#key si}<div class="rowset" in:fade={t(2)}>
        {#each set.rows as r (r.id)}
          <button type="button" class="row" role="radio" aria-checked={pick === r.id} onclick={() => choose(r.id)}>
            <span class="rl">{r.label}</span>
            <span class="lane">
              {#each ticks as tk}<i class="grid" style="left: {lx(tk)}%"></i>{/each}
              <i class="base-line" style="left: {lx(BASE)}%"></i>
              {#if revealed}<span class="bar" class:bad={bad(r.ppl)} class:grow={!shown} style="left: {lx(BASE)}%; width: {Math.max(lx(r.ppl) - lx(BASE), 0)}%"></span>{/if}
            </span>
            <span class="rv num" class:bad={revealed && bad(r.ppl)}>{revealed ? fmt(r.ppl) : ''}</span>
          </button>
        {/each}
        </div>{/key}
      </div>
      <div class="foot-row" aria-hidden="true"><span></span><span class="axis"><span class="guess-l" style="left: {lx(GUESS)}%">{s.guess}</span></span><span></span></div>
      {#if !revealed}
        <div class="cover" out:fade={t(1)}><button type="button" class="chip-btn reveal" onclick={reveal}>{s.reveal}</button><span class="cover-hint">{s.revealHint}</span></div>
      {/if}
    </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={row && bad(row.ppl)}>{row ? fmt(row.ppl) : '—'}</span>
        <span class="k">{s.stats.ppl}</span>
      </div>
      <div class="stat">
        <span class="v num">{row ? ratio(row.ppl / BASE) : '—'}</span>
        <span class="k">{s.stats.ratio(BASE)}</span>
      </div>
      {#key row?.id ?? ''}<p class="state" in:fade={t(2)}>{row ? row.note : s.prompt}</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .tabs { display: flex; justify-content: center; gap: 0.2rem; margin-bottom: 1.1rem; }
  .tab { font: inherit; font-size: 0.82rem; min-height: 32px; padding: 0 0.8rem; border: 1px solid transparent; border-radius: var(--r-sm); background: none; color: var(--soft); cursor: pointer; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab[aria-selected='true'] { color: var(--ink); background: var(--wash); border-color: var(--line); }

  .cond { max-width: 44rem; margin: -0.4rem auto 0.8rem; text-align: center; font-size: 0.8rem; color: var(--soft); min-height: 1.5em; }
  .chart { position: relative; max-width: 44rem; margin: 0 auto; }
  .axis-row, .row, .foot-row { display: grid; grid-template-columns: 12rem 1fr 6rem; gap: 0.9rem; padding: 0 0.3rem; }
  .axis-row { height: 1.3rem; }
  .axis { position: relative; }
  .axis span { position: absolute; transform: translateX(-50%); font-size: 0.72rem; color: var(--soft); white-space: nowrap; }
  /* Every tab reserves the maximum row count, so the height stays constant when switching tabs */
  .rows { position: relative; min-height: calc(var(--rows) * 2.3rem); }
  .rowset { position: relative; }
  .ov { position: absolute; inset: 0; display: grid; grid-template-columns: 12rem 1fr 6rem; gap: 0.9rem; padding: 0 0.3rem; pointer-events: none; }
  .lane-ov { position: relative; }
  .guess { position: absolute; top: 0; bottom: 0; border-left: 1.5px dashed var(--fig-soft); }
  .foot-row { display: grid; grid-template-columns: 12rem 1fr 6rem; gap: 0.9rem; padding: 0 0.3rem; height: 1.3rem; margin-top: 0.3rem; }
  .guess-l { position: absolute; transform: translateX(-50%); font-size: 0.72rem; color: var(--soft); white-space: nowrap; }
  .row { align-items: center; width: 100%; min-height: 2.1rem; margin-top: 0.2rem; border: none; border-radius: var(--r-sm); background: none; font: inherit; text-align: left; cursor: pointer; color: inherit; transition: background-color var(--dur-1) var(--ease-out), box-shadow var(--dur-1) var(--ease-out); }
  .row:hover { background: var(--wash); }
  /* Selected: an ink bar on the left plus a background tint, no bold (bold would widen the label and shift the bars) */
  .row[aria-checked='true'] { box-shadow: inset 3px 0 0 var(--fig-ink), inset 0 0 0 1px var(--line); background: var(--wash); }
  .row[aria-checked='true'] .rl { color: var(--ink); }
  .rl { font-size: 0.84rem; color: var(--text); }
  .lane { position: relative; height: 14px; }
  .grid { position: absolute; top: -3px; bottom: -3px; border-left: 1px solid color-mix(in srgb, var(--fig-soft) 25%, transparent); }
  .base-line { position: absolute; top: -4px; bottom: -4px; border-left: 2px solid var(--fig-ink); }
  .bar { position: absolute; top: 0; height: 100%; border-radius: 0 3px 3px 0; background: var(--fig-ink); transform-origin: left; }
  .bar.grow { animation: grow var(--dur-3) var(--ease-out) both; }
  .bar.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  @keyframes grow { from { transform: scaleX(0); } to { transform: none; } }

  .rv { font-size: 0.86rem; font-weight: 650; color: var(--ink); text-align: right; }
  .rv.bad { color: var(--c-bad-ink); }
  .cover { position: absolute; inset: 1.3rem 0 0 calc(0.3rem + 12rem + 0.45rem); display: grid; place-items: center; background: color-mix(in srgb, var(--surface) 55%, transparent); border-radius: 10px; }
  .cover { align-content: center; gap: 0.4rem; }
  .reveal { font-weight: 650; min-height: 38px; padding: 0 1.2rem; background: var(--surface); box-shadow: var(--shadow-sm); }
  .cover-hint { font-size: 0.78rem; color: var(--soft); }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 26rem) {
    .tabs { flex-wrap: wrap; }
    .axis-row, .row, .foot-row, .ov { grid-template-columns: 6.2rem minmax(0, 1fr) 4.5rem; gap: 0.35rem; }
    .axis-row .axis span:not(:first-child, :last-child) { display: none; }
    .axis-row .axis span:first-child { transform: none; }
    .axis-row .axis span:last-child { transform: translateX(-100%); }
    .cover { inset-inline-start: 6.75rem; }
    .guess-l { white-space: normal; width: max-content; max-width: 8rem; }
  }
</style>
