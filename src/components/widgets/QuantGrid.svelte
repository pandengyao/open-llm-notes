<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  // Quantization basics: a set of real weights; drag the bit width and change "how many values share one step size", and watch the grid coarsen, weights get rounded to 0, and this layer's output error grow.
  // Weights: Qwen3-0.6B-Base layer 12 mlp.down_proj (1024 × 3072), row 20, input channels 1608–1623.
  // Row 20 is the row whose 4-bit per-row output error is closest to the median over all 1024 rows; these 16 channels fall in the 12th group of 128 columns.
  // Quantization rule: symmetric narrow range, K = 2^(b−1) − 1, grid −K…K, step Δ = max|w| / K, round to the nearest grid point.
  // The “整个矩阵的输出误差” (whole-matrix output error) readout is computed over all 1024 × 3072 weights of this layer and 512 real input tokens as
  // ‖ŴX − WX‖ / ‖WX‖ (scripts/quantization/bits_ladder.py, the first 512 tokens of the WikiText-2 test set).
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { quantGridText } from '../../i18n/widgets/QuantGrid';
  import Rich from '../common/Rich.svelte';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/QuantGrid.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = quantGridText(locale);
  const W = [0.009827, -0.012268, -0.035156, 0.000166, 0.005707, -0.006592, -0.009399, 0.022827, -0.012756, -0.002838, -0.048584, -0.01062, -0.008423, 0.097168, -0.010803, -0.01178];
  const BITS = [2, 3, 4, 8] as const;
  type Bits = (typeof BITS)[number];
  const grans = [
    { id: 'tensor', ...s.grans.tensor, max: 0.4921875 },
    { id: 'row', ...s.grans.row, max: 0.12060546875 },
    { id: 'g128', ...s.grans.g128, max: 0.09716796875 },
  ] as const;
  type Gran = (typeof grans)[number]['id'];
  const ERR: Record<Gran, Record<Bits, number>> = {
    tensor: { 2: 0.9915, 3: 0.9517, 4: 0.7598, 8: 0.0497 },
    row: { 2: 0.9485, 3: 0.4761, 4: 0.2106, 8: 0.0116 },
    g128: { 2: 0.7819, 3: 0.3019, 4: 0.1291, 8: 0.0071 },
  };

  let bi = $state(2); // default 4 bits
  let gi = $state(1); // default: one per row
  let bits = $derived(BITS[bi]);
  let gran = $derived(grans[gi]);
  let K = $derived(2 ** (bits - 1) - 1);
  let step = $derived(gran.max / K);
  let codes = $derived(W.map((w) => Math.max(-K, Math.min(K, Math.round(w / step)))));
  let Q = $derived(codes.map((c) => c * step));
  let zeros = $derived(codes.filter((c) => c === 0).length);
  let err = $derived(ERR[gran.id][bits]);

  // The y-axis is fixed at −0.11…0.17 so the scale doesn't change between settings: the max original value is 0.097; the max quantized value is 0.164 at per-tensor 3-bit (0.097 rounds to grid point 1),
  // and the min is −0.097 at g128 2-bit. Quantized values for all 12 combinations fall within this range, so no bar sticks out of the canvas.
  const TOP = 0.17, BOT = -0.11, H = 248, PAD = 14;
  // Grid lines: draw only those within the visible range; when too dense (spacing under 5px) draw none and explain it below the figure instead
  let levels = $derived.by(() => {
    const px = (step / (TOP - BOT)) * (H - 2 * PAD);
    if (px < 5) return { dense: true, ls: [] as number[] };
    const ls: number[] = [];
    for (let c = -K; c <= K; c++) if (c * step <= TOP && c * step >= BOT) ls.push(c);
    return { dense: false, ls };
  });
  // Two drawings. Wide: 536 units, shown at 1.1–1.2×. Narrow, for phones: 290 units (shown at about 0.9×) with
  // narrower columns and a taller plot; in the wide drawing the labels shrank to about 5 px there.
  // LF = code-label font size in drawing units; labels are thinned to every 2nd (or more) code when they would collide.
  type Geo = { cls: string; H: number; X0: number; COLW: number; BW: number; WIDTH: number; LF: number };
  const WIDE: Geo = { cls: 'wide', H, X0: 46, COLW: 30, BW: 18, WIDTH: 46 + 30 * 16 + 10, LF: 11 };
  const NARROW: Geo = { cls: 'narrow', H: 280, X0: 36, COLW: 15.5, BW: 11, WIDTH: 36 + 15.5 * 16 + 6, LF: 12 };
  const y = (g: Geo, v: number) => PAD + ((TOP - v) / (TOP - BOT)) * (g.H - 2 * PAD);
  const cx = (g: Geo, i: number) => g.X0 + g.COLW * i + g.COLW / 2;
  const stride = (g: Geo) => Math.max(1, Math.ceil((g.LF * 1.15) / ((step / (TOP - BOT)) * (g.H - 2 * PAD))));
  const fmt = (v: number) => (Math.abs(v) < 1e-9 ? '0' : v.toFixed(Math.abs(v) < 0.01 ? 4 : 3));
  let prev = $state('');
  function pickB(i: number) { if (i === bi) return; prev = s.bitsChange(BITS[bi], BITS[i]); bi = i; }
  function pickG(i: number) { if (i === gi) return; prev = s.granChange(grans[gi].label, grans[i].label); gi = i; }
