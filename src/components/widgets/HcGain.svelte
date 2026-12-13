<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  import data from './hc-gain.json';
  // 4 residual streams, one 4×4 mixing matrix H per sublayer; after passing through l sublayers the signal is multiplied by H_l … H_1 (illustrative, scripts/hyper-connections/hc_widget_data.py).
  // Three constraints, each a fixed set of 60 matrices:
  //   Unconstrained: each layer's matrix is close to the identity, but every layer amplifies a bit more along the same direction
  //   Rows and columns each sum to 1 only: negatives allowed; the row sums are always 1, but the "difference between streams" direction is amplified a bit at every layer
  //   Doubly stochastic (mHC): every entry ≥ 0 and every row and column sums to 1, obtained with 20 Sinkhorn iterations
  // Two readouts: the maximum absolute row sum (the forward half of the Amax Gain Magnitude in §3.1 of the mHC paper) and the spectral norm (the largest factor by which any input is amplified).
  // Dragging the layer count multiplies in more matrices from the same set, and the cells and curve points follow; switching constraint loads a different set of matrices, cross-faded as a whole.
  type Mat = number[][];
  const modes = [
    { id: 'free', label: '不加约束' },
    { id: 'rowcol', label: '只要求每行每列和为 1' },
    { id: 'ds', label: '双随机（mHC）' },
  ] as const;
  type Mode = (typeof modes)[number]['id'];
  const L = data.L as number;
  const mul = (A: Mat, B: Mat) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
  const eye: Mat = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  function spec(M: Mat) {
    // Spectral norm: square root of the largest eigenvalue of MᵀM, via power iteration
    const A = M[0].map((_, j) => M[0].map((_, k) => M.reduce((s, r) => s + r[j] * r[k], 0)));
    let v = [1, 0.7, 0.4, 0.2], lam = 0;
    for (let it = 0; it < 200; it++) {
      const w = A.map((r) => r.reduce((s, x, k) => s + x * v[k], 0));
      const n = Math.hypot(...w); if (n === 0) return 0;
      lam = n; v = w.map((x) => x / n);
    }
    return Math.sqrt(lam);
  }
  const rowMax = (M: Mat) => Math.max(...M.map((r) => Math.abs(r.reduce((a, b) => a + b, 0))));
  const series = Object.fromEntries(modes.map((m) => {
    const Ms = (data as any)[m.id] as Mat[];
    let C = eye; const prods: Mat[] = []; const sp: number[] = []; const rs: number[] = [];
    for (const M of Ms) { C = mul(M, C); prods.push(C); sp.push(spec(C)); rs.push(rowMax(C)); }
    return [m.id, { Ms, prods, sp, rs, mins: Ms.map((M) => Math.min(...M.flat())) }];
  })) as Record<Mode, { Ms: Mat[]; prods: Mat[]; sp: number[]; rs: number[]; mins: number[] }>;

  let mode: Mode = $state('free');
  let l = $state(20);
  let dragging = $state(false);
  let S = $derived(series[mode]);
  let single = $derived(S.Ms[l - 1]);
  let prod = $derived(S.prods[l - 1]);
  let sp = $derived(S.sp[l - 1]);
  let rs = $derived(S.rs[l - 1]);
  let minEl = $derived(Math.min(...single.flat()));

  const CELL = 34, GAP = 3;
  const num = (v: number) => { const a = Math.abs(v); const s = a >= 1000 ? (a / 1000).toFixed(1) + 'k' : a >= 100 ? a.toFixed(0) : a >= 10 ? a.toFixed(1) : a.toFixed(2); return (v < -0.005 ? '−' : '') + s; };
  const big = (v: number) => (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2));
  const shade = (v: number) => Math.min(1, Math.abs(v)) * 0.75;
  // Curve: x-axis is sublayers 1–60, y-axis is the spectral norm on a log scale from 0.5 to 3000
  const CX0 = 40, CW = 300, CY0 = 14, CH = 150, YLO = Math.log10(0.5), YHI = Math.log10(3000);
  const cx = (i: number) => CX0 + ((i - 1) / (L - 1)) * CW;
  const cy = (v: number) => CY0 + CH - ((Math.log10(Math.max(v, 0.5)) - YLO) / (YHI - YLO)) * CH;
  const path = (arr: number[]) => arr.map((v, i) => `${i ? 'L' : 'M'} ${cx(i + 1).toFixed(1)} ${cy(v).toFixed(1)}`).join(' ');
  const yt = [1, 10, 100, 1000];
  let blown = $derived(sp > 2);
