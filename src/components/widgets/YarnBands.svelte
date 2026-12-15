<script lang="ts">
  // When the context is extended by a factor of s, how each of four methods changes the rotation speed of every RoPE dimension pair.
  // Settings come from DeepSeek-V3's config: qk_rope_head_dim 64 (32 pairs), rope_theta 10,000, original_max_position_embeddings 4096.
  // Formulas follow the YaRN paper (Peng et al., 2023, arXiv:2309.00071, §3.1–3.3, Appendix A.2) and match scripts/yarn/yarn_bands.py.
  // YaRN's transition band follows DeepSeek-V3's reference implementation (DeepseekV3YarnRotaryEmbedding in modeling_deepseek.py on Hugging Face):
  // first invert the β and α rotation counts into dimension-index bounds (floor and ceil), then interpolate linearly over the dimension index. The paper's §3.2 Eq. 11 interpolates linearly over the rotation count r instead, which gives different values in the transition band.
  // Each bar is one dimension pair; its height is "the total number of rotations over the target length" (log scale); the short tick is the number of rotations over the training length of 4096.
  // For pairs that don't complete one rotation during training, once the angle reached over the target length exceeds the maximum angle seen in training, it is an angle the model has never seen, drawn in failure red.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { yarnBandsText } from '../../i18n/widgets/YarnBands';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/YarnBands.ts
  }
  let { locale = 'zh' }: Props = $props();
  const tx = yarnBandsText(locale);
  const B = 1e4, D = 64, L = 4096, N = D / 2;
  const idx = Array.from({ length: N }, (_, i) => i);
  const th = idx.map((i) => B ** (-2 * i / D));
  const r = th.map((x) => (L * x) / (2 * Math.PI));
  const stops = [1, 2, 4, 8, 16, 32, 40, 64];
  let si = $state(5);
  let s = $derived(stops[si]);
  type M = 'none' | 'pi' | 'ntk' | 'yarn';
  let method: M = $state('none');
  let dragging = $state(false);
  const methods: { id: M; label: string }[] = [
    { id: 'none', label: tx.methods.none },
    { id: 'pi', label: tx.methods.pi },
    { id: 'ntk', label: tx.methods.ntk },
    { id: 'yarn', label: tx.methods.yarn },
  ];
  const ALPHA = 1, BETA = 32;
  // index (possibly fractional) of the dimension pair that rotates rot times over the training length, same as yarn_find_correction_dim
  const dimOf = (rot: number) => (D * Math.log(L / (rot * 2 * Math.PI))) / (2 * Math.log(B));
  const LOW = Math.max(Math.floor(dimOf(BETA)), 0), HIGH = Math.min(Math.ceil(dimOf(ALPHA)), D - 1);
  // 0: keep the original speed; 1: slow down by a factor of s
  const ramp = idx.map((i) => Math.min(1, Math.max(0, (i - LOW) / (HIGH - LOW))));
  function speeds(m: M, s: number) {
    if (m === 'none') return th;
    if (m === 'pi') return th.map((x) => x / s);
    if (m === 'ntk') { const b2 = B * s ** (D / (D - 2)); return idx.map((i) => b2 ** (-2 * i / D)); }
    return th.map((x, i) => ramp[i] * (x / s) + (1 - ramp[i]) * x);
  }
  let h = $derived(speeds(method, s));
  let turns = $derived(h.map((x) => (s * L * x) / (2 * Math.PI)));
  let ood = $derived(idx.map((i) => r[i] < 1 && turns[i] > r[i] * (1 + 1e-9)));
  let nOod = $derived(ood.filter(Boolean).length);
  // For pairs that don't complete one rotation during training: the largest multiple of the training-time max angle reached over the target length
  let over = $derived(Math.max(...idx.filter((i) => r[i] < 1).map((i) => turns[i] / r[i])));
  let fastRatio = $derived(h[0] / th[0]);
  let temp = $derived(method === 'yarn' ? (0.1 * Math.log(s) + 1) ** 2 : 1);

  // Figure: log scale from 0.01 to 100,000 rotations
  // Two drawings. Wide: 620 units, shown at about 1×. Narrow, for phones: 300 units (shown at about 0.88×); the
  // YaRN band names move above the plot on two lines and the legend gets two rows. In the wide drawing the labels
  // shrank to about 4.5 px there.
  type Geo = { cls: string; narrow: boolean; W: number; H: number; X0: number; X1: number; Y0: number; Y1: number };
  const WIDE: Geo = { cls: 'wide', narrow: false, W: 620, H: 250, X0: 52, X1: 600, Y0: 18, Y1: 200 };
  const NARROW: Geo = { cls: 'narrow', narrow: true, W: 300, H: 292, X0: 40, X1: 294, Y0: 58, Y1: 230 };
  const LO = -2, HI = 5;
  const ly = (g: Geo, v: number) => g.Y1 - ((Math.log10(Math.max(v, 10 ** LO)) - LO) / (HI - LO)) * (g.Y1 - g.Y0);
  const bw = (g: Geo) => (g.X1 - g.X0) / N;
  const bx = (g: Geo, i: number) => g.X0 + i * bw(g);
  const gridV = [0.01, 0.1, 1, 10, 100, 1000, 1e4, 1e5];
  const gl = tx.gridLabel;
  // YaRN's three frequency-band boundaries: r = 32 and r = 1
  const cut32 = r.findIndex((x) => x <= BETA);
  const cut1 = r.findIndex((x) => x < ALPHA);
  const fmt = (x: number) => (x >= 0.995 ? '1' : x >= 0.1 ? x.toFixed(2) : x.toFixed(3));
  const sk = (n: number) => (n * L >= 1024 * 1024 ? `${(n * L) / (1024 * 1024)}M` : `${(n * L) / 1024}K`);
