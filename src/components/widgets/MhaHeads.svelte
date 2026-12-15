<script lang="ts">
  // Multiple heads let "the same token hold several sets of attention weights at once": the 16 query heads of Qwen3-0.6B-Base, showing the weight the last word “小说” (novel) gives each earlier word.
  // The data is real (scripts/attention/attn_export.py). An <|endoftext|> is prepended as the opening token, and many heads put most of their weight on it (a sink).
  // To show whom each head picks within the sentence, every row drops the opening token and renormalizes (same measurement basis as scripts/gqa/gqa_tv2.py on the GQA page); the opening token's share is shown separately in the leftmost column.
  // The reader changes one variable: how many weight sets. “只允许一套” (one set only) averages the 16 heads' full distributions (opening token included) and replaces all 16 rows with that one distribution:
  // the opening-token column becomes the average opening share, and the in-sentence part is likewise renormalized without the opening token. This is not a retrained single-head model;
  // it only shows "how much each head's original allocation would have to change if every head were forced to use the same weights".
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { mhaHeadsText } from '../../i18n/widgets/MhaHeads';
  import Rich from '../common/Rich.svelte';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/MhaHeads.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = mhaHeadsText(locale);
  import data from './attention-data.json';

  const toks: string[] = data.tokens;          // index 0 is the opening token
  const words = toks.slice(1);
  const layers = data.layers;
  const H = 16;
  let one = $state(false);
  let li = $state(2);                          // default: layer 6
  let L = $derived(layers[li]);
  let startShare: number[] = $derived(L.heads.map((r: number[]) => r[0]));
  let own: number[][] = $derived(L.heads.map((r: number[]) => { const s = r.slice(1); const t = s.reduce((a, b) => a + b, 0); return s.map((x) => x / t); }));
  // Average of the full distributions: index 0 is the opening share, the rest are the in-sentence tokens; then renormalize the in-sentence part, matching the per-row measurement basis
  let full = $derived(L.heads[0].map((_: number, j: number) => L.heads.reduce((a: number, r: number[]) => a + r[j], 0) / H));
  let avgStart = $derived(full[0]);
  let avg = $derived(full.slice(1).map((x: number) => x / (1 - full[0])));
  let rows = $derived(one ? own.map(() => avg) : own);
  let starts = $derived(one ? startShare.map(() => avgStart) : startShare);
  const tv = (a: number[], b: number[]) => 0.5 * a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0);
  const argmax = (r: number[]) => r.indexOf(Math.max(...r));
  let tops = $derived(own.map(argmax));
  let distinct = $derived(new Set(tops).size);
  let pairTv = $derived.by(() => { let s = 0, c = 0; for (let i = 0; i < H; i++) for (let j = i + 1; j < H; j++) { s += tv(own[i], own[j]); c++; } return s / c; });
  let lossAvg = $derived(own.reduce((a, r) => a + tv(r, avg), 0) / H);
  let topAvg = $derived(argmax(avg));
  let meanStart = $derived(startShare.reduce((a, b) => a + b, 0) / H);
  const pct0 = (x: number) => Math.round(x * 100);
  let note = $state('');
  function setOne(v: boolean) { if (v !== one) note = 'mode'; one = v; }
  function setLayer(i: number) { if (i !== li) note = 'layer'; li = i; }
</script>

