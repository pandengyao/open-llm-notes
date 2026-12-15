<script lang="ts">
  // Expert parallelism: DeepSeek-V3's 256 routed experts (8 chosen per token) spread over G GPUs; drag G.
  // Only one variable changes: the GPU count G. 256 experts, 8 chosen per token, and hidden size 7168 all stay fixed.
  // Sources: DeepSeek-V3's config.json (hidden_size 7168, moe_intermediate_size 2048, n_routed_experts 256,
  //   num_experts_per_tok 8, first_k_dense_replace 3, num_hidden_layers 61, hence 58 MoE layers; weights in FP8);
  //   for the deployment see the DeepSeek-V3 technical report (arXiv 2412.19437) §3.4.2: decoding uses 320 GPUs, one expert per GPU.
  // Illustrative assumptions: the router picks 8 of the 256 experts uniformly at random; experts are split onto GPUs in contiguous ranges of expert index; a token sent to several experts on the same GPU is sent only once;
  //   each target GPU receives one FP8 copy of the token's hidden vector (7168 bytes) and returns one BF16 vector (14336 bytes).
  // The computation matches scripts/expert-parallel/ep_traffic.py.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { epFanoutText } from '../../i18n/widgets/EpFanout';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/EpFanout.ts
  }
  let { locale = 'zh' }: Props = $props();
  const tx = epFanoutText(locale);
  import { appear } from '../../lib/motion';
  const E = 256, K = 8, H = 7168, FF = 2048, LAYERS = 58;
  const EXPERT_PARAMS = 3 * H * FF;
  const stops = [1, 2, 4, 8, 16, 32, 64, 128, 256];
  let si = $state(5);
  let prevSi = $state(5);
  let dragging = $state(false);
  let token = $state(0);
  let G = $derived(stops[si]);
  const calc = (g: number) => {
    const m = E / g;
    let q = 1;                                   // probability that a given GPU holds none of the selected experts
    for (let j = 0; j < K; j++) q *= Math.max(0, E - m - j) / (E - j);
    const remote = (g - 1) * (1 - q);
    const kib = (remote * (H * 1 + H * 2)) / 1024; // FP8 out + BF16 back
    const gb = (m * LAYERS * EXPERT_PARAMS) / 1e9; // FP8: 1 byte per parameter
    return { m, remote, kib, gb };
  };
  let cur = $derived(calc(G));
  let prev = $derived(calc(stops[prevSi]));
  function setSi(v: number) { if (v === si) return; prevSi = si; si = v; }

  // The 8 experts chosen by an example token (fixed seed; the “换一个 token” (new token) button draws another set)
  function rng(s0: number) { let s = s0; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  let chosen = $derived.by(() => {
    const r = rng(2024 + 977 * token);
    const set = new Set<number>();
    while (set.size < K) set.add(Math.floor(r() * E));
    return [...set].sort((a, b) => a - b);
  });
  let hitGpus = $derived(new Set(chosen.map((e) => Math.floor(e / cur.m))));
  let exRemote = $derived(hitGpus.size);

  // canvas: 16 × 16 expert cells
  // Two drawings. Wide: notes left and right of the grid (640 units, shown at about 1×). Narrow, for phones: the grid
  // alone across the width with the notes above and below it (264 units, shown at about 1×); in the wide drawing the
  // notes shrank to about 5 px there. Positions below are relative to the grid's top-left corner (GX, GY).
  const CP = 16;
  type Geo = { cls: string; narrow: boolean; VW: number; VH: number; GX: number; GY: number };
  const WIDE: Geo = { cls: 'wide', narrow: false, VW: 640, VH: 8 + CP * CP + 4, GX: 190, GY: 8 };
  const NARROW: Geo = { cls: 'narrow', narrow: true, VW: 264, VH: 384, GX: 4, GY: 40 };
  const ex = (e: number) => (e % CP) * CP;
  const ey = (e: number) => Math.floor(e / CP) * CP;
  let blocks = $derived(Array.from({ length: G }, (_, g) => {
    const m = cur.m, s = g * m;
    if (m >= CP) return { g, x: 0, y: (s / CP) * CP, w: CP * CP, h: (m / CP) * CP };
    return { g, x: (s % CP) * CP, y: Math.floor(s / CP) * CP, w: m * CP, h: CP };
  }));
  const f1 = (x: number) => x.toFixed(1);
  const f2 = (x: number) => x.toFixed(2);
  let tooBig = $derived(cur.gb > 80);
</script>

{#snippet grid(g: Geo)}
  <svg viewBox="0 0 {g.VW} {g.VH}" class="grid {g.cls}" role="img" aria-label={tx.gridLabel(G, cur.m, exRemote)}>
    {#if g.narrow}
      <text x={g.GX} y="14" class="head">{tx.headNarrow[0]}</text>
      <text x={g.GX} y="30" class="head">{tx.headNarrow[1]}</text>
    {:else}
      <text x="4" y="22" class="head">{tx.headWide[0]}</text>
      <text x="4" y="38" class="head">{tx.headWide[1]}</text>
      <text x="4" y="54" class="head">{tx.headWide[2]}</text>
    {/if}
    <!-- expert cells -->
    {#each Array(E) as _, e}
      <rect x={g.GX + ex(e) + 1.5} y={g.GY + ey(e) + 1.5} width={CP - 3} height={CP - 3} rx="2" class="exp" class:sel={chosen.includes(e)} />
    {/each}
    <!-- Each GPU's range: when the GPU count changes, the whole group cross-fades -->
    {#key G}
      <g in:appear={{ d: 2 }}>
        {#each blocks as b}
          <rect x={g.GX + b.x + 0.75} y={g.GY + b.y + 0.75} width={b.w - 1.5} height={b.h - 1.5} rx="3" class="gpu" class:hit={hitGpus.has(b.g)} />
        {/each}
      </g>
    {/key}
    {#if g.narrow}
      {@const ly = g.GY + CP * CP}
      <g class="note">
        <text x={g.GX} y={ly + 22} class="head ink">{tx.exampleOn(exRemote)}</text>
        <rect x={g.GX} y={ly + 32} width="11" height="11" rx="2" class="exp sel" />
        <text x={g.GX + 18} y={ly + 42} class="head">{tx.legend.chosen}</text>
        <rect x={g.GX} y={ly + 52} width="11" height="11" rx="2" class="gpu hit" />
        <text x={g.GX + 18} y={ly + 62} class="head">{tx.legend.hit}</text>
        <rect x={g.GX} y={ly + 72} width="11" height="11" rx="2" class="gpu" />
        <text x={g.GX + 18} y={ly + 82} class="head">{tx.legend.idle}</text>
      </g>
    {:else}
      <g class="note">
        <text x="468" y="22" class="head ink">{tx.example}</text>
        <rect x="468" y="30" width="11" height="11" rx="2" class="exp sel" />
        <text x="486" y="40" class="head">{tx.legend.chosen}</text>
        <rect x="468" y="50" width="11" height="11" rx="2" class="gpu hit" />
        <text x="486" y="60" class="head">{tx.legend.hit}</text>
        <rect x="468" y="70" width="11" height="11" rx="2" class="gpu" />
        <text x="486" y="80" class="head">{tx.legend.idle}</text>
        <text x="468" y="106" class="head ink">{tx.exampleLands(exRemote)}</text>
      </g>
    {/if}
  </svg>
{/snippet}

<figure class="figure ep" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab" for="ep-g">{tx.cards} <i>G</i></label>
        <div class="track-wrap">
          <input id="ep-g" type="range" min="0" max={stops.length - 1} step="1" value={si} aria-valuetext={tx.gValue(G, cur.m)}
            oninput={(e) => setSi(+e.currentTarget.value)}
            onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
          <div class="ticks" aria-hidden="true">
            {#each stops as v, k}<span class:on={k === si} style="left: {(k / (stops.length - 1)) * 100}%">{v}</span>{/each}
          </div>
        </div>
        <output class="num" for="ep-g">{tx.gOut(G)}</output>
      </div>
    </div>

    {@render grid(WIDE)}
    {@render grid(NARROW)}
    <div class="swapbar"><button type="button" class="tab" onclick={() => token++}>{tx.swap}</button></div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{cur.m}<small>{tx.stats.m.unit}</small></span>
        <span class="k">{tx.stats.m.k}</span>
        <span class="k2">{tx.stats.m.k2(G, prevSi === si ? null : prev.m)}</span>
      </div>
      <div class="stat">
        <span class="v num">{f1(cur.remote)}<small>{tx.stats.remote.unit}</small></span>
        <span class="k">{tx.stats.remote.k}</span>
        <span class="k2">{tx.stats.remote.k2(f1(cur.kib), prevSi === si ? null : f1(prev.remote))}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={tooBig}>{cur.gb < 10 ? f1(cur.gb) : cur.gb.toFixed(0)}<small>GB</small></span>
        <span class="k">{tx.stats.gb.k}</span>
        <span class="k2">{tx.stats.gb.k2(tooBig, prevSi === si ? null : prev.gb < 10 ? f1(prev.gb) : prev.gb.toFixed(0))}</span>
      </div>
      <p class="state">
        {#if G === 1}
          {tx.states.one}
        {:else if G === 256}
          {tx.states.all}
        {:else if prevSi === si}
          {tx.states.now(G, cur.m, cur.gb.toFixed(0), f1(cur.remote))}
        {:else if G <= 8}
          {tx.states.few(stops[prevSi], G, prev.gb < 10 ? f1(prev.gb) : prev.gb.toFixed(0), cur.gb.toFixed(0), f1(prev.remote), f1(cur.remote))}
        {:else}
          {tx.states.many(stops[prevSi], G, prev.gb < 10 ? f1(prev.gb) : prev.gb.toFixed(0), cur.gb < 10 ? f1(cur.gb) : cur.gb.toFixed(0), f1(prev.remote), f1(cur.remote))}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {tx.caption}
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 4.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .track-wrap { position: relative; padding-bottom: 1.6rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; transition: color var(--dur-1) var(--ease-out); }
  .ticks span.on { color: var(--ink); }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; white-space: nowrap; }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }

  .grid { display: block; width: 100%; max-width: 44rem; margin: 0.4rem auto 0; height: auto; overflow: visible; }
  .grid.narrow { display: none; }
  @container (max-width: 40rem) {
    .grid.wide { display: none; }
    .grid.narrow { display: block; max-width: 18rem; margin-top: 0.8rem; }
  }
  .head { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); }
  .head.ink { fill: var(--ink); }
  .exp { fill: var(--fig-fill); stroke: none; transition: fill var(--dur-2) var(--ease-out), fill-opacity var(--dur-2) var(--ease-out); }
  .exp.sel { fill: var(--fig-ink); fill-opacity: 0.85; }
  .gpu { fill: none; stroke: var(--fig-soft); stroke-width: 1; stroke-opacity: 0.7; transition: fill var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out); }
  .gpu.hit { fill: var(--fig-ink); fill-opacity: 0.1; stroke: var(--fig-ink); stroke-opacity: 1; stroke-width: 1.5; }
  .swapbar { display: flex; justify-content: center; margin-top: 0.7rem; }
  .tab { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.7rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab:active { transform: scale(0.97); }

  .readout { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.78rem; font-weight: 600; margin-left: 0.3rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 3); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
