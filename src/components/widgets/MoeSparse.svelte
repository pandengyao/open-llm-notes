<script lang="ts">
  // Why MoE is sparse: the same FFN parameter count either as one widened dense FFN, or split into N experts with each token using only 8 (plus 1 shared expert).
  // Only one variable changes: the number of routed experts per layer, N. Expert size, experts chosen per token, and layer count are fixed to DeepSeek-V3's.
  // Sources: DeepSeek-V3's config.json (hidden_size 7168, moe_intermediate_size 2048, num_experts_per_tok 8,
  //   n_shared_experts 1, num_hidden_layers 61, first_k_dense_replace 3, hence 58 MoE layers). V3 actually uses N = 256.
  // Dense baseline: one SwiGLU FFN with as many parameters as N + 1 experts (intermediate size (N + 1) × 2048), all of it used by every token.
  // Compute counts only the multiply-adds of the FFN matmuls (one multiply-add per parameter); MoE also adds the router's N × 7168.
  // Attention, communication and load imbalance are not counted; they are discussed separately. Same formulas as scripts/moe/moe_params.py.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { moeSparseText } from '../../i18n/widgets/MoeSparse';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/MoeSparse.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = moeSparseText(locale);
  const D = 7168, FF = 2048, K = 8, SH = 1, LAYERS = 58;
  const EXPERT = 3 * D * FF; // 44,040,192
  const stops = [8, 16, 32, 64, 128, 256, 512];
  let si = $state(5);
  let prevSi = $state(5);
  let dragging = $state(false);
  let N = $derived(stops[si]);
  function setSi(v: number) { if (v === si) return; prevSi = si; si = v; }

  const calc = (n: number) => {
    const params = (n + SH) * EXPERT;          // parameters of one FFN layer
    const dense = params;                       // dense: one multiply-add per parameter per token
    const router = n * D;
    const moe = (K + SH) * EXPERT + router;     // MoE: only the 8 routed experts + 1 shared expert, plus the router
    return { params, dense, moe, router, total: params * LAYERS };
  };
  let cur = $derived(calc(N));
  let prev = $derived(calc(stops[prevSi]));

  // The 8 selected experts: fixed-seed pseudo-random, for drawing only (the real choice is made by the router from the input)
  function rng(s0: number) { let s = s0; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  let picked = $derived.by(() => {
    const r = rng(7 + N), set = new Set<number>();
    while (set.size < Math.min(K, N)) set.add(Math.floor(r() * N));
    return set;
  });

  // Each panel is 32 columns × 17 rows = 544 cells, enough for the largest setting of 512 routed experts plus 1 shared expert (513 cells);
  // cells are always present and those beyond N + 1 are transparent, so changing N only fades cells in and out without moving them
  const COLS = 32, ROWS = 17, CELL = 8, GAP = 2, P = CELL + GAP;
  const W = COLS * P - GAP, Hh = ROWS * P - GAP;
  const cells = Array.from({ length: COLS * ROWS }, (_, i) => i);
  if (cells.length < stops[stops.length - 1] + SH) throw new Error('MoeSparse: not enough cells to draw the largest expert setting');
  const cx = (i: number) => (i % COLS) * P, cy = (i: number) => Math.floor(i / COLS) * P;

  const G = (x: number) => (x / 1e9 >= 10 ? (x / 1e9).toFixed(1) : (x / 1e9).toFixed(2));
  const M = (x: number) => (x / 1e6).toFixed(x < 1e7 ? 2 : 0);
  const B = (x: number) => (x / 1e9 >= 100 ? Math.round(x / 1e9).toLocaleString('en-US') : (x / 1e9).toFixed(1));
  let ratio = $derived(cur.dense / cur.moe);
</script>

<figure class="figure msp" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="msp-n">{s.experts}</label>
      <div class="track-wrap">
        <input id="msp-n" type="range" min="0" max={stops.length - 1} step="1" value={si} aria-valuetext={s.expertsValue(N)}
          oninput={(e) => setSi(+(e.currentTarget as HTMLInputElement).value)}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each stops as v, i}
            <span class:on={i === si} style="left: {(i / (stops.length - 1)) * 100}%">{v}{#if v === 256}<small class="tick-note">{s.tickV3}</small>{/if}</span>
          {/each}
        </div>
      </div>
      <output class="num" for="msp-n">{N}<small>{s.unit}</small></output>
    </div>

    <div class="panels">
      <div class="panel">
        <p class="ph">{s.dense.title}<span>{s.dense.sub}</span></p>
        <svg viewBox="-1 -1 {W + 2} {Hh + 2}" role="img" aria-label={s.dense.label(N + 1)}>
          {#each cells as i}
            <rect x={cx(i)} y={cy(i)} width={CELL} height={CELL} rx="1.5" class="c on" style="opacity: {i < N + SH ? 0.85 : 0}" />
          {/each}
        </svg>
      </div>
      <div class="panel">
        <p class="ph">MoE<span>{s.moe.sub(N)}</span></p>
        <svg viewBox="-1 -1 {W + 2} {Hh + 2}" role="img" aria-label={s.moe.label(N)}>
          {#each cells as i}
            {#if i === 0}
              <rect x={cx(i)} y={cy(i)} width={CELL} height={CELL} rx="1.5" class="c on shared" />
            {:else}
              <rect x={cx(i)} y={cy(i)} width={CELL} height={CELL} rx="1.5" class="c" class:on={picked.has(i - 1)} style="opacity: {i - 1 < N ? (picked.has(i - 1) ? 0.85 : 1) : 0}" />
            {/if}
          {/each}
        </svg>
      </div>
    </div>
    <p class="legend"><i class="sw on"></i>{s.legend.on}<i class="sw off"></i>{s.legend.off}<i class="sw sh"></i>{s.legend.shared}<span>{s.legend.cell}</span></p>

    <div class="readout">
      <div class="stat">
        <span class="v num">{B(cur.total)}<small>B</small></span>
        <span class="k">{s.stats.params.k}</span>
        <span class="k2">{si !== prevSi ? `${B(prev.total)}B → ${B(cur.total)}B` : s.stats.params.k2}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={ratio > 2}>{G(cur.dense)}<small>G</small></span>
        <span class="k">{s.stats.dense.k}</span>
        <span class="k2">{s.stats.dense.k2}</span>
      </div>
      <div class="stat">
        <span class="v num">{M(cur.moe)}<small>M</small></span>
        <span class="k">{s.stats.moe.k}</span>
        <span class="k2">{s.stats.moe.k2(M(cur.router))}</span>
      </div>
      <p class="state">
        {#if si === prevSi}
          {s.states.v3(G(cur.dense), M(cur.moe), ratio.toFixed(0))}
        {:else}
          {s.states.changed(stops[prevSi], N, B(prev.total), B(cur.total), G(cur.dense), M(prev.router), M(cur.router), ratio.toFixed(ratio < 10 ? 1 : 0))}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .slider { max-width: 44rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 4rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .slider output small { font-size: 0.8rem; font-weight: 500; color: var(--soft); }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .ticks span.on { color: var(--ink); }

  .panels { max-width: 44rem; margin: 1rem auto 0; display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; }
  .ph { margin: 0 0 0.5rem; font-size: 0.86rem; color: var(--ink); display: flex; flex-direction: column; }
  .ph span { font-size: 0.74rem; color: var(--soft); min-height: 1.5em; }
  .panel svg { width: 100%; display: block; }
  .c { fill: var(--fig-fill); stroke: var(--fig-line); stroke-width: 0.6; transition: opacity var(--dur-2) var(--ease-out), fill var(--dur-2) var(--ease-out); }
  .c.on { fill: var(--fig-ink); stroke: none; }
  .c.shared { fill: var(--surface); stroke: var(--fig-ink); stroke-width: 1.6; }
  .msp.dragging .c { transition-duration: 0ms; }
  .legend { max-width: 44rem; margin: 0.7rem auto 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.5rem; font-size: 0.74rem; color: var(--soft); }
  .legend span { margin-left: auto; }
  .sw { display: inline-block; width: 0.6rem; height: 0.6rem; border-radius: 2px; margin-left: 0.4rem; }
  .sw:first-child { margin-left: 0; }
  .sw.on { background: var(--fig-ink); opacity: 0.85; }
  .sw.off { background: var(--fig-fill); box-shadow: inset 0 0 0 1px var(--fig-line); }
  .sw.sh { background: var(--surface); box-shadow: inset 0 0 0 1.5px var(--fig-ink); }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
