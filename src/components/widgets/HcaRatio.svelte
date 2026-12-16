<script lang="ts">
  // HCA: 1M tokens of context, no selection, all compressed entries are attended; only the compression ratio m' changes.
  // Top: a log axis from 1 to 1M, split at m'. The left part is "tokens merged into each entry" and the right part is "entries each layer attends to"; together the two segments always span 1M.
  // Bottom: a zoom on the last 512 tokens. Tokens in the same block are merged into one entry; the rightmost 128 are seen as-is through the window (every V4 layer has one, sliding_window = 128).
  // Same measurement basis as scripts/hca/hca_cost.py: V4-Pro, one layer, one generation step, 128 heads × (512 + 512) multiply-adds per entry; cache in BF16.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { hcaRatioText } from '../../i18n/widgets/HcaRatio';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/HcaRatio.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = hcaRatioText(locale);
  import { fmtBytes } from '../../data/kv';
  const T = 1048576, W = 128, MAIN = 128 * (512 + 512);
  const ms = [1, 4, 16, 128, 1024, 8192];
  let mi = $state(1);
  let m = $derived(ms[mi]);
  let dragging = $state(false);
  let entries = $derived(m === 1 ? T : T / m + W);
  let step = $derived(entries * MAIN);
  const full = T * MAIN;
  let cache = $derived(entries * 512 * 2);
  const fb = (b: number) => { const f = fmtBytes(b); return `${f.v} ${f.unit}`; };
  const fmtN = s.count;
  const n0 = (n: number) => n.toLocaleString('en-US');
  const mLabel = (v: number) => (v >= 1024 ? `${v / 1024}K` : `${v}`);

  // Geometry of the two drawings. Wide: the article column. Narrow: phones, where the two segment labels go above the bar
  // (inside it they would not fit) with a swatch each.
  type Geo = { cls: string; W: number; X0: number; X1: number; narrow: boolean };
  const WIDE: Geo = { cls: 'wide', W: 700, X0: 20, X1: 680, narrow: false };
  const NARROW: Geo = { cls: 'narrow', W: 300, X0: 8, X1: 288, narrow: true };
  // log axis
  const L20 = 20;
  const ax = (g: Geo, v: number) => g.X0 + (Math.log2(v) / L20) * (g.X1 - g.X0);
  const axTicks = [1, 4, 16, 128, 1024, 8192, 65536, 1048576];
  const axLabel = (v: number) => (v >= 1048576 ? '1M' : v >= 1024 ? `${v / 1024}K` : `${v}`);
  // zoom on the last 512 tokens
  const Z = 512, ZY = 4, ZH = 26;
  const zx = (g: Geo, i: number) => g.X0 + (i / Z) * (g.X1 - g.X0);
  let blocks = $derived(m === 1 ? [] : m >= Z ? [[0, Z]] : Array.from({ length: Z / m }, (_, b) => [b * m, (b + 1) * m]));
  const winL = Z - W;
</script>

