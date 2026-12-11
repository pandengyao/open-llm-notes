<script lang="ts">
  // The state is a 128 × 128 matrix. Write n random (key, value) pairs into it in order, then read back with each key and see how far off each one is.
  // Only one variable changes: how many pairs are written. Two write rules side by side: plain accumulation (linear attention) and the delta rule (α = β = 1, no decay).
  // Data from scripts/gated-deltanet/delta_widgets.py: keys are random unit vectors, value components are i.i.d. standard normal, averaged over 16 random seeds,
  // split by write order into at most 32 segments, one bar per segment (earliest writes on the left, most recent on the right).
  import data from './DeltaCapacity.json';
  import { appear } from '../../lib/motion';

  const ns: number[] = data.n;
  let ni = $state(2); // default 128 pairs: exactly the dimension
  let n = $derived(ns[ni]);
  let sum = $derived(data.sum[ni] as number[]);
  let delta = $derived(data.delta[ni] as number[]);
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  let recent = $derived(mean(delta.slice(-Math.max(1, Math.round(delta.length / 8)))));
  let oldest = $derived(delta[0]);
  const pct = (x: number) => `${Math.round(x * 100)}`;

  // Layout: two rows of bar charts, y-axis 0 to 200%, a dashed line at 100% (as bad as reading back nothing at all)
  const X0 = 166, X1 = 576, H = 76, TOP = [30, 146];
  const Y = (row: number, e: number) => TOP[row] + H - (Math.min(e, 2) / 2) * H;
  let bw = $derived((X1 - X0) / sum.length);
</script>

<figure class="figure dc">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label="写入多少对">
      <span class="lab">依次写入</span>
      {#each ns as v, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={ni === i} onclick={() => (ni = i)}>{v} 对</button>
      {/each}
    </div>

    <svg viewBox="0 0 600 252" class="pic" role="img" aria-label="写入 {n} 对以后，直接累加平均差 {pct(mean(sum))}%，delta 规则平均差 {pct(mean(delta))}%，最近写入的八分之一平均差 {pct(recent)}%">
      {#each ['直接累加', 'delta 规则'] as label, row}
        <text x="8" y={TOP[row] + 30} class="rlab">{label}</text>
        <text x="8" y={TOP[row] + 47} class="rsub">{row === 0 ? 'S ← S + v kᵀ' : 'S ← S + (v − S k) kᵀ'}</text>
        <line x1={X0} y1={TOP[row] + H} x2={X1} y2={TOP[row] + H} class="axis" />
        <line x1={X0} y1={Y(row, 1)} x2={X1} y2={Y(row, 1)} class="ref" />
        <text x={X0 - 6} y={Y(row, 1) + 4} class="tick">100%</text>
        <text x={X0 - 6} y={TOP[row] + H + 4} class="tick">0</text>
        {#key n}
          <g in:appear={{ d: 2 }}>
            {#each row === 0 ? sum : delta as e, i}
              <rect x={X0 + i * bw + bw * 0.14} y={Y(row, e)} width={bw * 0.72} height={Math.max(0.6, TOP[row] + H - Y(row, e))} rx="1.5" class="bar" class:bad={e > 1.1} />
            {/each}
          </g>
        {/key}
      {/each}
      <text x={X0} y="240" class="tick start">← 最早写入的</text>
      <text x={X1} y="240" class="tick end">最近写入的 →</text>
      <text x={(X0 + X1) / 2} y="240" class="tick mid">每根柱子 = 一段写入的平均读回误差</text>
    </svg>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={mean(sum) > 1.1}>{pct(mean(sum))}<small>%</small></span>
        <span class="k">直接累加：平均差多少</span>
        <span class="k2">新旧一视同仁，所有记录一起变糊</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={mean(delta) > 1.1}>{pct(mean(delta))}<small>%</small></span>
        <span class="k">delta 规则：平均差多少</span>
        <span class="k2">最早写入的那段差 {pct(oldest)}%</span>
      </div>
      <div class="stat">
        <span class="v num">{pct(recent)}<small>%</small></span>
        <span class="k">delta 规则：最近 1/8 差多少</span>
        <span class="k2">最后一对为 0%，因为这里 key 是单位向量、β = 1</span>
      </div>
      <p class="state">
        {#if n <= 16}
          只写 16 对，远少于 128 维。累加时每条读回来都混着其余 15 条的残影；delta 规则写每一对之前先扣掉旧内容的“预测”，越晚写的越准。
        {:else if n < 128}
          写 {n} 对。累加的误差在所有位置一样高；delta 规则的误差从左往右下降：每次写入都会把和新 key 不正交的旧记录改掉一点，越早写的被改的次数越多。
        {:else if n === 128}
          写满 128 对，正好等于维度。累加已经接近 100%，读回来的东西和什么都没读差不多；delta 规则最近写入的八分之一平均差 {pct(recent)}%，比早期的低得多，最早写入的已经被覆盖。
        {:else}
          写 {n} 对，超过了维度。累加的残影比信号还大（超过 110% 的画成红色，比什么都不读还差）；delta 规则最近写入的那些误差仍然最低（最近八分之一平均差 {pct(recent)}%），早先的被新的顶掉。它自动变成“新的优先”，但只能存约 128 对。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    d = 128；key 是随机单位向量，value 的各分量独立、均值 0、方差 1；delta 规则取 β = 1、不衰减（α = 1）。每一种写入条数用 16 个随机种子取平均，差多少 = ‖S k − v‖ ÷ ‖v‖，100% 相当于什么都没读出来，超过 110% 的柱子画成红色。真实模型里 key、value 和 β 是学出来的，不是随机数，这里只看两种写法本身的差别。脚本：scripts/gated-deltanet/delta_widgets.py。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.4rem; }
  .pick .lab { font-size: 0.86rem; color: var(--soft); margin-right: 0.4rem; }
  .pic { display: block; width: 100%; max-width: 44rem; margin: 1rem auto 0; height: auto; }
  .rlab { font-family: var(--font-ui); font-size: 13px; font-weight: 650; fill: var(--ink); }
  .rsub { font-family: var(--font-ui); font-size: 10.5px; fill: var(--fig-text); }
  .axis { stroke: var(--fig-line); stroke-width: 1; }
  .ref { stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 3 3; }
  .tick { font-family: var(--font-ui); font-size: 10.5px; fill: var(--fig-text); text-anchor: end; }
  .tick.start { text-anchor: start; }
  .tick.end { text-anchor: end; }
  .tick.mid { text-anchor: middle; }
  .bar { fill: var(--fig-ink); fill-opacity: 0.62; }
  .bar.bad { fill: var(--c-bad); fill-opacity: 0.18; stroke: var(--c-bad); stroke-width: 1.5; }

  .readout { max-width: 42rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