</script>

<figure class="figure hg" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="modes" role="radiogroup" aria-label="混合矩阵的约束">
        {#each modes as m}<button type="button" class="chip-btn" role="radio" aria-checked={mode === m.id} onclick={() => (mode = m.id)}>{m.label}</button>{/each}
      </div>
      <div class="slider">
        <label class="lab" for="hg-l">穿过几个子层</label>
        <input id="hg-l" type="range" min="1" max={L} step="1" bind:value={l} aria-valuetext="{l} 个子层"
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <output class="num" for="hg-l">{l}</output>
      </div>
    </div>

    <div class="stage">
      {#key mode}
      <div class="mats" in:fade={t(2)}>
        {#each [{ M: single, title: `第 ${l} 个子层自己的矩阵`, sub: '每行加起来是这条流读到的总权重' }, { M: prod, title: `前 ${l} 个连乘`, sub: '信号从第 1 个子层走到这里，乘上的是它' }] as blk, bi}
          <div class="mat">
            <p class="mt">{blk.title}</p>
            <svg viewBox="0 0 {4 * (CELL + GAP)} {4 * (CELL + GAP)}" class="grid" role="img" aria-label={blk.title}>
              {#each blk.M as r, i}
                {#each r as v, j}
                  <g transform="translate({j * (CELL + GAP)}, {i * (CELL + GAP)})">
                    <rect width={CELL} height={CELL} rx="3" class="cell" class:neg={v < -0.005} class:bad={bi === 1 && Math.abs(v) > 1.5} style="--a: {shade(v)}" />
                    <text x={CELL / 2} y={CELL / 2 + 4} class="cv" class:light={shade(v) > 0.45 && !(bi === 1 && Math.abs(v) > 1.5) && v > 0}>{num(v)}</text>
                  </g>
                {/each}
              {/each}
            </svg>
            <p class="ms">{blk.sub}</p>
          </div>
        {/each}
      </div>
      {/key}
      <div class="chart">
        <p class="mt">连乘的谱范数，随子层数</p>
        <svg viewBox="0 0 350 186" role="img" aria-label="三种约束下连乘的谱范数随子层数的变化">
          {#each yt as v}
            <line x1={CX0} x2={CX0 + CW} y1={cy(v)} y2={cy(v)} class="gl" class:one={v === 1} />
            <text x={CX0 - 6} y={cy(v) + 4} class="yt">{v >= 1000 ? '1000' : v}</text>
          {/each}
          {#each [1, 20, 40, 60] as x}<text x={cx(x)} y={CY0 + CH + 16} class="xt">{x}</text>{/each}
          {#each modes as m}
            <path d={path(series[m.id].sp)} class="curve" class:cur={m.id === mode} class:bad={m.id === mode && m.id !== 'ds'} />
          {/each}
          <line x1={cx(l)} x2={cx(l)} y1={CY0} y2={CY0 + CH} class="now" />
          <circle cx={cx(l)} cy={cy(sp)} r="4" class="dot" class:bad={blown} />
        </svg>
        <p class="ms">实色是当前选的约束，淡色是另外两种</p>
      </div>
    </div>

    <div class="readout">
      <div class="stat"><span class="v num" class:bad={rs > 2}>{big(rs)}</span><span class="k">连乘后行和绝对值的最大值</span><span class="k2">mHC 论文用的放大倍数（前向）</span></div>
      <div class="stat"><span class="v num" class:bad={blown}>{big(sp)}</span><span class="k">连乘后的谱范数</span><span class="k2">任意一个输入最多被放大几倍</span></div>
      <div class="stat"><span class="v num">{num(minEl)}</span><span class="k">这一层矩阵里最小的数</span><span class="k2">双随机要求它不小于 0</span></div>
      {#key mode + (blown ? 'b' : 'o') + (l === 1 ? '1' : '')}
        <p class="state" class:bad={blown} in:fade={t(2)}>
          {#if mode === 'free' && !blown}
            每一层的矩阵都离单位阵不远，行和在 1 到 1.3 之间，看不出问题。往右拖，看连乘起来会怎样。
          {:else if mode === 'free'}
            每层只多放大一点，但方向一致，{l} 层连乘以后放大到 {big(sp)} 倍。两个读数一起涨，行和也离开了 1。
          {:else if mode === 'rowcol' && !blown}
            每行每列都加起来是 1，行和读数一直是 1。但矩阵里有负数，再往右拖看谱范数。
          {:else if mode === 'rowcol'}
            行和读数一直是 1，看起来很安全；可谱范数到了 {big(sp)}：“各条流之差”这个方向每层放大一点，连乘后照样爆炸。行和为 1 只管住了“四条流加起来”这一个方向。
          {:else}
            每个数都不小于 0、每行每列加起来是 1：每条流读到的是四条流的加权平均。精确的双随机矩阵连乘多少层谱范数都不超过 1；这里是 20 次 Sinkhorn 的近似，读数贴着 1。这组矩阵连乘后慢慢趋向所有格都是 0.25。
          {/if}
        </p>
      {/key}
    </div>
  </div>
  <figcaption class="caption">
    示意：每种约束是一组固定的 60 个 4×4 矩阵，不是论文里学到的矩阵；60 对应 mHC 论文 27B 模型的 30 层（注意力和 FFN 各算一个子层）。格子颜色越浓数越大，虚线框是负数，红框是连乘后绝对值超过 1.5 的数。论文在 27B 模型上实测：不加约束时行和读数的峰值约 3000（图 3b），mHC 约 1.6（图 7b）。脚本在 scripts/hyper-connections/hc_widget_data.py。
  </figcaption>
</figure>

<style>
  .controls { max-width: 42rem; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 0.8rem; }
  .modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 3rem; align-items: center; gap: 1rem; }
  .slider input { width: 100%; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }

  .stage { display: grid; grid-template-columns: auto minmax(0, 22rem); justify-content: center; gap: 2rem; margin: 1.2rem auto 0; align-items: start; }
  .mats { display: flex; gap: 1.6rem; }
  .mat, .chart { display: flex; flex-direction: column; align-items: center; }
  .mt { margin: 0 0 0.45rem; font-size: 0.8rem; color: var(--ink); min-height: 1.4em; }
  .ms { margin: 0.4rem 0 0; font-size: 0.72rem; color: var(--soft); max-width: 11rem; text-align: center; line-height: 1.5; min-height: 3em; }
  .chart .ms { max-width: none; }
  .grid { width: 9.2rem; display: block; overflow: visible; }
  .chart svg { width: 100%; display: block; overflow: visible; }
  .cell { fill: color-mix(in srgb, var(--fig-ink) calc(var(--a) * 100%), var(--surface)); stroke: var(--fig-line); stroke-width: 1; transition: fill var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out); }
  .cell.neg { fill: var(--surface); stroke: var(--fig-ink); stroke-dasharray: 3 2; stroke-width: 1.2; }
  .cell.bad { fill: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); stroke: var(--c-bad); stroke-width: 1.5; stroke-dasharray: none; }
  .hg.dragging .cell { transition-duration: 0ms; }
  .cv { font-size: 10.5px; text-anchor: middle; fill: var(--ink); font-variant-numeric: tabular-nums; }
  .cv.light { fill: var(--surface); }
  .gl { stroke: var(--fig-line); stroke-width: 1; }
  .gl.one { stroke: var(--fig-soft); stroke-dasharray: 3 3; }
  /* The chart is drawn 350 wide and shown at about 0.7× beside the matrices, so its text is 14.5 units (about 10 px) */
  .yt { font-size: 14.5px; fill: var(--soft); text-anchor: end; }
  .xt { font-size: 14.5px; fill: var(--soft); text-anchor: middle; }
  .curve { fill: none; stroke: var(--fig-line); stroke-width: 1.3; transition: stroke var(--dur-2) var(--ease-out); }
  .curve.cur { stroke: var(--fig-ink); stroke-width: 2; }
  .curve.cur.bad { stroke: var(--c-bad); }
  .now { stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 2 3; }
  .dot { fill: var(--surface); stroke: var(--fig-ink); stroke-width: 2; }
  .dot.bad { stroke: var(--c-bad); }

  .readout { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
  /* Below 42rem the chart would get about 205 px beside the matrices, so it goes under them (shown at 0.75–0.82×) */
  @container (max-width: 42rem) {
    .stage { grid-template-columns: minmax(0, 1fr); gap: 0.75rem; }
    .mats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
    .grid { width: min(100%, 9.2rem); }
    .chart { width: min(100%, 18rem); margin-inline: auto; }
    .yt, .xt { font-size: 13.5px; }
  }
  /* Phones: the two matrices are shown at about 0.83×, so their values are 12 units (about 10 px) */
  @container (max-width: 30rem) {
    .cv { font-size: 12px; }
  }
</style>