</script>

{#snippet plot(g: Geo)}
  {@const st = stride(g)}
  <svg viewBox="0 0 {g.WIDTH} {g.H + 22}" class="plot {g.cls}" role="img" aria-label={s.plotLabel(fmt(step), zeros)}>
    {#each levels.ls as c (c)}
      <line x1={g.X0} x2={g.WIDTH - 10} y1={y(g, c * step)} y2={y(g, c * step)} class="lv" class:zero={c === 0} in:fade={t(2)} />
      {#if c % st === 0}<text x={g.X0 - 6} y={y(g, c * step) + 3.5} class="lvl" in:fade={t(2)}>{c}</text>{/if}
    {/each}
    {#if levels.dense}<line x1={g.X0} x2={g.WIDTH - 10} y1={y(g, 0)} y2={y(g, 0)} class="lv zero" />{/if}
    {#each W as w, i}
      {@const q = Q[i]}
      {@const lost = codes[i] === 0 && Math.abs(w) > 0.002}
      {@const x = cx(g, i) - g.BW / 2}
      <rect {x} width={g.BW} y={Math.min(y(g, w), y(g, 0))} height={Math.abs(y(g, w) - y(g, 0))} rx="2" class="orig" />
      <rect {x} width={g.BW} rx="2" class="qbar" style="y: {Math.min(y(g, q), y(g, 0))}px; height: {Math.max(Math.abs(y(g, q) - y(g, 0)), 0.01)}px" />
      <circle cx={cx(g, i)} cy={y(g, w)} r="2.6" class="dot" />
      {#if lost}<rect {x} y={y(g, 0) - 3} width={g.BW} height="6" rx="2" class="lostmark" in:fade={t(2)} />{/if}
    {/each}
    <text x={g.X0 - 6} y={PAD - 2} class="axl">{s.code}</text>
    <text x={(g.X0 + g.WIDTH) / 2} y={g.H + 16} class="axl mid">{s.channels}</text>
  </svg>
{/snippet}

<figure class="figure qg">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label={s.bitsLabel}>
      <span class="lab">{s.bitsLabel}</span>
      {#each BITS as b, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={bi === i} onclick={() => pickB(i)}>{s.bits(b)}<small>{s.levels(2 * (2 ** (b - 1) - 1) + 1)}</small></button>
      {/each}
    </div>
    <div class="tabs" role="radiogroup" aria-label={s.gransLabel}>
      {#each grans as g, i}
        <button type="button" class="tab" role="radio" aria-checked={gi === i} onclick={() => pickG(i)}>{g.label}</button>
      {/each}
    </div>

    {@render plot(WIDE)}
    {@render plot(NARROW)}
    <p class="legend"><span class="li"><span class="sw o"></span>{s.legend.o}</span><span class="li"><span class="sw q"></span>{s.legend.q}</span><span class="li"><span class="sw l"></span>{s.legend.l}</span><span class="dense" class:on={levels.dense} aria-hidden={!levels.dense}>{s.legend.dense}</span></p>

    <div class="readout">
      <div class="stat">
        <span class="v num">{fmt(step)}</span>
        <span class="k">{s.stats.step.k(K)}</span>
        <span class="k2">{s.stats.step.k2(gran.who, gran.max.toFixed(4))}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={zeros >= 8}>{zeros}<small>/ 16</small></span>
        <span class="k">{s.stats.zeros.k}</span>
        <span class="k2">{s.stats.zeros.k2}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={err > 0.5}>{(err * 100).toFixed(err < 0.1 ? 1 : 0)}<small>%</small></span>
        <span class="k">{s.stats.err.k}</span>
        <span class="k2">{s.stats.err.k2}</span>
      </div>
      {#key `${bi}-${gi}`}<p class="state" in:fade={t(2)}>{prev}{#if gran.id === 'tensor' && bits <= 4}{s.states.tensor(fmt(step), zeros)}{#if bits === 3}{s.states.tensor3}{/if}{:else if bits === 2}{s.states.b2}{:else if bits === 8}{s.states.b8(2 * K + 1, (err * 100).toFixed(1))}{:else}{s.states.finer(gran.who)}{/if}</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    <Rich parts={s.caption} />
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.4rem; }
  .pick .lab { font-size: 0.86rem; color: var(--soft); margin-right: 0.4rem; }
  .pick small { margin-left: 0.35rem; font-size: 0.72rem; opacity: 0.75; }
  .tabs { display: flex; justify-content: center; gap: 0.3rem; margin-top: 0.7rem; }
  .tab { font: inherit; font-size: 0.8rem; min-height: 30px; padding: 0 0.7rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--soft); cursor: pointer; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }

  .plot { display: block; width: 100%; max-width: 40rem; margin: 1rem auto 0; height: auto; overflow: visible; }
  .plot.narrow { display: none; }
  @container (max-width: 36rem) {
    .plot.wide { display: none; }
    .plot.narrow { display: block; max-width: 19rem; }
    .narrow .lvl, .narrow .axl { font-size: 12px; }
  }
  .lv { stroke: var(--fig-line); stroke-width: 1; }
  .lv.zero { stroke: var(--fig-soft); }
  .lvl { font-size: 11px; fill: var(--fig-text); text-anchor: end; font-variant-numeric: tabular-nums; }
  .axl { font-size: 11px; fill: var(--fig-text); text-anchor: end; }
  .axl.mid { text-anchor: middle; }
  .orig { fill: var(--fig-fill); stroke: var(--fig-line); stroke-width: 1; }
  .qbar { fill: none; stroke: var(--fig-ink); stroke-width: 1.5; transition: y var(--dur-3) var(--ease-move), height var(--dur-3) var(--ease-move); }
  .dot { fill: var(--fig-soft); }
  .lostmark { fill: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); stroke: var(--c-bad); stroke-width: 1.5; }
  .legend { margin: 0.5rem 0 0; text-align: center; font-size: 0.76rem; color: var(--soft); display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.3rem 0.5rem; }
  /* Each swatch stays on the same line as its label */
  .li { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { display: inline-block; flex: none; width: 12px; height: 10px; border-radius: 2px; }
  .sw.o { background: var(--fig-fill); border: 1px solid var(--fig-line); }
  .sw.q { border: 1.5px solid var(--fig-ink); }
  .sw.l { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); border: 1.5px solid var(--c-bad); }
  .dense { margin-left: 0.6rem; opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .dense.on { opacity: 1; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
