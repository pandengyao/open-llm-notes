<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  // MoE routing collapse and bias-based balancing (illustrative simulation). Uses the same random numbers and parameters as scripts/moe-routing/collapse_sim.py, so the numbers should match.
  // Only one mechanism is kept: the more tokens an expert receives, the "better it learns" and the higher it scores at the next step (rich get richer).
  // - 8 experts, 2 chosen per token; 256 tokens per step, 300 training steps.
  // - Score s = x·e_i + q_i: x is 8-dim standard normal, e_i is the expert centroid (×0.3), and q_i tracks 1.0 × (load / mean − 1) at rate 0.1.
  // - The bias b_i is added only for selection (pick the two with the highest s + b), never to the output weights; after each step, b is decreased by γ for experts loaded above the mean and increased by γ for those below
  //   (DeepSeek-V3, arXiv 2412.19437 §2.1.2). The slider changes only γ.
  const E = 8, K = 2, D = 8, T = 256, STEPS = 300, ETA = 0.1, A = 1.0;
  const stops = [0, 0.005, 0.01, 0.02, 0.05, 0.1];
  let gi = $state(0);
  let gamma = $derived(stops[gi]);
  let dragging = $state(false);

  function rng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  function gauss(r: () => number) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  type Run = { load: number[]; b: number[]; hist: number[] };
  function run(g: number, seed = 2024): Run {
    const r = rng(seed);
    const e = Array.from({ length: E }, () => Array.from({ length: D }, () => gauss(r) * 0.3));
    let q = new Array(E).fill(0), b = new Array(E).fill(0), last: number[] = [];
    const hist: number[] = [];
    const avg = (T * K) / E;
    const idx = Array.from({ length: E }, (_, i) => i);
    for (let step = 0; step < STEPS; step++) {
      const load = new Array(E).fill(0);
      for (let t = 0; t < T; t++) {
        const x = Array.from({ length: D }, () => gauss(r));
        const s = e.map((ei, i) => { let a = 0; for (let j = 0; j < D; j++) a += x[j] * ei[j]; return a + q[i]; });
        const sel = [...idx].sort((i, j) => -(s[i] + b[i]) + (s[j] + b[j])).slice(0, K);
        for (const i of sel) load[i]++;
      }
      q = q.map((v, i) => (1 - ETA) * v + ETA * A * ((load[i] / (T * K)) * E - 1));
      b = b.map((v, i) => (load[i] > avg ? v - g : load[i] < avg ? v + g : v));
      hist.push(Math.max(...load) / avg);
      last = load;
    }
    return { load: last, b, hist };
  }
  // compute each γ setting only once
  const cache = new Map<number, Run>();
  let res = $derived.by(() => { if (!cache.has(gamma)) cache.set(gamma, run(gamma)); return cache.get(gamma)!; });
  // Precompute the other settings when idle (about 0.15 s each), so dragging the slider doesn't stutter
  $effect(() => {
    let i = 0;
    const next = () => { while (i < stops.length && cache.has(stops[i])) i++; if (i >= stops.length) return; cache.set(stops[i], run(stops[i])); setTimeout(next, 30); };
    const id = setTimeout(next, 300);
    return () => clearTimeout(id);
  });
  // Bar height: the share of tokens this expert received (2 chosen per token, so the mean is 2/8 = 25%, the max 100%)
  let share = $derived(res.load.map((l) => l / T));
  let peak = $derived(Math.max(...res.load) / ((T * K) / E));
  let idle = $derived(res.load.filter((l) => l / (T * K) < 0.02).length);
  let prevG = $state(0);
  function pick(i: number) { prevG = gamma; gi = i; }

  // Line of "busiest / mean" over training: 300 steps
  const W = 260, H = 56, MAXR = 4;
  let line = $derived(res.hist.map((v, s) => `${s === 0 ? 'M' : 'L'} ${((s / (STEPS - 1)) * W).toFixed(1)} ${(H - (Math.min(v, MAXR) / MAXR) * H).toFixed(1)}`).join(' '));
  const fmtG = (g: number) => (g === 0 ? '0（不加偏置）' : String(g));

  function restoreDefaults() {
    gi = 0;
    prevG = 0;
    dragging = false;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure mrb" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab" for="mrb-g">偏置每步调多少 γ</label>
        <div class="track-wrap">
          <input id="mrb-g" type="range" min="0" max={stops.length - 1} step="1" value={gi} oninput={(e) => pick(+(e.currentTarget as HTMLInputElement).value)} aria-valuetext="γ = {gamma}"
            onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
          <div class="ticks" aria-hidden="true">
            {#each stops as v, i}<span class:on={i === gi} style="left: {(i / (stops.length - 1)) * 100}%">{v}</span>{/each}
          </div>
        </div>
        <output class="num" for="mrb-g">{gamma}</output>
      </div>
    </div>

    <div class="chart" role="img" aria-label="训练 300 步后 8 个专家各自收到的 token 比例，最忙的是平均的 {peak.toFixed(2)} 倍">
      <div class="plot">
        <i class="even" style="bottom: 25%"><span>平均 25%</span></i>
        {#each share as p, i}
          <div class="col">
            <span class="pct num" style="bottom: calc({Math.max(p * 100, 0.8)}% + 4px)">{Math.round(p * 100)}%</span>
            <div class="bar" class:bad={p > 0.5} class:idle={res.load[i] / (T * K) < 0.02} style="height: {Math.max(p * 100, 0.8)}%"></div>
          </div>
        {/each}
      </div>
      <div class="names">
        {#each share as _, i}<span>专家 {i + 1}<small class="num">b = {res.b[i] >= 0 ? '+' : '−'}{Math.abs(res.b[i]).toFixed(2)}</small></span>{/each}
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={peak > 2}>{peak.toFixed(2)}<small>倍</small></span>
        <span class="k">最忙的专家是平均的几倍</span>
        <span class="k2">第 300 步；1 倍是完全均匀，4 倍是两个专家包下所有 token</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={idle > 0}>{idle}<small>个</small></span>
        <span class="k">几乎闲着的专家</span>
        <span class="k2">分到的不到全部选择的 2%</span>
      </div>
      <div class="stat trend">
        <svg viewBox="-2 -4 {W + 4} {H + 18}" class="spark" aria-hidden="true">
          <line x1="0" x2={W} y1={H - H / MAXR} y2={H - H / MAXR} class="one" />
          <path d={line} class="trace" />
          <text x="0" y={H + 13} class="ax">第 1 步</text>
          <text x={W} y={H + 13} class="ax end">第 300 步</text>
        </svg>
        <span class="k">训练过程中“最忙 / 平均”怎么变</span>
        <span class="k2">虚线是 1 倍</span>
      </div>
      {#key gi}<p class="state">
        {#if gamma === 0}
          不做均衡：开头哪个专家碰巧多分到一点，它就学得更好、下一步分数更高，几十步以后两个专家包下了全部 token，其余 6 个几乎收不到训练信号。这就是路由坍缩。
        {:else if peak > 2}
          {prevG !== gamma ? `γ 从 ${prevG} 改成 ${gamma}：` : ''}偏置调得太慢，追不上“富者越富”的速度，负载还是集中在少数专家上。偏置只改挑选，不改输出权重。
        {:else}
          {prevG !== gamma ? `γ 从 ${prevG} 改成 ${gamma}：` : ''}每一步给忙的专家减一点偏置、给闲的加一点，8 个专家都分到了 token。偏置只加在挑选上，被选中以后乘输出的权重仍然用原来的分数。
        {/if}
      </p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    示意模拟，不是真实模型的训练：8 个专家、每个 token 选 2 个、每步 256 个 token、共 300 步；为了只看路由，把“被选得多 → 学得更好 → 分数更高”简化成每个专家一个随负载变化的分数加成。偏置的更新规则照 DeepSeek-V3 论文 §2.1.2：负载高于平均减 γ，低于平均加 γ。柱子是第 300 步每个专家收到的 token 比例（每个 token 选两个，所以平均是 25%）。γ 的数值只在这个模拟里有意义，DeepSeek-V3 用的是 0.001（§4.2）。同一套数字可以用仓库里的 scripts/moe-routing/collapse_sim.py 复算。
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 3.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .chart { max-width: 40rem; margin: 1rem auto 0; }
  .plot { position: relative; height: 10rem; display: grid; grid-template-columns: repeat(8, 1fr); gap: 0.9rem; border-bottom: 1px solid var(--fig-line); }
  .even { position: absolute; left: 0; right: 0; border-top: 1.5px dashed var(--fig-soft); pointer-events: none; }
  .even span { position: absolute; right: 0; top: -1.2rem; font-size: 0.7rem; color: var(--soft); font-style: normal; }
  .col { position: relative; display: flex; align-items: flex-end; }
  .bar { width: 100%; background: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); border-radius: 5px 5px 1px 1px; transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .bar.idle { background: var(--fig-fill); box-shadow: inset 0 0 0 1px var(--fig-line); }
  .bar.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .pct { position: absolute; left: 0; right: 0; text-align: center; font-size: 0.74rem; color: var(--soft); transition: bottom var(--dur-3) var(--ease-move); }
  .mrb.dragging .bar, .mrb.dragging .pct { transition-duration: 0ms; }
  .names { display: grid; grid-template-columns: repeat(8, 1fr); gap: 0.9rem; margin-top: 0.4rem; }
  .names span { display: flex; flex-direction: column; align-items: center; font-size: 0.76rem; color: var(--text); white-space: nowrap; }
  .names small { font-size: 0.68rem; color: var(--soft); }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .spark { width: 100%; height: auto; max-height: 4.6rem; display: block; }
  .spark .trace { fill: none; stroke: var(--fig-ink); stroke-width: 1.5; }
  .spark .one { stroke: var(--fig-soft); stroke-dasharray: 3 3; stroke-width: 1; }
  /* Drawing units: in the three-column readout the sparkline is shown at 0.7–0.8×, so 14 units render at 10–11 px */
  .spark .ax { font-size: 14px; fill: var(--fig-text); }
  .spark .end { text-anchor: end; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 34rem) {
    .chart { padding-inline: 0.15rem; }
    .plot, .names { grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 0.28rem; }
    .names span { text-align: center; white-space: normal; font-size: 0.69rem; }
    .names small { font-size: 0.62rem; }
    .pct { font-size: 0.65rem; }
    /* A third of the width left the sparkline about 80 px wide (its labels about 3 px); it takes a row of its own */
    .readout { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .trend { grid-column: 1 / -1; }
    .spark { max-width: 18rem; }
    .spark .ax { font-size: 11px; }
  }
</style>
