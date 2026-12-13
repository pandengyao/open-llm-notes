<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  // SmoothQuant: move part of the activation outlier channels' magnitude into the weights, then quantize both sides per-tensor to INT8.
  // Real data: Qwen3-0.6B-Base layer 7 mlp.down_proj (3072-dim input), with real inputs from the first 512 tokens of the WikiText-2 test set.
  // Script: scripts/smoothquant/alpha_sweep.py <model> <test.parquet> 7 down --json.
  // 16 channels: the 4 with the largest activations + 12 sampled evenly by activation-magnitude quantile.
  // s_j = max|X_j|^α / max|W_j|^(1−α); after smoothing, channel j's activation max = mX^(1−α)·mW^(1−α) and its weight max = mX^α·mW^α.
  // The tensor maxima and the error (ROWS) are computed over all 3072 channels and the whole matrix.
  const CH = [2, 2995, 1332, 2370, 2820, 3051, 520, 490, 2405, 2685, 1059, 2607, 2033, 1581, 994, 2285];
  const MX = [35.2267, 17.1275, 15.2734, 12.74, 2.2179, 1.5064, 1.161, 0.9192, 0.7492, 0.6249, 0.5503, 0.5035, 0.4657, 0.431, 0.3949, 0.3423];
  const MW = [0.14648, 0.10547, 0.12988, 0.08936, 0.0957, 0.08984, 0.18262, 0.08594, 0.08008, 0.09033, 0.07568, 0.09229, 0.09424, 0.12158, 0.12061, 0.12061];
  // [activation tensor max, weight tensor max, relative output error]; entry 0 is unsmoothed, followed by α = 0, 0.05, …, 1
  const ROWS: [number, number, number][] = [
    [35.227, 0.5703, 0.388],
    [5.160, 1.0, 0.531], [4.754, 1.0855, 0.4559], [4.379, 1.1783, 0.3837], [4.034, 1.2791, 0.3173], [3.716, 1.3885, 0.2612],
    [3.424, 1.5072, 0.215], [3.154, 1.6361, 0.1775], [2.906, 1.776, 0.1481], [2.677, 1.9278, 0.1259], [2.466, 2.0927, 0.1104],
    [2.272, 2.2716, 0.102], [2.093, 2.4658, 0.1019], [1.928, 2.6767, 0.1101], [1.776, 2.9056, 0.1265], [1.636, 3.154, 0.1498],
    [1.507, 3.4237, 0.1834], [1.388, 3.7165, 0.2247], [1.279, 4.0343, 0.2799], [1.178, 4.3792, 0.3425], [1.086, 4.7537, 0.4141],
    [1.0, 5.1602, 0.482],
  ];
  const LEVELS = 8; // highlight a channel in red when it can use fewer than 8 grid points
  let si = $state(0);
  let dragging = $state(false);
  let off = $derived(si === 0);
  let alpha = $derived((si - 1) * 0.05);
  let act = $derived(MX.map((m, j) => (off ? m : (m * MW[j]) ** (1 - alpha))));
  let wt = $derived(MW.map((m, j) => (off ? m : (MX[j] * m) ** alpha)));
  let row = $derived(ROWS[si]);
  // how many grid points (positive half) this channel can use under the step size shared by the whole tensor (max/127)
  let actLv = $derived(act.map((v) => (127 * v) / row[0]));
  let wLv = $derived(wt.map((v) => (127 * v) / row[1]));
  let actBad = $derived(actLv.filter((l) => l < LEVELS).length);
  let wBad = $derived(wLv.filter((l) => l < LEVELS).length);

  // log y-axis, 0.01 to 100
  const PAD = 8, LO = -2, HI = 2;
  // Two drawings. Wide: activation and weight panels side by side (738 units, shown at 0.83–0.9×). Narrow, for
  // phones: the weight panel goes under the activation panel and each gets its own y labels (300 units, shown at
  // about 0.88×); in the wide drawing the labels shrank to about 3.5 px there. OY = each panel's top.
  type Geo = { cls: string; narrow: boolean; VW: number; VH: number; H: number; BW: number; GAP: number; X: number[]; OY: number[] };
  const WIDE: Geo = { cls: 'wide', narrow: false, VW: 738, VH: 210, H: 170, BW: 14, GAP: 6, X: [40, 412], OY: [0, 0] };
  const NARROW: Geo = { cls: 'narrow', narrow: true, VW: 300, VH: 376, H: 140, BW: 10, GAP: 6, X: [38, 38], OY: [0, 192] };
  const pw = (g: Geo) => 16 * (g.BW + g.GAP);
  const ly = (g: Geo, p: number, v: number) => g.OY[p] + PAD + ((HI - Math.log10(Math.max(v, 1e-3))) / (HI - LO)) * (g.H - 2 * PAD);
  const bx = (g: Geo, p: number, j: number) => g.X[p] + j * (g.BW + g.GAP);
  const ticks = [0.01, 0.1, 1, 10, 100];
  const fmt = (v: number) => (v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toFixed(3));
  const pct = (v: number) => (v * 100).toFixed(1);
  let prev = $state('');
  let last = 0;
  $effect(() => {
    const cur = si;
    const label = (i: number) => (i === 0 ? '不平滑' : `α = ${((i - 1) * 0.05).toFixed(2)}`);
    prev = cur === last ? '' : `${label(last)} → ${label(cur)}：`;
    last = cur;
  });
  let note = $derived.by(() => {
    if (off) return `原模型：激活里第 ${CH[0]} 号输入通道最大到 ${fmt(MX[0])}，整个张量共用的步长是它的 1/127；这 16 个里有 ${actBad} 个通道只用得上不到 ${LEVELS} 个格点。权重这边很平，没有一个通道吃亏。`;
    if (alpha < 0.3) return `α 太小：激活仍然不平（最大 ${fmt(row[0])}），${actBad} 个激活通道只用得上不到 ${LEVELS} 个格点；权重这边还很宽松。α = 0 时 s = 1/max|W|，难度全推给了激活，比不平滑还差。`;
    if (alpha > 1 - 1e-9) return `走到头：s = max|X|，激活每个通道的最大值都变成 1，通道之间的幅度差别全推到了权重上；权重最大到 ${fmt(row[1])}，${wBad} 个权重通道只用得上不到 ${LEVELS} 个格点。`;
    if (alpha > 0.7) return `α 太大：激活已经很平，更多的量化难度转到了权重上，权重最大到 ${fmt(row[1])}，${wBad} 个权重通道只用得上不到 ${LEVELS} 个格点。`;
    return `两边都还过得去：每个通道的激活最大值和权重最大值${Math.abs(alpha - 0.5) < 1e-9 ? '正好相等，都是 √(max|X|·max|W|)' : '接近'}。激活最大 ${fmt(row[0])}，权重最大 ${fmt(row[1])}，输出误差从不平滑的 ${pct(ROWS[0][2])}% 降到 ${pct(row[2])}%。`;
  });
