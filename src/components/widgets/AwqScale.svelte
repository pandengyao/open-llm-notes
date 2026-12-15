<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  // How AWQ works: a group of 8 weights shares one step size; input channel 1 has activation magnitude 16, the rest have 1.
  // Multiply channel 1 by s = 16^α before quantizing and divide the activation by s (the computation is unchanged), so the effective weight is Q(w·s)/s.
  // Hand-built illustrative data (script: scripts/awq/eight_weights.py):
  //   the 8 calibration inputs are mutually orthogonal (Hadamard sign patterns) and channel 1 is scaled by 16, so the squared output error = Σ_j 8·|x_j|²·(ŵ_j − w_j)².
  // Quantization: 3-bit symmetric narrow range, codes −3…3, Δ = max|w·s| over the group / 3, round to the nearest grid point.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { awqScaleText } from '../../i18n/widgets/AwqScale';
  import Rich from '../common/Rich.svelte';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/AwqScale.ts
  }
  let { locale = 'zh' }: Props = $props();
  const tx = awqScaleText(locale);
  const W = [0.12, -0.35, 0.9, -1.0, 0.25, 0.55, -0.7, 0.4];
  const MAG = [16, 1, 1, 1, 1, 1, 1, 1];
  const K = 3;
  const ALPHAS = [0, 0.25, 0.5, 0.75, 1];
  let ai = $state(0);
  let prevAi = $state(-1);
  let s = $derived(MAG.map((m) => m ** ALPHAS[ai]));
  let ws = $derived(W.map((w, j) => w * s[j]));
  let step = $derived(Math.max(...ws.map(Math.abs)) / K);
  let codes = $derived(ws.map((v) => Math.max(-K, Math.min(K, Math.round(v / step)))));
  let eff = $derived(codes.map((c, j) => (c * step) / s[j]));
  let contrib = $derived(eff.map((e, j) => 8 * MAG[j] ** 2 * (e - W[j]) ** 2));
  let total = $derived(contrib.reduce((a, b) => a + b, 0));
  let err = $derived(Math.sqrt(total));
  const STEP0 = 1 / 3;
  const ERR0 = 5.457;

  const R = 1.12, PAD = 10;
  // Two drawings. Wide: 524 units (shown at 1.1–1.2×), each column labeled "w₁ = 0.12 / 输入 ×16 / s = 1 / share".
  // Narrow, for phones: 304 units (shown at about 0.87×); the column labels would not fit, so the four rows get
  // headers on the left and the columns hold only the numbers. In the wide drawing the labels shrank to about 5 px there.
  type Geo = { cls: string; narrow: boolean; X0: number; COLW: number; H: number; TW: number; BW: number; WIDTH: number };
  const WIDE: Geo = { cls: 'wide', narrow: false, X0: 54, COLW: 58, H: 230, TW: 34, BW: 20, WIDTH: 54 + 58 * 8 + 6 };
  const NARROW: Geo = { cls: 'narrow', narrow: true, X0: 54, COLW: 31, H: 200, TW: 23, BW: 14, WIDTH: 54 + 31 * 8 + 2 };
  const y = (g: Geo, v: number) => PAD + ((R - v) / (2 * R)) * (g.H - 2 * PAD);
  const cx = (g: Geo, j: number) => g.X0 + g.COLW * j + g.COLW / 2;
  // Each channel's own effective grid points: c·Δ/s_j, c = −3…3
  let ticks = $derived(W.map((_, j) => Array.from({ length: 2 * K + 1 }, (_, i) => ((i - K) * step) / s[j])));
  const f3 = (v: number) => (Math.abs(v) < 5e-4 ? '0' : v.toFixed(3));
  const share = (r: number) => (r < 1e-9 ? '0' : r < 0.01 ? '<1%' : `${Math.round(r * 100)}%`);
  function pick(i: number) { if (i === ai) return; prevAi = ai; ai = i; }
  let note = $derived.by(() => {
    const s1 = s[0];
    if (ai === 0) return tx.notes.rtn(f3(STEP0 / 2), Math.round((contrib[0] / total) * 100));
    if (step > STEP0 + 1e-9) return tx.notes.grown(s1, (0.12 * s1).toFixed(2), f3(STEP0), f3(step), err.toFixed(2));
    return tx.notes.kept(s1, (0.12 * s1).toFixed(2), f3(step / s1), f3(eff[0]));
  });
</script>

