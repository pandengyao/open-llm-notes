<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  // Minimal GPTQ example: one row of two weights, two calibration inputs; quantize one column, then let the not-yet-quantized column compensate.
  // Hand-built illustrative data (script: scripts/gptq/two_columns.py):
  //   W = [0.4, 0.4]; across the two samples input channel 1 is [1, 0] and channel 2 is [1, 1]; original output Y = [0.8, 0.4].
  //   The grid is fixed at …, −1, 0, 1, … (step 1); the range is not re-searched.
  //   H = 2XXᵀ = [[2,2],[2,4]], H⁻¹ = [[1,−0.5],[−0.5,0.5]]; the first column's error e = 0.4 is compensated into the second column as −e·H⁻¹₁₂ / H⁻¹₁₁ = +0.2.
  // Only one variable changes at a time: the “下一步” (Next) button walks through three steps; the two methods, “各自取整” (round each independently) and “GPTQ”, can be paused at the same step for comparison.
  type Mode = 'rtn' | 'gptq';
  const X = [[1, 0], [1, 1]];
  const Y = [0.8, 0.4];
  const W0 = [0.4, 0.4];
  const out = (w: number[]) => [0, 1].map((tt) => w[0] * X[0][tt] + w[1] * X[1][tt]);
  const err = (w: number[]) => Math.hypot(...out(w).map((v, i) => v - Y[i]));

  const steps: Record<Mode, { w: number[]; done: boolean[]; label: string; note: string }[]> = {
    rtn: [
      { w: [0.4, 0.4], done: [false, false], label: '原来的权重', note: '两个权重都是 0.4，输出就是原来的 [0.8, 0.4]，误差 0。格点只有 0 和 1（步长 1），0.4 落在中间偏 0 的地方。' },
      { w: [0, 0.4], done: [true, false], label: '量化第 1 个', note: '第 1 个权重取最近的格点 0。它只在样本 1 上有输入，所以样本 1 的输出少了 0.4，样本 2 不受影响。' },
      { w: [0, 0.4], done: [true, false], label: '（不补偿）', note: '各自取整不看输入，第 2 个权重原样不动，误差还是 0.40。' },
      { w: [0, 0], done: [true, true], label: '量化第 2 个', note: '第 2 个也取最近的格点 0。两条样本的输出都成了 0，误差 0.89。每个权重各自的误差都已经最小，输出误差却没有最小：GPTQ 走完是 0.63。' },
    ],
    gptq: [
      { w: [0.4, 0.4], done: [false, false], label: '原来的权重', note: '两个权重都是 0.4，输出就是原来的 [0.8, 0.4]，误差 0。格点只有 0 和 1（步长 1），0.4 落在中间偏 0 的地方。' },
      { w: [0, 0.4], done: [true, false], label: '量化第 1 个', note: '和各自取整一样：第 1 个权重取最近的格点 0，样本 1 的输出少了 0.4，误差 0.40。' },
      { w: [0, 0.6], done: [true, false], label: '补偿第 2 个', note: '还没量化的第 2 个权重加 0.2，变成 0.6：在第 1 个已经是 0 的前提下，这是让两条样本平方误差之和最小的值。误差从 0.40 降到 0.28。' },
      { w: [0, 1], done: [true, true], label: '量化第 2 个', note: '0.6 离 1 更近，取 1。最后误差 0.63，比各自取整的 0.89 小，但不是 0：补偿只能减小误差，不能保证消掉。' },
    ],
  };
  let mode: Mode = $state('gptq');
  let si = $state(0);
  let st = $derived(steps[mode][si]);
  let w = $derived(st.w);
  let y = $derived(out(w));
  let e = $derived(err(w));
  let finalOther = $derived(err(steps[mode === 'rtn' ? 'gptq' : 'rtn'][3].w));
  let comp = $derived(mode === 'gptq' && si >= 2);

  // Two drawings. Wide: weights and outputs side by side (560 units, shown at about 1.1×). Narrow, for phones: the
  // output panel goes under the weight panel (300 units, shown at about 0.88×); in the wide drawing the labels
  // shrank to about 5 px there. WY / OY = the rows of the weight and output panels.
  type Geo = { cls: string; VW: number; VH: number; L: number; R: number; BX: number; BW: number; WY: number[]; OY: number[]; hd2: [number, number] };
  const WIDE: Geo = { cls: 'wide', VW: 560, VH: 150, L: 60, R: 300, BX: 380, BW: 150, WY: [44, 104], OY: [44, 104], hd2: [455, 14] };
  const NARROW: Geo = { cls: 'narrow', VW: 300, VH: 256, L: 40, R: 284, BX: 70, BW: 180, WY: [44, 104], OY: [182, 218], hd2: [160, 154] };
  // number line: −0.15 to 1.15
  const nx = (g: Geo, v: number) => g.L + ((v + 0.15) / 1.3) * (g.R - g.L);
  // output bars: 0 to 1
  const bx = (g: Geo, v: number) => g.BX + v * g.BW;