</script>

{#snippet plot(g: Geo)}
  {@const PW = pw(g)}
  <svg viewBox="0 0 {g.VW} {g.VH}" class="plot {g.cls}" role="img" aria-label="16 个输入通道上激活和权重的最大幅度；激活张量最大 {fmt(row[0])}，权重张量最大 {fmt(row[1])}，输出误差 {pct(row[2])}%">
    {#each [0, 1] as p}
      {@const x0 = g.X[p]}
      {@const base = g.OY[p] + g.H}
      {@const vals = p === 0 ? act : wt}
      {@const lv = p === 0 ? actLv : wLv}
      {@const top = row[p]}
      <text x={x0 + PW / 2} y={base + 34} class="hd">{p === 0 ? '激活 X ÷ s：每个通道的最大 |x|' : '权重 W × s：每个通道的最大 |w|'}</text>
      {#each ticks as tk}
        <line x1={x0 - 4} x2={x0 + PW - g.GAP} y1={ly(g, p, tk)} y2={ly(g, p, tk)} class="grid" />
        {#if p === 0 || g.narrow}<text x={x0 - 8} y={ly(g, p, tk) + 3.5} class="tk">{tk}</text>{/if}
      {/each}
      {#each vals as v, j}
        <rect x={bx(g, p, j)} width={g.BW} rx="2" class="bar" class:bad={lv[j] < LEVELS} style="y: {ly(g, p, v)}px; height: {base - PAD - ly(g, p, v)}px" />
      {/each}
      <rect x={x0 - 4} width={PW - g.GAP + 4} height="1.5" class="top" style="y: {ly(g, p, top) - 0.75}px" />
      <g class="topg" style="transform: translateY({ly(g, p, top) - 5}px)"><text x={x0 + PW - g.GAP} y="0" class="topt">张量最大 {fmt(top)}</text></g>
      <text x={x0 + 2} y={base + 12} class="tk start">通道 {CH[0]}</text>
      <text x={x0 + PW - g.GAP} y={base + 12} class="tk end">激活小 →</text>
    {/each}
  </svg>
{/snippet}

<figure class="figure sq" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="sq-a">迁移强度 α</label>
      <div class="track-wrap">
        <input id="sq-a" type="range" min="0" max={ROWS.length - 1} step="1" bind:value={si} aria-valuetext={off ? '不平滑' : `α = ${alpha.toFixed(2)}`}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each [0, 6, 11, 16, 21] as i}<span class:on={i === si} class:first={i === 0} style="left: {(i / (ROWS.length - 1)) * 100}%">{i === 0 ? '不平滑' : ((i - 1) * 0.05).toString()}</span>{/each}
        </div>
      </div>
      <output class="num" for="sq-a">{off ? '—' : alpha.toFixed(2)}</output>
    </div>

    {@render plot(WIDE)}
    {@render plot(NARROW)}
    <p class="legend"><span class="li"><span class="sw n"></span>能用上 {LEVELS} 个以上格点</span><span class="li"><span class="sw b"></span>只用得上不到 {LEVELS} 个格点（正半轴，共 127 个）</span><span class="li"><span class="sw l"></span>整个张量的最大值，决定共用的步长</span></p>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={actBad >= 4}>{actBad}<small>/ 16</small></span>
        <span class="k">激活通道里格点不够用的</span>
        <span class="k2">张量最大 {fmt(row[0])}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={wBad >= 4}>{wBad}<small>/ 16</small></span>
        <span class="k">权重通道里格点不够用的</span>
        <span class="k2">张量最大 {fmt(row[1])}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={row[2] > 0.25}>{pct(row[2])}<small>%</small></span>
        <span class="k">这一层的输出误差（W8A8）</span>
        <span class="k2">全部 3072 个通道、512 个 token；不平滑时 {pct(ROWS[0][2])}%</span>
      </div>
      <p class="state">{prev}{note}</p>
    </div>
  </div>
  <figcaption class="caption">
    真实数据：Qwen3-0.6B-Base 第 7 层 mlp.down_proj，WikiText-2 测试集开头 512 个 token 在这一层的真实输入；画出 3072 个输入通道中的 16 个（激活最大的 4 个，加上按激活幅度均匀取的 12 个），纵轴是对数。缩放 s<sub>j</sub> = max|X<sub>j</sub>|<sup>α</sup> ÷ max|W<sub>j</sub>|<sup>1−α</sup>（SmoothQuant 论文式 4），不量化时 (X ÷ s)(W × s) 和原来完全相等。量化是 per-tensor 对称 INT8（激活和权重各一个步长 = 张量最大值 ÷ 127）。输出误差 = ‖Ŷ − Y‖ ÷ ‖Y‖，脚本 scripts/smoothquant/alpha_sweep.py。
  </figcaption>
</figure>

<style>
  .slider { max-width: 40rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 3rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; white-space: nowrap; transition: color var(--dur-1) var(--ease-out); }
  .ticks span.on { color: var(--ink); }
  .ticks span.first { transform: translateX(-9px); }

  .plot { display: block; width: 100%; max-width: 46rem; margin: 0.8rem auto 0; height: auto; overflow: visible; }
  .plot.narrow { display: none; }
  @container (max-width: 40rem) {
    .plot.wide { display: none; }
    .plot.narrow { display: block; max-width: 19rem; }
    .narrow .hd, .narrow .tk, .narrow .topt { font-size: 12px; }
  }
  /* Drawing units: the wide plot is shown at 0.83–0.9× */
  .hd { font-size: 13px; fill: var(--fig-text); text-anchor: middle; }
  .grid { stroke: var(--fig-line); stroke-width: 1; stroke-dasharray: 2 3; }
  .tk { font-size: 12px; fill: var(--fig-text); text-anchor: end; font-variant-numeric: tabular-nums; }
  .tk.start { text-anchor: start; }
  .bar { fill: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); stroke: none; transition: y var(--dur-3) var(--ease-move), height var(--dur-3) var(--ease-move), fill var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out); }
  .bar.bad { fill: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); stroke: var(--c-bad); stroke-width: 1.5; }
  .top { fill: var(--fig-ink); transition: y var(--dur-3) var(--ease-move); }
  .topt { font-size: 12px; fill: var(--fig-ink); text-anchor: end; }
  .topg { transition: transform var(--dur-3) var(--ease-move); }
  .sq.dragging .bar, .sq.dragging .top, .sq.dragging .topg { transition-duration: 0ms; }
  .legend { margin: 0.5rem 0 0; text-align: center; font-size: 0.76rem; color: var(--soft); display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.3rem 0.5rem; }
  /* Each swatch stays on the same line as its label */
  .li { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { display: inline-block; flex: none; width: 12px; height: 10px; border-radius: 2px; }
  .sw.n { background: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); }
  .sw.b { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); border: 1.5px solid var(--c-bad); }
  .sw.l { height: 0; width: 16px; border-top: 1.5px solid var(--fig-ink); border-radius: 0; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