<figure class="figure mh">
  <div class="figure-body">
    <div class="pick">
      <div class="group" role="radiogroup" aria-label={s.modesLabel}>
        <button type="button" class="chip-btn" role="radio" aria-checked={!one} onclick={() => setOne(false)}>{s.modes.many}</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={one} onclick={() => setOne(true)}>{s.modes.one}</button>
      </div>
      <div class="group" role="group" aria-label={s.layersLabel}>
        <span class="lab">{s.layersLead}</span>
        {#each layers as l, i}
          <button type="button" class="ex-btn" aria-pressed={li === i} onclick={() => setLayer(i)}>{s.layer(l.layer + 1)}</button>
        {/each}
      </div>
    </div>

    <div class="heat" role="img" aria-label={s.aria(one)}>
      <div class="hrow hhead">
        <span class="hn"></span>
        <span class="hs">{s.startHead}</span>
        {#each words as t}<span class="ht">{t}</span>{/each}
        <span class="hm">{s.topHead}</span>
      </div>
      {#each rows as r, i}
        {@const mx = Math.max(...r)}
        <div class="hrow">
          <span class="hn num">{s.head(i + 1)}</span>
          <span class="hs num">{pct0(starts[i])}%</span>
          {#each r as p, j}
            <span class="cell" class:peak={p === mx} style="--p: {p}"><span class="cv num" class:light={p > 0.45}>{p >= 0.05 ? pct0(p) : ''}</span></span>
          {/each}
          <span class="hm">{words[argmax(r)]}</span>
        </div>
      {/each}
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{one ? 1 : distinct}<small>{s.distinctUnit}</small></span>
        <span class="k">{s.stats.distinct.k}</span>
        <span class="k2">{s.stats.distinct.k2(one, words[topAvg])}</span>
      </div>
      <div class="stat">
        <span class="v num">{(one ? lossAvg : pairTv).toFixed(2)}</span>
        <span class="k">{s.stats.tv.k(one)}</span>
        <span class="k2">{s.stats.tv.k2}</span>
      </div>
      <p class="state">
        {#if one}
          {note === 'layer' ? s.layerChanged(L.layer + 1) : s.toOne}<Rich parts={s.states.one(pct0(avgStart), lossAvg.toFixed(2))} />
        {:else}
          {note === 'layer' ? s.layerChanged(L.layer + 1) : ''}{s.states.many(distinct, pairTv.toFixed(2))}{meanStart > 0.3 ? s.states.sink(pct0(meanStart)) : ''}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    <Rich parts={s.caption} />
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-direction: column; align-items: center; gap: 0.7rem; }
  .group { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.4rem; }
  .lab { font-size: 0.84rem; color: var(--soft); margin-right: 0.4rem; }
  .ex-btn { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.7rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .ex-btn:active { transform: scale(0.97); }
  .ex-btn:hover { color: var(--ink); background: var(--wash); }
  .ex-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }
  figure :global(i) { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }

  .heat { max-width: 44rem; margin: 1.1rem auto 0; display: flex; flex-direction: column; gap: 2px; }
  .hrow { display: grid; grid-template-columns: 3rem 3.6rem repeat(8, minmax(0, 1fr)) 4.6rem; gap: 2px; align-items: stretch; height: 1.35rem; }
  .hhead { height: auto; margin-bottom: 0.25rem; align-items: end; }
  .ht { font-family: var(--font-serif); font-size: 0.86rem; color: var(--ink); text-align: center; white-space: nowrap; }
  .hn { font-size: 0.72rem; color: var(--soft); align-self: center; }
  .hs { font-size: 0.72rem; color: var(--soft); align-self: center; text-align: right; padding-right: 0.55rem; }
  .hhead .hs, .hhead .hm { font-size: 0.7rem; line-height: 1.3; }
  .hm { font-size: 0.78rem; color: var(--text); align-self: center; padding-left: 0.55rem; font-family: var(--font-serif); white-space: nowrap; }
  .hhead .hm { font-family: var(--font-ui); color: var(--soft); }
  .cell { position: relative; display: grid; place-items: center; border-radius: 3px; background: color-mix(in srgb, var(--fig-ink) calc(var(--p) * 100%), var(--fig-fill)); transition: background-color var(--dur-3) var(--ease-move), box-shadow var(--dur-2) var(--ease-out); }
  .cell.peak { box-shadow: inset 0 0 0 1.5px var(--fig-ink); }
  .cv { font-size: 0.66rem; color: var(--ink); transition: color var(--dur-2) var(--ease-out); }
  .cv.light { color: var(--surface); }
  /* Narrow figures: with the label columns at full width the eight word columns would get 8 px each.
     The rightmost column repeats what the outlined peak cell already shows, so it goes, and the head and
     opening-share columns shrink to their numbers. Every two-character word sits between one-character
     words, so a header slightly wider than its column still clears its neighbours. */
  @container (max-width: 30rem) {
    .hrow { grid-template-columns: 1.8rem 2.3rem repeat(8, minmax(0, 1fr)); }
    .hm { display: none; }
    .hn { font-size: 0.66rem; }
    .hs { font-size: 0.66rem; padding-right: 0.3rem; }
    /* two characters per line, so the header breaks as “开头 / 拿走” */
    .hhead .hs { font-size: 0.62rem; justify-self: end; box-sizing: content-box; width: 2.2em; }
    .ht { font-size: 0.8rem; }
  }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
