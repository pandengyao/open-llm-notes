<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  import data from './residual-depth.json';
  // A deep network at random init, untrained: what is left of two orthogonal inputs A and B after passing through L layers (illustrative, scripts/residual/depth_toy.py).
  // Plain stack: h ← RMSNorm(W·ReLU(h)), each layer replaces the whole vector; every layer normalizes, so the RMS stays at 1 and values neither vanish nor explode.
  // Residual: h ← h + 0.15·W2·ReLU(W1·RMSNorm(h)), each layer only adds an update onto the trunk.
  // The figure shows the result for the first set of random weights; the small readout text is the median over 32 sets. Dragging the layer count deepens the same network and the bars slide to new values; switching the stacking scheme is a different network, cross-faded as a whole.
  type Row = { L: number; self: number; pair: number; rms: number; ex_self: number; ex_pair: number; outA: number[]; outB: number[] };
  const modes = data.modes as unknown as Record<'plain' | 'res', Row[]>;
  const stops: number[] = data.stops;
  let mode: 'plain' | 'res' = $state('plain');
  let step = $state(3);
  let dragging = $state(false);
  let row = $derived(modes[mode][step]);
  const D = data.d;
  const W = 300, X0 = 92, X1 = 420, BW = W / D;
  const K = 13, CLIP = 2.9;
  const rowsY = [62, 170];
  const h = (v: number) => Math.max(-CLIP, Math.min(CLIP, v)) * K;
  const f2 = (x: number) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2);
  let lost = $derived(row.ex_pair > 0.9);
</script>