</script>

{#snippet chart(g: Geo)}
  {@const { X0, X1, Y0, Y1 } = g}
  <svg viewBox="0 0 {g.W} {g.H}" class="chart {g.cls}" role="img" aria-label={tx.aria(sk(s), nOod)}>
    {#each gridV as gv}
      <line x1={X0} x2={X1} y1={ly(g, gv)} y2={ly(g, gv)} class="grid" class:one={gv === 1} />
      <text x={X0 - 6} y={ly(g, gv) + 3.5} class="gt">{gl(gv)}</text>
    {/each}
    {#if g.narrow}
      <text x="4" y="12" class="gt" style="text-anchor: start">{tx.yTitle}</text>
    {:else}
      <text x={X0 + 4} y={Y0 - 6} class="gt" style="text-anchor: start">{tx.yTitle}</text>
    {/if}
    <!-- YaRN's three frequency bands: shown only when YaRN is selected; otherwise they keep their space but are transparent -->
    <g class="bands" class:on={method === 'yarn'}>
      <line x1={bx(g, cut32)} x2={bx(g, cut32)} y1={g.narrow ? 20 : Y0} y2={Y1} class="cut" />
      <line x1={bx(g, cut1)} x2={bx(g, cut1)} y1={g.narrow ? 20 : Y0} y2={Y1} class="cut" />
      {#if g.narrow}
        <!-- Above the plot, each name sits inside its band (the first one reaches left over the y labels) -->
        <text x={bx(g, cut32) - 4} y="32" class="bt end">{tx.bandsNarrow.fast[0]}</text>
        <text x={bx(g, cut32) - 4} y="47" class="bt end">{tx.bandsNarrow.fast[1]}</text>
        <text x={(bx(g, cut32) + bx(g, cut1)) / 2} y="32" class="bt">{tx.bandsNarrow.ramp}</text>
        <text x={X1} y="32" class="bt end">{tx.bandsNarrow.slow[0]}</text>
        <text x={X1} y="47" class="bt end">{tx.bandsNarrow.slow[1]}</text>
      {:else}
        <text x={(X0 + bx(g, cut32)) / 2} y={Y0 + 10} class="bt">{tx.bands.fast}</text>
        <text x={(bx(g, cut32) + bx(g, cut1)) / 2} y={Y0 + 10} class="bt">{tx.bands.ramp}</text>
        <text x={(bx(g, cut1) + X1) / 2} y={Y0 + 10} class="bt">{tx.bands.slow}</text>
      {/if}
    </g>
    {#each idx as i}
      <rect x={bx(g, i) + (g.narrow ? 1.2 : 2)} width={bw(g) - (g.narrow ? 2.4 : 4)} y={ly(g, turns[i])} height={Math.max(Y1 - ly(g, turns[i]), 0)} class="bar" class:bad={ood[i]} rx="1.5" />
      <line x1={bx(g, i) + 1} x2={bx(g, i) + bw(g) - 1} y1={ly(g, r[i])} y2={ly(g, r[i])} class="train" />
    {/each}
    <text x={X0} y={Y1 + 18} class="ax">{tx.first}</text>
    <text x={X1} y={Y1 + 18} class="ax end">{tx.last}</text>
    {#if g.narrow}
      <line x1={X0} x2={X0 + 20} y1={Y1 + 36} y2={Y1 + 36} class="train" /><text x={X0 + 26} y={Y1 + 40} class="ax">{tx.legendTrain}</text>
      <rect x={X0 + 4} y={Y1 + 48} width="12" height="12" class="bar" rx="1.5" /><text x={X0 + 26} y={Y1 + 58} class="ax">{tx.legendTarget(sk(s))}</text>
    {:else}
      <line x1={X0 + 150} x2={X0 + 170} y1={Y1 + 36} y2={Y1 + 36} class="train" /><text x={X0 + 176} y={Y1 + 40} class="ax">{tx.legendTrain}</text>
      <rect x={X0 + 330} y={Y1 + 30} width="12" height="12" class="bar" rx="1.5" /><text x={X0 + 348} y={Y1 + 40} class="ax">{tx.legendTarget(sk(s))}</text>
    {/if}
  </svg>
{/snippet}

<figure class="figure yarn" class:dragging>
  <div class="figure-body">
    <div class="modes" role="radiogroup" aria-label={tx.modesLabel}>
      {#each methods as m}<button type="button" class="chip-btn" role="radio" aria-checked={method === m.id} onclick={() => (method = m.id)}>{m.label}</button>{/each}
    </div>
    <div class="slider">
      <label class="lab" for="yb-s">{tx.factor} <i>s</i></label>
      <div class="track-wrap">
        <input id="yb-s" type="range" min="0" max={stops.length - 1} step="1" bind:value={si} aria-valuetext={tx.factorValue(s, sk(s))}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">{#each stops as v, i}<span class:on={i === si} style="left: {(i / (stops.length - 1)) * 100}%">{v}</span>{/each}</div>
      </div>
      <output class="num">{sk(s)}</output>
    </div>

    {@render chart(WIDE)}
    {@render chart(NARROW)}

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={nOod > 0}>{tx.pairs(nOod)}</span>
        <span class="k">{tx.stats.ood.k}</span>
        <span class="k2">{tx.stats.ood.k2(nOod, over)}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={fastRatio < 0.5}>{tx.times(fmt(fastRatio))}</span>
        <span class="k">{tx.stats.fast.k}</span>
        <span class="k2">{tx.stats.fast.k2}</span>
      </div>
      <div class="stat">
        <span class="v num">{temp === 1 ? tx.unchanged : `× ${temp.toFixed(2)}`}</span>
        <span class="k">{tx.stats.temp.k}</span>
        <span class="k2">{tx.stats.temp.k2}</span>
      </div>
      <p class="state" class:bad={nOod > 0 || fastRatio < 0.5} class:good={nOod === 0 && fastRatio >= 0.5 && s > 1}>
        {#if s === 1}
          {tx.states.one}
        {:else if method === 'none'}
          {tx.states.none(sk(s), s)}
        {:else if method === 'pi'}
          {tx.states.pi(s, th[0] / s < 0.1 ? (th[0] / s).toFixed(3) : (th[0] / s).toFixed(2))}
        {:else if method === 'ntk'}
          {tx.states.ntk(s, nOod, over.toFixed(1))}
        {:else}
          {tx.states.yarn(s, temp.toFixed(2))}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {tx.caption}
  </figcaption>
</figure>

<style>
  .modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem; margin-bottom: 0.9rem; }
  .slider { max-width: 38rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 3.4rem; gap: 1rem; align-items: start; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  i { font-family: 'KaTeX_Math', serif; }
  .slider output { font-size: 1.1rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.5rem; }
  .track-wrap input { width: 100%; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }
  svg { display: block; width: 100%; max-width: 46rem; margin: 0.4rem auto 0; overflow: visible; }
  .chart.narrow { display: none; }
  @container (max-width: 40rem) {
    .chart.wide { display: none; }
    .chart.narrow { display: block; max-width: 19rem; }
    .narrow .gt, .narrow .ax, .narrow .bt { font-size: 12px; }
  }
  .grid { stroke: var(--fig-fill); stroke-width: 1; }
  .grid.one { stroke: var(--fig-line); }
  .gt { font-size: 10.5px; fill: var(--fig-text); text-anchor: end; font-variant-numeric: tabular-nums; }
  .ax { font-size: 11px; fill: var(--fig-text); }
  .ax.end { text-anchor: end; }
  .bar { fill: color-mix(in srgb, var(--fig-ink) 32%, var(--surface)); transition: y var(--dur-3) var(--ease-move), height var(--dur-3) var(--ease-move), fill var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out); stroke: transparent; stroke-width: 1.5; }
  .bar.bad { fill: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); stroke: var(--c-bad); }
  .yarn.dragging .bar { transition-duration: 0ms; }
  .train { stroke: var(--fig-ink); stroke-width: 2; }
  .bands { opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .bands.on { opacity: 1; }
  .cut { stroke: var(--fig-soft); stroke-dasharray: 3 3; }
  .bt { font-size: 10.5px; fill: var(--fig-text); text-anchor: middle; }
  .bt.end { text-anchor: end; }

  .readout { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.8rem; row-gap: 0.5rem; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; white-space: nowrap; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: 2.6em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
  .state.good { color: var(--c-value-ink); }
</style>