</script>

{#snippet pl(g: Geo)}
  <svg viewBox="0 0 {g.VW} {g.VH}" class="pl {g.cls}" role="img" aria-label="两个权重分别是 {w[0]} 和 {w[1]}，两条样本的输出是 {y[0].toFixed(2)} 和 {y[1].toFixed(2)}，原来是 0.8 和 0.4">
    <defs>
      <marker id="gs-arr-{g.cls}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="arrhead" /></marker>
    </defs>
    <text x={(g.L + g.R) / 2} y="14" class="hd">权重和格点</text>
    <text x={g.hd2[0]} y={g.hd2[1]} class="hd">这一层的输出</text>
    {#each [0, 1] as j}
      <text x="10" y={g.WY[j] + 4} class="rl">w<tspan baseline-shift="sub" font-size="10">{j + 1}</tspan></text>
      <line x1={g.L} x2={g.R} y1={g.WY[j]} y2={g.WY[j]} class="axis" />
      {#each [0, 1] as gv}
        <line x1={nx(g, gv)} x2={nx(g, gv)} y1={g.WY[j] - 9} y2={g.WY[j] + 9} class="grid" />
        <text x={nx(g, gv)} y={g.WY[j] + 22} class="tk">{gv}</text>
      {/each}
      <circle cx={nx(g, 0.4)} cy={g.WY[j]} r="5" class="ghost" />
      <g class="mv" style="transform: translateX({nx(g, w[j])}px)">
        <circle cx="0" cy={g.WY[j]} r="6" class="dot" class:q={st.done[j]} />
        <text x="0" y={g.WY[j] - 12} class="val">{w[j].toFixed(1)}</text>
      </g>
    {/each}
    <!-- The arrow lands between the old and new position of w₂, clear of the value label above the dot -->
    <path d="M {nx(g, 0.4)} {g.WY[0] + 12} C {nx(g, 0.4) + 30} {g.WY[0] + 32}, {nx(g, 0.5)} {g.WY[1] - 32}, {nx(g, 0.5)} {g.WY[1] - 9}" class="comp" class:on={comp} marker-end="url(#gs-arr-{g.cls})" />
    <text x={nx(g, 0.62) + 8} y={(g.WY[0] + g.WY[1]) / 2 + 4} class="comp-t" class:on={comp}>+0.2</text>

    {#each [0, 1] as tt}
      <text x={g.BX - 10} y={g.OY[tt] + 4} class="rl end">样本 {tt + 1}</text>
      <line x1={bx(g, 0)} x2={bx(g, 0)} y1={g.OY[tt] - 12} y2={g.OY[tt] + 12} class="axis" />
      <rect x={bx(g, 0)} y={g.OY[tt] - 8} height="16" rx="2" class="bar" style="width: {Math.max(y[tt], 0) * g.BW}px" />
      <line x1={bx(g, Y[tt])} x2={bx(g, Y[tt])} y1={g.OY[tt] - 13} y2={g.OY[tt] + 13} class="ref" />
      <text x={bx(g, 1) + 6} y={g.OY[tt] + 4} class="ov num">{y[tt].toFixed(1)}</text>
    {/each}
    <text x={bx(g, 0.8)} y={g.OY[1] + 30} class="tk">虚线 = 原输出</text>
  </svg>
{/snippet}

<figure class="figure gs">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label="做法">
      <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'rtn'} onclick={() => (mode = 'rtn')}>各自取整（RTN）</button>
      <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'gptq'} onclick={() => (mode = 'gptq')}>GPTQ：量化一个，补偿后面的</button>
    </div>
    <div class="steps" role="group" aria-label="步骤">
      {#each steps[mode] as s, i}
        <button type="button" class="step-btn" aria-pressed={si === i} onclick={() => (si = i)}><span class="n">{i}</span>{s.label}</button>
      {/each}
      <button type="button" class="step-btn next" onclick={() => (si = (si + 1) % 4)}>{si === 3 ? '从头再来' : '下一步'}</button>
    </div>

    {@render pl(WIDE)}
    {@render pl(NARROW)}

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={e > 0.6}>{e.toFixed(2)}</span>
        <span class="k">输出误差 ‖ŵX − wX‖</span>
        <span class="k2">两条样本输出差的平方和再开方</span>
      </div>
      <div class="stat">
        <span class="v num">{(mode === 'rtn' ? err([0, 0]) : err([0, 1])).toFixed(2)}<small>对比 {finalOther.toFixed(2)}</small></span>
        <span class="k">这种做法走完三步的误差</span>
        <span class="k2">后面的小字是另一种做法走完的误差</span>
      </div>
      {#key `${mode}-${si}`}<p class="state" in:fade={t(2)}>{st.note}</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    示意数据（不是模型实测）：一行两个权重，两条校准输入。通道 1 只在样本 1 上有输入，通道 2 两条样本都有，所以样本 1 的输出是 w₁ + w₂，样本 2 是 w₂。格点固定在整数上（步长 1）。补偿量按 GPTQ 的公式算：δw₂ = −e₁ · [H⁻¹]₁₂ / [H⁻¹]₁₁ = −0.4 × (−0.5) / 1 = 0.2，其中 H = 2XXᵀ。脚本 scripts/gptq/two_columns.py。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .steps { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem; margin-top: 0.7rem; }
  .step-btn { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.65rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--soft); cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  .step-btn:active { transform: scale(0.97); }
  .step-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }
  .step-btn .n { font-size: 0.7rem; width: 1.1rem; height: 1.1rem; border-radius: 50%; display: inline-grid; place-items: center; border: 1px solid var(--line); }
  .step-btn.next { margin-left: 0.5rem; color: var(--ink); border-color: var(--soft); min-width: 5.5rem; justify-content: center; }

  .pl { display: block; width: 100%; max-width: 40rem; margin: 1.1rem auto 0; height: auto; overflow: visible; }
  .pl.narrow { display: none; }
  @container (max-width: 36rem) {
    .pl.wide { display: none; }
    .pl.narrow { display: block; max-width: 19rem; }
    .narrow .hd, .narrow .rl.end, .narrow .tk, .narrow .val, .narrow .comp-t, .narrow .ov { font-size: 12px; }
  }
  .hd { font-size: 11px; fill: var(--fig-text); text-anchor: middle; }
  .rl { font-size: 13px; fill: var(--fig-ink); font-family: 'KaTeX_Math', serif; font-style: italic; }
  .rl.end { text-anchor: end; font-family: var(--font-ui); font-style: normal; font-size: 11px; }
  .axis { stroke: var(--fig-line); stroke-width: 1; }
  .grid { stroke: var(--fig-ink); stroke-width: 1.5; }
  .tk { font-size: 10px; fill: var(--fig-text); text-anchor: middle; }
  .ghost { fill: none; stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 2 2; }
  .mv { transition: transform var(--dur-3) var(--ease-move); }
  .dot { fill: var(--surface); stroke: var(--fig-ink); stroke-width: 1.75; transition: fill var(--dur-2) var(--ease-out); }
  .dot.q { fill: var(--fig-ink); }
  .val { font-size: 10.5px; fill: var(--fig-ink); text-anchor: middle; font-variant-numeric: tabular-nums; }
  .comp { fill: none; stroke: var(--fig-soft); stroke-width: 1.25; stroke-dasharray: 3 2.5; opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .comp.on { opacity: 1; }
  .arrhead { fill: var(--fig-soft); }
  .comp-t { font-size: 11px; fill: var(--fig-ink); opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .comp-t.on { opacity: 1; }
  .bar { fill: var(--fig-ink); opacity: 0.8; transition: width var(--dur-3) var(--ease-move); }
  .ref { stroke: var(--fig-soft); stroke-width: 1.5; stroke-dasharray: 3 2; }
  .ov { font-size: 11px; fill: var(--fig-ink); }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.85rem; font-weight: 500; margin-left: 0.5rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: 1.5em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