{#snippet barPanel(g: Geo)}
  {@const by = g.narrow ? 20 : 4}
  <svg viewBox="0 0 {g.W} {by + 42}" class="map {g.cls}" role="img" aria-label={s.barLabel(m, entries)}>
    <rect x={g.X0} y={by} width={ax(g, m) - g.X0} height="22" class="seg left" style="width: {ax(g, m) - g.X0}px" />
    <rect x={ax(g, m)} y={by} width={g.X1 - ax(g, m)} height="22" class="seg right" class:bad={mi <= 1} style="x: {ax(g, m)}px; width: {g.X1 - ax(g, m)}px" />
    <rect x={ax(g, m) - 0.75} y={by - 4} width="1.5" height="30" class="div" style="x: {ax(g, m) - 0.75}px" />
    {#each axTicks as v}
      <line x1={ax(g, v)} x2={ax(g, v)} y1={by + 22} y2={by + 26} class="tk" />
      <text x={ax(g, v)} y={by + 38} class="tl">{axLabel(v)}</text>
    {/each}
    {#if g.narrow}
      <rect x={g.X0} y="3" width="9" height="9" rx="1.5" class="seg left" />
      <text x={g.X0 + 13} y="11.5" class="sk">{s.perEntry(n0(m))}</text>
      <text x={g.X1 - 13} y="11.5" class="sk end">{s.entries(n0(T / m))}</text>
      <rect x={g.X1 - 9} y="3" width="9" height="9" rx="1.5" class="seg right" class:bad={mi <= 1} />
    {:else}
      <text x={g.X0 + 4} y={by + 15} class="sl" style="opacity: {mi >= 2 ? 1 : 0}">{s.perEntry(n0(m))}</text>
      <text x={g.X1 - 4} y={by + 15} class="sr" style="opacity: {mi <= 4 ? 1 : 0}">{s.entries(n0(T / m))}</text>
    {/if}
  </svg>
{/snippet}

{#snippet zoomPanel(g: Geo)}
  <svg viewBox="0 0 {g.W} {ZY + ZH + 24}" class="map zoom {g.cls}" aria-hidden="true">
    {#if m === 1}
      {#each Array(64) as _, j}<rect x={zx(g, j * 8) + 0.3} y={ZY} width={zx(g, 8) - g.X0 - 0.6} height={ZH} class="blk" />{/each}
    {:else}
      {#each blocks as [a, z], j (`${m}-${j}`)}
        <rect x={zx(g, a) + 0.6} y={ZY} width={Math.max(0.8, zx(g, z) - zx(g, a) - 1.2)} height={ZH} rx="2" class="blk" class:alt={j % 2 === 1} />
      {/each}
    {/if}
    <rect x={zx(g, winL)} y={ZY - 4} width={zx(g, Z) - zx(g, winL)} height={ZH + 8} rx="4" class="win" />
    <text x={(zx(g, winL) + zx(g, Z)) / 2} y={ZY + ZH + 19} class="tl">{s.window}</text>
  </svg>
{/snippet}

<figure class="figure hca" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="hca-m">{s.ratio} <i>m′</i></label>
      <div class="track-wrap">
        <input id="hca-m" type="range" min="0" max={ms.length - 1} step="1" bind:value={mi} aria-valuetext={s.ratioValue(m)}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each ms as v, i}
            <span class:on={i === mi} style="left: {(i / (ms.length - 1)) * 100}%">{mLabel(v)}{#if v === 1 || v === 128}<small class="tick-note">{v === 1 ? s.none : s.tickV4}</small>{/if}</span>
          {/each}
        </div>
      </div>
      <output class="num" for="hca-m">{m === 1 ? s.none : `${n0(m)} → 1`}</output>
    </div>

    <!-- Two panels, each drawn twice from the same values: wide, and narrow for phones (shown at about 0.9×; the wide one
         is 700 units, so on a phone its text shrank to about 4 px). Panel titles and the zoom caption are HTML. -->
    <p class="hd">{s.barTitle}</p>
    {@render barPanel(WIDE)}
    {@render barPanel(NARROW)}
    <p class="hd">{s.zoomTitle}</p>
    {@render zoomPanel(WIDE)}
    {@render zoomPanel(NARROW)}
    <p class="cap">{s.zoomCap(m, Z, n0(m))}</p>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={mi <= 1}>{n0(entries)}</span>
        <span class="k">{s.stats.entries.k}</span>
        <span class="k2">{s.stats.entries.k2(m, n0(T / m))}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={mi <= 1}>{fmtN(step)}</span>
        <span class="k">{s.stats.step.k((step / full * 100).toFixed(step / full < 0.01 ? 2 : 1))}</span>
        <span class="k2">{s.stats.step.k2}</span>
      </div>
      <div class="stat">
        <span class="v num">{fb(cache)}</span>
        <span class="k">{s.stats.cache.k}</span>
        <span class="k2">{s.stats.cache.k2}</span>
      </div>
      <p class="state">
        {#if m === 1}
          {s.states.none(fmtN(step))}
        {:else if m <= 16}
          {s.states.light(m, n0(T / m))}
        {:else if m === 128}
          {s.states.v4(n0(T / m))}
        {:else}
          {s.states.heavy(n0(T / m), n0(m))}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .slider { max-width: 42rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 5.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }
  .slider output { font-size: 1.1rem; font-weight: 650; color: var(--ink); text-align: right; white-space: nowrap; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .map { display: block; width: 100%; max-width: 46rem; margin: 0.3rem auto 0; height: auto; overflow: visible; }
  .map.narrow { display: none; }
  .hd, .cap { max-width: 46rem; margin: 1rem auto 0; font-family: var(--font-ui); font-size: 0.76rem; line-height: 1.45; color: var(--fig-text); }
  .cap { margin-top: 0.2rem; }
  /* Drawing units: the wide drawing is shown at 0.85–0.95×, so 11.5–12 units stay at about 10 px */
  .tl { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); text-anchor: middle; font-variant-numeric: tabular-nums; }
  .sl, .sr { font-family: var(--font-ui); font-size: 12px; transition: opacity var(--dur-2) var(--ease-out); }
  .sk { font-family: var(--font-ui); font-size: 12px; fill: var(--ink); font-variant-numeric: tabular-nums; }
  .sk.end { text-anchor: end; }
  @container (max-width: 34rem) {
    .map.wide { display: none; }
    .map.narrow { display: block; max-width: 19rem; }
    .narrow .tl { font-size: 12px; }
  }
  .sl { fill: var(--ink); }
  .sr { fill: var(--surface); text-anchor: end; }
  .seg { transition: x var(--dur-3) var(--ease-move), width var(--dur-3) var(--ease-move), fill var(--dur-2) var(--ease-out); }
  .seg.left { fill: color-mix(in srgb, var(--fig-ink) 18%, var(--surface)); }
  .seg.right { fill: color-mix(in srgb, var(--fig-ink) 70%, var(--surface)); }
  .seg.right.bad { fill: color-mix(in srgb, var(--c-bad) 55%, var(--surface)); }
  .div { fill: var(--ink); transition: x var(--dur-3) var(--ease-move); }
  .tk { stroke: var(--fig-line); }
  .hca.dragging .seg, .hca.dragging .div { transition-duration: 0ms; }
  .blk { fill: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); animation: hca-fade var(--dur-2) var(--ease-out); }
  @keyframes hca-fade { from { opacity: 0; } to { opacity: 1; } }
  .blk.alt { fill: color-mix(in srgb, var(--fig-ink) 50%, var(--surface)); }
  .win { fill: none; stroke: var(--fig-ink); stroke-width: 1.3; stroke-dasharray: 3 2; }

  .readout { max-width: 46rem; margin: 1.1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: clamp(1.2rem, 5cqi, 2.1rem); font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  /* With compression off the first readout has seven digits plus separators. */
  @container (width < 25rem) {
    .readout { grid-template-columns: minmax(0, 1fr); }
    .stat { display: grid; grid-template-columns: 6.75rem minmax(0, 1fr); gap: 0 .625rem; border-top: 1px solid var(--hair); padding-top: var(--space-2); }
    .stat .v { grid-row: span 2; align-self: center; white-space: nowrap; }
    .stat .k, .stat .k2 { margin-top: 0; min-height: 0; }
  }
</style>
