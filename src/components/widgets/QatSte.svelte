<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  // Minimal QAT example, with the same two-weight data as the GPTQ page. The forward pass uses the quantized q(w); two algorithms for the backward pass:
  //   true derivative: round's derivative is 0 almost everywhere, so the gradient is 0 and the float weights never move;
  //   STE: treat dq/dw as 1, gradient = 2 (q(w)X − Y) Xᵀ, and the float weights update as usual.
  // Hand-built illustrative data (scripts/qat/ste_toy.py): W₀ = [0.4, 0.4], sample 1's output = w₁ + w₂, sample 2's = w₂, target Y = [0.8, 0.4].
  // Grid step 1; the loss is the squared error between this layer's output and the original output (real QAT uses the whole model's training loss).
  // The learning rate follows a cosine schedule from 0.15 to 0 over 40 steps.
  type Mode = 'real' | 'ste';
  const Y = [0.8, 0.4];
  const STEPS = 40, LR0 = 0.15;
  const q = (w: number[]) => w.map((a) => Math.max(-1, Math.min(1, Math.round(a))));
  const out = (w: number[]) => [w[0] + w[1], w[1]];
  const err = (w: number[]) => Math.hypot(...out(w).map((v, i) => v - Y[i]));
  function path(mode: Mode) {
    let w = [0.4, 0.4];
    const ps = [w];
    for (let s = 0; s < STEPS; s++) {
      if (mode === 'ste') {
        const r = out(q(w)).map((v, i) => v - Y[i]);
        const g = [2 * r[0], 2 * (r[0] + r[1])];
        const lr = LR0 * 0.5 * (1 + Math.cos((Math.PI * s) / STEPS));
        w = [w[0] - lr * g[0], w[1] - lr * g[1]];
      }
      ps.push(w);
    }
    return ps;
  }
  const PATHS: Record<Mode, number[][]> = { real: path('real'), ste: path('ste') };
  const CELLS = [[0, 0], [1, 0], [0, 1], [1, 1]];

  let mode: Mode = $state('ste');
  let step = $state(0);
  let dragging = $state(false);
  let ps = $derived(PATHS[mode]);
  let w = $derived(ps[step]);
  let qw = $derived(q(w));
  let e = $derived(err(qw));
  let hops = $derived(ps.slice(1, step + 1).filter((p, i) => q(p).join() !== q(ps[i]).join()).length);
  let lr = $derived(step === 0 ? LR0 : LR0 * 0.5 * (1 + Math.cos((Math.PI * (step - 1)) / STEPS)));

  // plane: w₁ and w₂ from −0.15 to 1.15
  const S = 230, P0 = 34, LO = -0.15, HI = 1.15;
  const px = (v: number) => P0 + ((v - LO) / (HI - LO)) * S;
  const py = (v: number) => P0 + S - ((v - LO) / (HI - LO)) * S;
  let trail = $derived(ps.slice(0, step + 1).map((p) => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' '));
  const cellLabel = (c: number[]) => `[${c[0]}, ${c[1]}]`;
  let note = $derived.by(() => {
    if (mode === 'real') return step === 0
      ? '前向用的是 q(w) = [0, 0]，误差 0.89。round 在每个格子里是平的，导数是 0，反向传回来的梯度也是 0。'
      : `走了 ${step} 步，浮点权重还是 [0.40, 0.40]：每一步的梯度都是 0，权重一步也没动。用真实导数训练，量化后的模型什么也学不到。`;
    if (step === 0) return '起点和 RTN 一样：浮点权重 [0.4, 0.4]，前向取到格点 [0, 0]，误差 0.89。STE 把取整的导数当成 1，梯度照常传给浮点权重。';
    if (step <= 3) return `第 ${step} 步：梯度按前向的误差推动浮点权重，学习率还大，一步就跨过了取整的边界，前向取到 ${cellLabel(qw)}，误差 ${e.toFixed(2)}。`;
    if (step < STEPS) return `第 ${step} 步：浮点权重被推到 0.5 的边界附近来回跳，前向用的格点已经换了 ${hops} 次（现在是 ${cellLabel(qw)}）。学习率在变小（${lr.toFixed(3)}），跳的幅度跟着变小。`;
    return `学习率降到 0，停在 ${cellLabel(qw)}，误差 ${e.toFixed(2)}：这是 4 个格点组合里最好的一个，RTN 的 [0, 0] 是 0.89。浮点权重停在 [${w[0].toFixed(2)}, ${w[1].toFixed(2)}]，紧贴着取整的边界。`;
  });
</script>

