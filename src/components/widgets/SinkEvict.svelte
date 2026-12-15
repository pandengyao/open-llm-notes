<script lang="ts">
  // What happens when the opening tokens are pushed out of the window: measured on Qwen3-0.6B-Base on WikiText-2 (scripts/attention/sink_window_ppl.py, attn_export.py).
  // The reader changes one variable: which tokens stay in the cache. Bars show how far each layer's output deviates from the full-context run (“全部前文”), as relative L2 error;
  // the row of small gray blocks on top is the weight each layer gives the first token under full attention (averaged over heads and positions from 8 on, first 512 tokens).
  // Control: at every step, recompute from scratch using only the last W tokens (scripts/attention/sink_recompute_ppl.py); the window's first token is then the "start", so no sink is missing, only content outside the window.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { sinkEvictText } from '../../i18n/widgets/SinkEvict';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/SinkEvict.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = sinkEvictText(locale);
  import win from './sink-window.json';
  import att from './attention-data.json';

  const runs = win.runs;
  const NL = 28;
  const share: number[] = att.stats.map((s: any) => s.sink0);
  const maxDev = Math.max(...runs.flatMap((r: any) => r.dev));
  const maxShare = Math.max(...share);
  const W = win.window;
  // options: full context, 0+W, 1+(W-1), 4+(W-4)
  const opts = [
    runs.find((r: any) => r.sinks === null)!,
    runs.find((r: any) => r.sinks === 0)!,
    runs.find((r: any) => r.sinks === 1)!,
    runs.find((r: any) => r.sinks === 4)!,
  ];
  let oi = $state(1);
  let cur = $derived(opts[oi]);
  const labelOf = (r: any) => s.setting(r.sinks, r.window);
  let full = opts[0].ppl;
  const re = win.recompute;
  let avgDev = $derived(cur.dev.reduce((a: number, b: number) => a + b, 0) / NL);
  function setI(i: number) { oi = i; }
  const fmt = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: x >= 100 ? 0 : x >= 10 ? 1 : 2 });
  const pct0 = (x: number) => Math.round(x * 100);
</script>

<figure class="figure ev">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label={s.pickLabel}>
      {#each opts as o, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={oi === i} onclick={() => setI(i)}>{labelOf(o)}</button>
      {/each}
    </div>

    <div class="chartwrap" role="img" aria-label={s.aria(labelOf(cur))}>
      <div class="rowlab top">{s.shareRow}</div>
      <div class="cols share">
        {#each share as sh, i}
          <span class="sh" style="--s: {sh / maxShare}" title={s.layerValue(i + 1, String(pct0(sh)))}></span>
        {/each}
      </div>
      <div class="rowlab">{s.devRow}</div>
      <div class="cols dev">
        {#each cur.dev as d, i}
          <div class="dcol" title={s.layerValue(i + 1, (d * 100).toFixed(1))}>
            <div class="dbar" class:bad={cur.ppl > full * 3} style="height: {Math.max((d / maxDev) * 100, 0.8)}%"></div>
          </div>
        {/each}
      </div>
      <div class="xlab"><span>{s.layer(1)}</span><span>{s.layer(14)}</span><span>{s.layer(28)}</span></div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={cur.ppl > full * 3}>{fmt(cur.ppl)}</span>
        <span class="k">{s.stats.ppl.k(win.start)}</span>
        <span class="k2">{s.stats.ppl.k2(fmt(full), re.window, fmt(re.ppl))}</span>
      </div>
      <div class="stat">
        <span class="v num">{(avgDev * 100).toFixed(1)}<small>%</small></span>
        <span class="k">{s.stats.dev.k}</span>
        <span class="k2">{s.stats.dev.k2}</span>
      </div>
      <p class="state">
        {#if cur.sinks === null}
          {s.states.full(pct0(share.reduce((a, b) => a + b, 0) / NL))}
        {:else if cur.sinks === 0}
          {s.states.window(cur.window, fmt(full), fmt(cur.ppl))}
        {:else}
          {s.states.sinks(cur.window, cur.sinks, fmt(cur.ppl), re.window, fmt(re.ppl), fmt(full))}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    {s.caption(win.tokens, W, win.start)}
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .chartwrap { max-width: 44rem; margin: 1.1rem auto 0; }
  .rowlab { font-size: 0.74rem; color: var(--soft); margin: 0 0 0.3rem; }
  .rowlab.top { margin-bottom: 0.3rem; }
  .cols { display: grid; grid-template-columns: repeat(28, minmax(0, 1fr)); gap: 3px; }
  .cols.share { height: 2rem; align-items: end; margin-bottom: 0.9rem; }
  .sh { display: block; height: calc(100% * var(--s)); min-height: 2px; background: var(--fig-soft); border-radius: 1px 1px 0 0; opacity: 0.7; }
  .cols.dev { height: 8.5rem; align-items: end; border-bottom: 1px solid var(--fig-line); }
  .dcol { height: 100%; display: flex; align-items: flex-end; }
  .dbar { width: 100%; background: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); border-radius: 3px 3px 0 0; transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .dbar.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .xlab { display: flex; justify-content: space-between; font-size: 0.7rem; color: var(--soft); margin-top: 0.3rem; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: 1.1em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
