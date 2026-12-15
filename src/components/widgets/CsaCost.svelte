<script lang="ts">
  // CSA: DSA and CSA both "pick a subset to compute on"; compare what each pays in "compute per generation step" and "storage per layer". Only one variable changes: context length.
  // - DSA: DeepSeek-V3.2. Every token is stored; the indexer scores every token and picks 2048 for attention (same measurement basis as scripts/dsa/dsa_cost.py).
  // - Compression only: V4-Pro dimensions, every 4 tokens compressed into 1 entry, no selection; all compressed entries plus the window go into attention.
  // - CSA: DeepSeek-V4-Pro. Every 4 tokens compressed into 1 entry; the indexer scores each entry and picks 1024, plus a window of the last 128 tokens.
  // Numbers use the same formulas as scripts/csa/csa_cost.py: one layer, one generation step, counting only the multiply-adds that depend on context length; cache in BF16, one sequence, one layer.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { csaCostText } from '../../i18n/widgets/CsaCost';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/CsaCost.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = csaCostText(locale);
  import { fmtBytes } from '../../data/kv';
  const IDX = 64 * 128 + 64, V32_MAIN = 128 * (576 + 512), V32_FIXED = 128 * 128 * 512 * 2, V4_MAIN = 128 * (512 + 512), W = 128;
  const lens = [8192, 32768, 131072, 262144, 524288, 1048576];
  const lenLabel = (n: number) => (n >= 1048576 ? `${n / 1048576}M` : `${n / 1024}K`);
  let li = $state(5);
  let T = $derived(lens[li]);
  let dragging = $state(false);

  type Cost = { scored: number; attend: number; idx: number; att: number; cache: number };
  type Row = { id: string; label: string; sub: string; perEntry: string; f: (t: number) => Cost };
  const rows: Row[] = [
    { id: 'dsa', ...s.rows.dsa, f: (t) => ({ scored: t, attend: Math.min(2048, t), idx: t * IDX, att: Math.min(2048, t) * V32_MAIN + V32_FIXED, cache: t * (576 + 128) * 2 }) },
    { id: 'comp', ...s.rows.comp, f: (t) => { const n = Math.floor(t / 4) + Math.min(t, W); return { scored: 0, attend: n, idx: 0, att: n * V4_MAIN, cache: n * 512 * 2 }; } },
    { id: 'csa', ...s.rows.csa, f: (t) => { const n = Math.floor(t / 4); const a = Math.min(1024, n) + Math.min(t, W); return { scored: n, attend: a, idx: n * IDX, att: a * V4_MAIN, cache: (n * (512 + 128) + Math.min(t, W) * 512) * 2 }; } },
  ];
  let pick = $state('dsa');
  let cs = $derived(rows.map((r) => r.f(T)));
  const tot = (c: Cost) => c.idx + c.att;
  let maxStep = $derived(Math.max(...cs.map(tot)));
  let maxCache = $derived(Math.max(...cs.map((c) => c.cache)));
  let minStep = $derived(Math.min(...cs.map(tot)));
  let minCache = $derived(Math.min(...cs.map((c) => c.cache)));
  // Which term is this row's weak spot: more than 3× the smallest of the three rows
  const badStep = (c: Cost) => tot(c) > minStep * 3;
  const badCache = (c: Cost) => c.cache > minCache * 3;
  const pct = (a: number, b: number) => (a / b) * 100;

  const fmtN = s.count;
  const fb = (b: number) => { const f = fmtBytes(b); return `${f.v} ${f.unit}`; };
  const n0 = (n: number) => n.toLocaleString('en-US');
  let dsa = $derived(cs[0]);
  let comp = $derived(cs[1]);
  let csa = $derived(cs[2]);
  let stepRatio = $derived(pct(tot(csa), tot(dsa)));
  let idxShare = $derived(pct(csa.idx, tot(csa)));
  let dsaIdxShare = $derived(pct(dsa.idx, tot(dsa)));
  let cacheRatio = $derived(pct(csa.cache, dsa.cache));
  const r0 = (x: number) => (x >= 10 ? Math.round(x) : x.toFixed(1));
</script>

