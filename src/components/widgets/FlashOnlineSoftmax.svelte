<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  import { t } from '../../i18n';
  import { overflow } from '../../lib/scroll-state';
  import ScrollHint from '../common/ScrollHint.svelte';
  // Tiled online softmax: a row of 8 scores, split into 1/2/4/8 blocks and merged block by block.
  // Values match scripts/flash-attention/block_merge.py (float64).
  // Two things we want the reader to see:
  // 1. However many blocks you split into, the final O is identical (exact in math, not an approximation).
  // 2. Every intermediate step is an "unnormalized, rescaled-by-the-running-max" partial result; it equals the answer only after the last block.
  // The number of scores held on chip at once = the block size, which shrinks as the block count grows; that is what tiling buys.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { flashOnlineSoftmaxText } from '../../i18n/widgets/FlashOnlineSoftmax';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/FlashOnlineSoftmax.ts
  }
  let { locale = 'zh' }: Props = $props();
  const tx = flashOnlineSoftmaxText(locale);
  const S = [2.0, 1.0, 3.0, 0.5, 4.0, 1.5, 2.5, 5.0];
  const V = [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 3], [2, 0], [3, 2]];
  const N = 8;

  // one-shot softmax as the reference
  const mRef = Math.max(...S);
  const eRef = S.map((x) => Math.exp(x - mRef));
  const lRef = eRef.reduce((a, b) => a + b, 0);
  const pref = eRef.map((x) => x / lRef);
  const Oref = [0, 1].map((c) => pref.reduce((a, p, i) => a + p * V[i][c], 0));

  type Step = {
    idx: number[]; s: number[]; mBlock: number; m: number;
    alpha: number; p: number[]; l: number; acc: number[]; O: number[]; rescale: boolean;
  };

  function run(k: number): Step[] {
    const size = N / k;
    let m = -Infinity, l = 0, acc = [0, 0];
    const out: Step[] = [];
    for (let b = 0; b < k; b++) {
      const idx = Array.from({ length: size }, (_, j) => b * size + j);
      const s = idx.map((i) => S[i]);
      const mBlock = Math.max(...s);
      const mNew = Math.max(m, mBlock);
      const alpha = m === -Infinity ? 0 : Math.exp(m - mNew);
      const p = s.map((x) => Math.exp(x - mNew));
      const pv = [0, 1].map((c) => p.reduce((a, x, j) => a + x * V[idx[j]][c], 0));
      l = alpha * l + p.reduce((a, x) => a + x, 0);
      acc = [alpha * acc[0] + pv[0], alpha * acc[1] + pv[1]];
      out.push({ idx, s, mBlock, m: mNew, alpha, p, l, acc: [...acc], O: acc.map((x) => x / l), rescale: b > 0 && mNew > m });
      m = mNew;
    }
    return out;
  }

  const counts = [1, 2, 4, 8];
  let k = $state(2);
  let steps = $derived(run(k));
  let last = $derived(steps[steps.length - 1]);
  let diff = $derived(Math.max(...[0, 1].map((c) => Math.abs(last.O[c] - Oref[c]))));
  let blockSize = $derived(N / k);
  let rescales = $derived(steps.filter((s) => s.rescale));
  let minAlpha = $derived(rescales.length ? Math.min(...rescales.map((s) => s.alpha)) : 1);
  let same = $derived(steps.filter((s) => !s.rescale && s.idx[0] !== 0).length);

  const num = (x: number) => (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(3));
  const pair = (v: number[]) => `(${v[0].toFixed(3)}, ${v[1].toFixed(3)})`;
  // which block score i belongs to, and its index within that block
  const blk = (i: number) => Math.floor(i / blockSize);
  const pos = (i: number) => i % blockSize;

  // 2D plot: the two components of O as a point in the plane
  const PX = 260, PY = 250, PAD = 34;
  const XMAX = 3.6, YMAX = 2.8;
  const gx = (x: number) => PAD + (x / XMAX) * (PX - PAD * 2);
  const gy = (y: number) => PY - PAD - (y / YMAX) * (PY - PAD * 2);
  let path = $derived(steps.map((s, i) => `${i ? 'L' : 'M'} ${gx(s.O[0]).toFixed(1)} ${gy(s.O[1]).toFixed(1)}`).join(' '));

  function restoreDefaults() {
    k = 2;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure fo">
  <div class="figure-body">
    <div class="controls" role="radiogroup" aria-label={tx.countsLabel}>
      <span class="grp-label">{tx.counts(N)}</span>
      {#each counts as c}
        <button type="button" class="chip-btn" role="radio" aria-checked={k === c} onclick={() => (k = c)}>{tx.blocks(c)}</button>
      {/each}
    </div>

    <div class="strip">
      <div class="cells" role="img" aria-label={tx.cellsLabel(k)}>
        {#each S as s, i}
          <div class="cell" style="background: {blk(i) % 2 === 0 ? 'var(--fig-fill)' : 'transparent'}">
            <span class="s num">{s.toFixed(1)}</span>
            <span class="arrow" aria-hidden="true">↓</span>
            <span class="p num">{steps[blk(i)].p[pos(i)].toFixed(3)}</span>
            <span class="vv num">v = ({V[i][0]}, {V[i][1]})</span>
          </div>
        {/each}
      </div>
      <p class="strip-note">{tx.stripNote}</p>
    </div>

    <div class="panes">
      <div class="table-wrap scroll-fade" role="region" aria-label={tx.tableLabel} use:overflow={{ focusable: true }}>
        <table>
          <thead>
            <tr><th scope="col">{tx.cols[0]}</th><th scope="col">{tx.cols[1]}</th><th scope="col">{tx.cols[2]}</th><th scope="col">{tx.cols[3]}</th><th scope="col">{tx.cols[4]}</th><th scope="col">{tx.cols[5]}</th></tr>
          </thead>
          <tbody>
            {#each steps as s, i}
              <tr>
                <td class="num">{i + 1}</td>
                <td class="num">{num(s.m)}</td>
                <td class="num">{i === 0 ? '—' : s.rescale ? s.alpha.toFixed(3) : tx.unchanged}</td>
                <td class="num">{pair(s.acc)}</td>
                <td class="num">{s.l.toFixed(3)}</td>
                <td class="num o">{pair(s.O)}</td>
              </tr>
            {/each}
            <tr class="ref"><td colspan="5">{tx.oneShot}</td><td class="num o">{pair(Oref)}</td></tr>
          </tbody>
        </table>
      </div>
      <ScrollHint text={t(locale).article.tableHint(6)} />

      <svg class="plane" viewBox="0 0 {PX} {PY}" role="img" aria-label={tx.planeLabel}>
        <line x1={PAD} y1={gy(0)} x2={PX - PAD + 10} y2={gy(0)} class="axis" />
        <line x1={gx(0)} y1={PY - PAD + 10} x2={gx(0)} y2={PAD - 12} class="axis" />
        <text x={PX - PAD + 14} y={gy(0) + 4} class="axis-label">o₁</text>
        <text x={gx(0)} y={PAD - 18} class="axis-label" text-anchor="middle">o₂</text>
        <path d={path} class="trace" />
        <circle cx={gx(Oref[0])} cy={gy(Oref[1])} r="7.5" class="target" />
        <circle cx={gx(Oref[0])} cy={gy(Oref[1])} r="2.6" class="target-dot" />
        {#each steps as s, i}
          <circle cx={gx(s.O[0])} cy={gy(s.O[1])} r={i === steps.length - 1 ? 4.6 : 3.3} class="dot" class:now={i === steps.length - 1} />
        {/each}
        <text x={gx(Oref[0]) + 13} y={gy(Oref[1]) + 16} class="tag">{tx.answer}</text>
        <text x={PAD - 4} y={PY - 8} class="hint">{tx.trace}</text>
      </svg>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{pair(last.O)}</span>
        <span class="k">{tx.stats.out.k}</span>
        <span class="k2">{tx.stats.out.k2(diff)}</span>
      </div>
      <div class="stat">
        <span class="v num">{blockSize}</span>
        <span class="k">{tx.stats.held.k}</span>
        <span class="k2">{tx.stats.held.k2(blockSize)}</span>
      </div>
      <p class="state">
        {#if k === 1}
          {tx.states.one(N, blockSize)}
        {:else if rescales.length}
          {tx.states.rescaled(k, rescales.length, minAlpha.toFixed(3), same)}
        {:else}
          {tx.states.never(k)}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    {tx.caption[0]}<code>scripts/flash-attention/block_merge.py</code>{tx.caption[1]}
  </figcaption>
</figure>

<style>
  .controls { display: flex; align-items: center; justify-content: center; gap: 0.4rem; margin-bottom: 1.1rem; flex-wrap: wrap; }
  .grp-label { font-size: 0.88rem; color: var(--soft); margin-right: 0.2rem; }

  .strip { max-width: 38rem; margin: 0 auto; }
  .cells { display: grid; grid-template-columns: repeat(8, 1fr); border: 1px solid var(--line); border-radius: var(--r-sm); overflow: hidden; }
  .cell { display: flex; flex-direction: column; align-items: center; gap: 0.08rem; padding: 0.5rem 0 0.55rem; transition: background-color var(--dur-2) var(--ease-out); }
  .s { font-size: 0.95rem; color: var(--ink); }
  .p { font-size: 0.8rem; color: var(--soft); }
  .vv { font-size: 0.7rem; color: var(--soft); margin-top: 0.15rem; white-space: nowrap; }
  .arrow { font-size: 0.6rem; color: var(--faint); line-height: 1; }
  .strip-note { margin: 0.55rem 0 0; text-align: center; font-size: 0.76rem; color: var(--soft); min-height: 1.4em; }

  /* The row count varies with the block count; reserve room for 8 rows so the readout below doesn't jump when the block count changes */
  .panes { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 0.75fr); gap: 1.2rem; align-items: start; margin-top: 1rem; min-height: 19rem; }
  /* The row count, and with it the table height, varies with the block count; fixing the row height keeps the plane plot on the right and the readout below from jumping */
  .table-wrap { overflow-x: auto; }
  .table-wrap:focus-visible { outline-offset: -2px; }
  table { width: 100%; margin: 0; border-collapse: collapse; font-size: 0.78rem; }
  th { text-align: left; font-weight: 500; color: var(--soft); font-size: 0.72rem; padding: 0 0.35rem 0.35rem; font-family: var(--font-ui); white-space: nowrap; }
  td { padding: 0 0.35rem; color: var(--text); border-top: 1px solid var(--hair); height: 30px; white-space: nowrap; }
  td.num { font-variant-numeric: tabular-nums; }
  td.o { color: var(--ink); }
  tr.ref td { border-top: 1px solid var(--line); color: var(--soft); }
  tr.ref td.o { color: var(--ink); }

  .plane { width: 100%; height: auto; display: block; }
  .axis { stroke: var(--fig-line); stroke-width: 1; }
  /* SVG text sizes are in drawing units (the plane is 260 wide). Beside the table the plane is shown at about 0.8×, so 12.5 units
     render at about 10 px; on its own on phones it is shown at about 1×, so 11 units there (see the container query) */
  .axis-label { font-size: 12.5px; fill: var(--faint); }
  .target { fill: none; stroke: var(--fig-soft); stroke-width: 1.2; stroke-dasharray: 3 2; }
  .target-dot { fill: var(--fig-soft); }
  .trace { fill: none; stroke: var(--fig-line); stroke-width: 1.2; }
  .dot { fill: var(--fig-soft); transition: cx var(--dur-3) var(--ease-move), cy var(--dur-3) var(--ease-move); }
  .dot.now { fill: var(--fig-ink); }
  .tag { font-size: 12.5px; fill: var(--fig-soft); }
  .hint { font-size: 12.5px; fill: var(--faint); }

  .readout { max-width: 46rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 36rem) {
    .cells { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .panes { grid-template-columns: minmax(0, 1fr); min-height: 0; }
    .table-wrap table { min-width: 23rem; }
    th { white-space: normal; }
    .plane { max-width: 16rem; margin-inline: auto; }
    .axis-label, .tag, .hint { font-size: 11px; }
  }
</style>