{#snippet plot(g: Geo)}
  {@const H = g.H}
  {@const ry = g.narrow ? [H + 14, H + 30, H + 46, H + 62] : [H + 8, H + 22, H + 36, H + 50]}
  <svg viewBox="0 0 {g.WIDTH} {H + (g.narrow ? 68 : 58)}" class="plot {g.cls}" role="img" aria-label={tx.plotLabel(s[0], f3(step), err.toFixed(2))}>
    <line x1={g.X0} x2={g.WIDTH - 6} y1={y(g, 0)} y2={y(g, 0)} class="zero" />
    {#each W as w, j}
      {@const x = cx(g, j)}
      <rect x={x - g.COLW / 2 + 2} y={PAD - 4} width={g.COLW - 4} height={H - 2 * PAD + 8} rx="3" class="col" class:hot={j === 0} />
      {#each ticks[j] as v, i (i)}
        <rect x={x - g.TW / 2} width={g.TW} height="1" class="tick" style="y: {y(g, Math.max(-R, Math.min(R, v))) - 0.5}px; opacity: {Math.abs(v) <= R ? 1 : 0}" />
      {/each}
      <rect x={x - g.BW / 2} width={g.BW} y={Math.min(y(g, w), y(g, 0))} height={Math.abs(y(g, w) - y(g, 0))} rx="2" class="orig" />
      <rect x={x - g.BW / 2} width={g.BW} rx="2" class="qbar" style="y: {Math.min(y(g, eff[j]), y(g, 0))}px; height: {Math.max(Math.abs(y(g, eff[j]) - y(g, 0)), 0.01)}px" />
      <circle cx={x} cy={y(g, w)} r="2.4" class="dot" />
      {#if g.narrow}
        <!-- Shortest form of each weight (0.9, −1), so neighbouring numbers keep a gap in the narrow columns -->
        <text {x} y={ry[0]} class="lab num">{String(w).replace('-', '−')}</text>
        <text {x} y={ry[1]} class="lab soft num">{MAG[j]}</text>
        <text {x} y={ry[2]} class="lab soft num">{s[j]}</text>
      {:else}
        <text {x} y={ry[0]} class="lab">w<tspan baseline-shift="sub" font-size="8">{j + 1}</tspan> = {w.toFixed(2)}</text>
        <text {x} y={ry[1]} class="lab soft">{tx.input(MAG[j])}</text>
        <text {x} y={ry[2]} class="lab soft">s = {s[j]}</text>
      {/if}
      <text {x} y={ry[3]} class="lab" class:bad={contrib[j] / total > 0.5}>{share(contrib[j] / total)}</text>
      <rect x={x - g.BW / 2} y={y(g, 0) - 3} width={g.BW} height="6" rx="2" class="lostmark" style="opacity: {codes[j] === 0 ? 1 : 0}" />
    {/each}
    {#if g.narrow}
      <text x="2" y={ry[0]} class="lab start">{tx.rows.w}</text>
      <text x="2" y={ry[1]} class="lab start soft">{tx.rows.input}</text>
      <text x="2" y={ry[2]} class="lab start soft">{tx.rows.s}</text>
    {/if}
    <text x={g.narrow ? 2 : g.X0 - 6} y={ry[3]} class="lab soft" class:start={g.narrow} class:end={!g.narrow}>{tx.rows.share}</text>
  </svg>
{/snippet}

<figure class="figure awq">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label={tx.alphaLabel}>
      {#each ALPHAS as a, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={ai === i} onclick={() => pick(i)}>α = {a}<small>s = {16 ** a}</small></button>
      {/each}
    </div>

    {@render plot(WIDE)}
    {@render plot(NARROW)}
    <p class="legend"><span class="li"><span class="sw o"></span>{tx.legend.o}</span><span class="li"><span class="sw q"></span>{tx.legend.q}</span><span class="li"><span class="sw t"></span>{tx.legend.t}</span><span class="li"><span class="sw l"></span>{tx.legend.l}</span></p>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={step > STEP0 + 1e-9}>{f3(step)}</span>
        <span class="k">{tx.stats.step.k}</span>
        <span class="k2">{tx.stats.step.k2(f3(STEP0))}</span>
      </div>
      <div class="stat">
        <span class="v num">{f3(step / s[0])}</span>
        <span class="k">{tx.stats.eff.k}</span>
        <span class="k2">{tx.stats.eff.k2}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={err > 2}>{err.toFixed(2)}</span>
        <span class="k">{tx.stats.err.k}</span>
        <span class="k2">{tx.stats.err.k2(ERR0.toFixed(2))}</span>
      </div>
      {#key ai}<p class="state" in:fade={t(2)}>{#if prevAi >= 0}α = {ALPHAS[prevAi]} → {ALPHAS[ai]}：{/if}{note}</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    <Rich parts={tx.caption} />
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .pick small { margin-left: 0.35rem; font-size: 0.72rem; opacity: 0.75; }
  .plot { display: block; width: 100%; max-width: 40rem; margin: 1rem auto 0; height: auto; overflow: visible; }
  .plot.narrow { display: none; }
  @container (max-width: 36rem) {
    .plot.wide { display: none; }
    .plot.narrow { display: block; max-width: 19rem; }
    .narrow .lab { font-size: 11.5px; }
    .narrow .lab.start { font-size: 12px; }
  }
  .col { fill: none; stroke: none; }
  .col.hot { fill: var(--fig-fill); opacity: 0.55; }
  .zero { stroke: var(--fig-soft); stroke-width: 1; }
  .tick { fill: var(--fig-soft); transition: y var(--dur-3) var(--ease-move), opacity var(--dur-2) var(--ease-out); }
  .orig { fill: var(--fig-fill); stroke: var(--fig-line); stroke-width: 1; }
  .qbar { fill: none; stroke: var(--fig-ink); stroke-width: 1.5; transition: y var(--dur-3) var(--ease-move), height var(--dur-3) var(--ease-move); }
  .dot { fill: var(--fig-soft); }
  .lostmark { fill: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); stroke: var(--c-bad); stroke-width: 1.5; transition: opacity var(--dur-2) var(--ease-out); }
  .lab { font-size: 10px; fill: var(--fig-ink); text-anchor: middle; font-variant-numeric: tabular-nums; transition: fill var(--dur-2) var(--ease-out); }
  .lab.soft { fill: var(--fig-text); }
  .lab.end { text-anchor: end; }
  .lab.start { text-anchor: start; }
  .lab.bad { fill: var(--c-bad-ink); }
  .legend { margin: 0.5rem 0 0; text-align: center; font-size: 0.76rem; color: var(--soft); display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.3rem 0.5rem; }
  /* Each swatch stays on the same line as its label */
  .li { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { display: inline-block; flex: none; width: 12px; height: 10px; border-radius: 2px; }
  .sw.o { background: var(--fig-fill); border: 1px solid var(--fig-line); }
  .sw.q { border: 1.5px solid var(--fig-ink); }
  .sw.l { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); border: 1.5px solid var(--c-bad); }
  .sw.t { height: 0; border-top: 1px solid var(--fig-soft); width: 16px; border-radius: 0; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