<figure class="figure qs" class:dragging>
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label="反向传播用哪种导数">
      <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'real'} onclick={() => (mode = 'real')}>用 round 的真实导数</button>
      <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'ste'} onclick={() => (mode = 'ste')}>STE：把导数当成 1</button>
    </div>
    <div class="slider">
      <label class="lab" for="qs-s">训练步数</label>
      <input id="qs-s" type="range" min="0" max={STEPS} step="1" bind:value={step} aria-valuetext="第 {step} 步"
        onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
      <output class="num" for="qs-s">{step}</output>
    </div>

    <div class="row">
      <svg viewBox="0 0 {P0 + S + 12} {P0 + S + 30}" class="plane" role="img" aria-label="浮点权重 [{w[0].toFixed(2)}, {w[1].toFixed(2)}]，前向用的格点 {cellLabel(qw)}，误差 {e.toFixed(2)}">
        {#each CELLS as c}
          {@const x0 = px(Math.max(LO, c[0] - 0.5))}
          {@const x1 = px(Math.min(HI, c[0] + 0.5))}
          {@const y0 = py(Math.min(HI, c[1] + 0.5))}
          {@const y1 = py(Math.max(LO, c[1] - 0.5))}
          <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} class="cell" class:on={qw[0] === c[0] && qw[1] === c[1]} />
          <text x={px(c[0])} y={py(c[1]) - 4} class="cl">q = {cellLabel(c)}</text>
          <text x={px(c[0])} y={py(c[1]) + 11} class="ce">误差 {err(c).toFixed(2)}</text>
        {/each}
        <line x1={px(0.5)} x2={px(0.5)} y1={py(HI)} y2={py(LO)} class="edge" />
        <line x1={px(LO)} x2={px(HI)} y1={py(0.5)} y2={py(0.5)} class="edge" />
        {#each [0, 0.5, 1] as v}
          <text x={px(v)} y={P0 + S + 14} class="tk">{v}</text>
          <text x={P0 - 6} y={py(v) + 3.5} class="tk end">{v}</text>
        {/each}
        <text x={P0 + S / 2} y={P0 + S + 28} class="ax">浮点权重 w₁</text>
        <text x={8} y={P0 - 12} class="ax start">w₂</text>
        <polyline points={trail} class="trail" />
        <circle cx={px(0.4)} cy={py(0.4)} r="3" class="start" />
        <g class="mv" style="transform: translate({px(w[0])}px, {py(w[1])}px)"><circle r="5.5" class="dot" /></g>
      </svg>

      <div class="readout">
        <div class="stat">
          <span class="v num">[{w[0].toFixed(2)}, {w[1].toFixed(2)}]</span>
          <span class="k">浮点权重 w（训练时一直存着）</span>
          <span class="k2">起点 [0.40, 0.40]</span>
        </div>
        <div class="stat">
          <span class="v num">{cellLabel(qw)}</span>
          <span class="k">前向实际用的 q(w)</span>
          <span class="k2">格点换了 {hops} 次</span>
        </div>
        <div class="stat">
          <span class="v num" class:bad={e > 0.8}>{e.toFixed(2)}</span>
          <span class="k">前向的输出误差</span>
          <span class="k2">RTN 是 0.89；最好的格点组合是 0.45</span>
        </div>
      </div>
    </div>
    {#key `${mode}-${step === 0 ? 0 : step <= 3 ? step : step < STEPS ? 'mid' : 'end'}`}<p class="state" in:fade={t(2)}>{note}</p>{/key}
  </div>
  <figcaption class="caption">
    示意数据（不是模型实测），和 GPTQ 页同一组两权重例子：样本 1 的输出是 w₁ + w₂，样本 2 是 w₂，原输出 [0.8, 0.4]，格点步长 1。每个方格是一个“取整以后落到同一组格点”的区域，方格里写的是前向用这组格点时的输出误差。损失取这一层的输出平方误差（真正的 QAT 用整个模型的训练损失）；学习率按余弦从 0.15 降到 0，共 40 步。换成 0.1 或 0.2，最后停在 [0, 1]（误差 0.63），也比 RTN 好，但没有落到最好的格子。脚本 scripts/qat/ste_toy.py。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .slider { max-width: 34rem; margin: 0.9rem auto 0; display: grid; grid-template-columns: auto 1fr 2.5rem; align-items: center; gap: 1rem; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider input { width: 100%; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .row { display: grid; grid-template-columns: minmax(0, 20rem) minmax(0, 1fr); gap: 2rem; align-items: center; max-width: 46rem; margin: 1rem auto 0; }
  .plane { width: 100%; height: auto; overflow: visible; }
  .cell { fill: var(--surface); stroke: var(--fig-line); stroke-width: 1; transition: fill var(--dur-2) var(--ease-out); }
  .cell.on { fill: var(--fig-fill); }
  .cl { font-size: 10.5px; fill: var(--fig-ink); text-anchor: middle; }
  .ce { font-size: 10px; fill: var(--fig-text); text-anchor: middle; font-variant-numeric: tabular-nums; }
  .edge { stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 3 3; }
  .tk { font-size: 9.5px; fill: var(--fig-text); text-anchor: middle; }
  .tk.end { text-anchor: end; }
  .ax { font-size: 10.5px; fill: var(--fig-text); text-anchor: middle; }
  .ax.start { text-anchor: start; }
  .trail { fill: none; stroke: var(--fig-soft); stroke-width: 1; opacity: 0.7; }
  .start { fill: none; stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 2 2; }
  .mv { transition: transform var(--dur-3) var(--ease-move); }
  .qs.dragging .mv { transition-duration: 0ms; }
  .dot { fill: var(--fig-ink); }

  .readout { display: flex; flex-direction: column; gap: 0.9rem; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 1.7rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }
  .state { max-width: 44rem; min-height: calc(1.7em * 3); margin: 1rem auto 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 34rem) {
    .row { grid-template-columns: minmax(0, 1fr); gap: 0.75rem; }
    .plane { max-width: 20rem; margin-inline: auto; }
    .readout { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