<figure class="figure rd" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="modes" role="radiogroup" aria-label="怎么堆">
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'plain'} onclick={() => (mode = 'plain')}>普通堆叠：每层整个换掉</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'res'} onclick={() => (mode = 'res')}>残差：每层只加一个改动量</button>
      </div>
      <div class="slider">
        <label class="lab" for="rd-l">层数</label>
        <div class="track-wrap">
          <input id="rd-l" type="range" min="0" max={stops.length - 1} step="1" bind:value={step} aria-valuetext="{stops[step]} 层"
            onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
          <div class="ticks" aria-hidden="true">
            {#each stops as v, i}<span class:on={i === step} style="left: {(i / (stops.length - 1)) * 100}%">{v}</span>{/each}
          </div>
        </div>
        <output class="num" for="rd-l">{stops[step]}</output>
      </div>
    </div>

    <svg viewBox="0 0 740 232" class="strips" role="img" aria-label="穿过 {stops[step]} 层以后，输出和自己输入的余弦 {f2(row.ex_self)}，两个输出之间的余弦 {f2(row.ex_pair)}">
      <text x={X0 + W / 2} y="16" class="head">输入（两个互相垂直的向量）</text>
      <text x={X1 + W / 2} y="16" class="head">穿过 {stops[step]} 层以后</text>
      {#each [0, 1] as r}
        {@const y = rowsY[r]}
        {@const inp = r === 0 ? data.A : data.B}
        <text x="40" y={y + 5} class="name">{r === 0 ? 'A' : 'B'}</text>
        <line x1={X0 - 4} x2={X0 + W + 4} y1={y} y2={y} class="base" />
        <line x1={X1 - 4} x2={X1 + W + 4} y1={y} y2={y} class="base" />
        {#each inp as v, i}
          <rect x={X0 + i * BW + 0.8} y={v >= 0 ? y - h(v) : y} width={BW - 1.6} height={Math.abs(h(v))} rx="1" class="bar in" />
        {/each}
        {#key mode}
          <g in:fade={t(2)}>
            {#each (r === 0 ? row.outA : row.outB) as v, i}
              <rect x={X1 + i * BW + 0.8} y={y - K} width={BW - 1.6} height={K} rx="1" class="bar out" class:bad={lost}
                style="transform-origin: 0 {y}px; transform: scaleY({h(v) / K})" />
            {/each}
          </g>
        {/key}
      {/each}
      <path d="M {X0 + W + 14} 116 H {X1 - 14}" class="arrow" marker-end="url(#rd-arrow)" />
      <text x={(X0 + W + X1) / 2} y="106" class="mid">{stops[step]} 层</text>
      <defs><marker id="rd-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M 0 0.5 L 7.5 4 L 0 7.5 Z" class="arrow-head" /></marker></defs>
    </svg>

    <div class="readout">
      <div class="stat">
        <span class="v num">{f2(row.ex_self)}</span>
        <span class="k">输出 A 和输入 A 的余弦</span>
        <span class="k2">1 是方向没变，0 是方向正交；32 个随机网络的中位数 {f2(row.self)}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={lost}>{f2(row.ex_pair)}</span>
        <span class="k">输出 A 和输出 B 的余弦</span>
        <span class="k2">输入时是 0；越接近 1，两个输出的方向越难区分。中位数 {f2(row.pair)}</span>
      </div>
      <div class="stat">
        <span class="v num">{row.rms.toFixed(2)}</span>
        <span class="k">输出的均方根</span>
        <span class="k2">输入是 1。数值没有消失，也没有爆炸</span>
      </div>
      {#key mode + step}
        <p class="state" class:bad={lost} in:fade={t(2)}>
          {#if mode === 'plain' && stops[step] === 1}
            只过 1 层，输出的方向就和输入几乎正交（每层都整个换掉向量），方向变了不等于丢了信息；A、B 的输出还分得开。往右拖，看更深时会怎样。
          {:else if mode === 'plain' && !lost}
            {stops[step]} 层以后，两个本来垂直的输入，输出的余弦已经到 {f2(row.ex_pair)}：越来越像同一个向量。
          {:else if mode === 'plain'}
            {stops[step]} 层以后，A 和 B 的输出方向几乎一样：这个没训练过的网络对这两个输入的区分已经很弱。均方根一直是 1，问题不在数值大小。
          {:else if stops[step] <= 16}
            每层只加一个小改动，{stops[step]} 层以后输出仍然主要是输入本身，A、B 也分得开。切回“普通堆叠”比一比。
          {:else}
            {stops[step]} 层的改动累积起来，输出离输入远了一些（余弦 {f2(row.ex_self)}），A、B 仍分得开；训练会决定每层加什么。
          {/if}
        </p>
      {/key}
    </div>
  </div>
  <figcaption class="caption">
    示意：宽 48 维、随机初始化、没训练过的网络，权重按 He 初始化，不加偏置。普通堆叠每层是“线性变换 + ReLU + RMSNorm”；残差每层是 Pre-Norm 的两层小网络，输出乘 0.15 再加回主干。图上是一套随机权重的结果，小字是 32 套的中位数。脚本在 scripts/residual/depth_toy.py。
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 0.9rem; }
  .modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 3.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); font-weight: 650; }

  .strips { display: block; width: 100%; max-width: 46rem; margin: 0.6rem auto 0; overflow: visible; }
  .head { font-size: 12.5px; fill: var(--soft); text-anchor: middle; }
  .name { font-size: 15px; fill: var(--ink); text-anchor: middle; font-family: var(--font-serif); }
  .mid { font-size: 12px; fill: var(--soft); text-anchor: middle; }
  .base { stroke: var(--fig-line); stroke-width: 1; }
  .arrow { stroke: var(--fig-soft); stroke-width: 1.3; fill: none; }
  .arrow-head { fill: var(--fig-soft); }
  .bar.in { fill: color-mix(in srgb, var(--fig-ink) 40%, var(--surface)); }
  .bar.out { fill: var(--fig-ink); transition: transform var(--dur-3) var(--ease-move), fill var(--dur-2) var(--ease-out); }
  .bar.out.bad { fill: color-mix(in srgb, var(--c-bad) 55%, var(--surface)); }
  :global([data-theme='dark']) .bar.out { fill: color-mix(in srgb, var(--fig-ink) 80%, var(--surface)); }
  :global([data-theme='dark']) .bar.out.bad { fill: color-mix(in srgb, var(--c-bad) 60%, var(--surface)); }
  .rd.dragging .bar.out { transition-duration: 0ms; }

  .readout { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); line-height: 1.5; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
</style>