<figure class="figure csa" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="csa-len">{s.length}</label>
      <div class="track-wrap">
        <input id="csa-len" type="range" min="0" max={lens.length - 1} step="1" bind:value={li} aria-valuetext={s.lengthValue(T)}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each lens as v, i}<span class:on={i === li} style="left: {(i / (lens.length - 1)) * 100}%">{lenLabel(v)}</span>{/each}
        </div>
      </div>
      <output class="num" for="csa-len">{n0(T)}</output>
    </div>

    <div class="table" role="radiogroup" aria-label={s.tableLabel}>
      <div class="head" aria-hidden="true"><span></span><span>{s.heads[0]}</span><span>{s.heads[1]}</span></div>
      {#each rows as r, i (r.id)}
        {@const c = cs[i]}
        <button type="button" class="row" role="radio" aria-checked={pick === r.id} onclick={() => (pick = r.id)}>
          <span class="rl"><span class="name">{r.label}</span><span class="sub">{r.sub}</span></span>
          <span class="cell">
            <span class="lane" class:bad={badStep(c)}>
              <span class="bar idx" style="width: {pct(c.idx, maxStep)}%"></span>
              <span class="bar att" style="left: {pct(c.idx, maxStep)}%; width: {pct(c.att, maxStep)}%"></span>
            </span>
            <span class="val num" class:bad-t={badStep(c)}>{fmtN(tot(c))}</span>
            <span class="note">{s.note(n0(c.scored), n0(c.attend))}</span>
          </span>
          <span class="cell">
            <span class="lane" class:bad={badCache(c)}><span class="bar att" style="width: {pct(c.cache, maxCache)}%"></span></span>
            <span class="val num" class:bad-t={badCache(c)}>{fb(c.cache)}</span>
            <span class="note">{r.perEntry}</span>
          </span>
        </button>
      {/each}
      <div class="foot" aria-hidden="true">
        <span></span>
        <span class="lg"><i class="sw idx"></i>{s.legend.idx}<i class="sw att"></i>{s.legend.att}<em>{s.legend.step(fmtN(maxStep))}</em></span>
        <span class="lg"><em>{s.legend.cache(fb(maxCache))}</em></span>
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{r0(stepRatio)}<small>%</small></span>
        <span class="k">{s.stats.step.k}</span>
        <span class="k2">{s.stats.step.k2}</span>
      </div>
      <div class="stat">
        <span class="v num">{r0(idxShare)}<small>%</small></span>
        <span class="k">{s.stats.idx.k}</span>
        <span class="k2">{s.stats.idx.k2}</span>
      </div>
      <div class="stat">
        <span class="v num">{r0(cacheRatio)}<small>%</small></span>
        <span class="k">{s.stats.cache.k}</span>
        <span class="k2">{s.stats.cache.k2}</span>
      </div>
      <p class="state">
        {#if pick === 'dsa'}
          {s.states.dsa(lenLabel(T), fmtN(dsa.idx), r0(dsaIdxShare), dsaIdxShare >= 50, T > 163840)}
        {:else if pick === 'comp'}
          {s.states.comp(n0(comp.attend), r0(tot(comp) / tot(csa)))}
        {:else}
          {s.states.csa(n0(csa.scored), r0(stepRatio), r0(cacheRatio), r0(idxShare), idxShare >= 50)}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .slider { max-width: 40rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 6rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .table { max-width: 47rem; margin: 1.2rem auto 0; }
  .head, .row, .foot { display: grid; grid-template-columns: 12rem 1fr 1fr; gap: 1.2rem; padding: 0 0.5rem; align-items: center; }
  .head span { font-size: 0.76rem; color: var(--soft); }
  .foot { margin-top: 0.35rem; align-items: start; }
  .lg { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2rem 0.4rem; font-size: 0.7rem; color: var(--soft); }
  .lg em { font-style: normal; flex-basis: 100%; }
  .sw { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-left: 0.3rem; }
  .sw:first-child { margin-left: 0; }
  .sw.idx { background: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); }
  .sw.att { background: color-mix(in srgb, var(--fig-ink) 75%, var(--surface)); }
  .row { width: 100%; min-height: 3.6rem; margin-top: 0.25rem; padding-top: 0.35rem; padding-bottom: 0.35rem; border: none; border-radius: var(--r-sm); background: none; font: inherit; text-align: left; cursor: pointer; color: inherit; transition: background-color var(--dur-1) var(--ease-out), box-shadow var(--dur-1) var(--ease-out); }
  .row:hover { background: var(--wash); }
  .row[aria-checked='true'] { box-shadow: inset 3px 0 0 var(--fig-ink), inset 0 0 0 1px var(--line); background: var(--wash); }
  .rl { display: flex; flex-direction: column; }
  .name { font-size: 0.9rem; color: var(--ink); }
  .sub { font-size: 0.74rem; color: var(--soft); line-height: 1.45; }
  .cell { display: grid; grid-template-columns: 1fr 4.6rem; column-gap: 0.5rem; row-gap: 0.15rem; align-items: center; }
  .note { grid-column: 1 / -1; font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .lane { position: relative; height: 14px; border-radius: 3px; background: var(--fig-fill); overflow: hidden; }
  .lane.bad .bar { box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .bar { position: absolute; top: 0; left: 0; height: 100%; transition: width var(--dur-3) var(--ease-move), left var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .bar.idx { background: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); }
  .bar.att { background: color-mix(in srgb, var(--fig-ink) 75%, var(--surface)); }
  .lane.bad .bar.idx { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); }
  .lane.bad .bar.att { background: color-mix(in srgb, var(--c-bad) 45%, var(--surface)); }
  .csa.dragging .bar { transition-duration: 0ms; }
  .val { font-size: 0.82rem; color: var(--ink); text-align: right; white-space: nowrap; }
  .bad-t { color: var(--c-bad-ink); }

  .readout { max-width: 47rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 34rem) {
    .head, .row, .foot { grid-template-columns: minmax(4.9rem, 1fr) minmax(0, 1fr) minmax(0, 1fr); gap: 0.45rem; }
    .cell { grid-template-columns: minmax(0, 1fr); gap: 0.2rem; }
    .val, .note { text-align: left; white-space: normal; }
  }
</style>
