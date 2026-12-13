<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  // LayerNorm and RMSNorm differ by one step: whether the mean is subtracted. The same 16-dim vector x = s·(u + μ), where u is a fixed pattern (mean 0, std 1).
  // Two tabs, each changing only one variable:
  //   Scale: s from 0.1 to 100. Neither normalization's output changes (both only see relative magnitudes); only the input itself changes.
  //   Shift: μ from 0 to 4. LayerNorm subtracts the mean, so its output is unchanged; RMSNorm doesn't, so its output drifts and its ups and downs get flattened.
  // Cosine between the two outputs' directions = ‖x − mean‖ / ‖x‖ = √(1 − (mean/RMS)²). γ = 1; eps is not drawn.
  // Measured on Qwen3-0.6B-Base (scripts/rmsnorm/qwen_norm_probe.py): at the inputs of all 57 RMSNorms, the per-site median of |mean|/RMS is 0.013–0.042,
  // the max 99th percentile is 0.092; before multiplying by the learnable scale γ, the direction cosine between the two normalizations of the same vector is at least 0.995.
  const u0 = [-1.6, -0.9, -0.4, -0.1, 0.2, 0.5, 0.8, 1.1, -1.2, 0.35, 0.95, -0.55, 1.35, -0.2, 0.05, 0.7];
  const m0 = u0.reduce((a, b) => a + b, 0) / u0.length;
  const s0 = Math.sqrt(u0.reduce((a, b) => a + (b - m0) ** 2, 0) / u0.length);
  const u = u0.map((x) => (x - m0) / s0);
  const N = u.length;
  const tabs = [
    { id: 'scale', label: '整体放大', lab: '放大倍数', stops: [0.1, 0.3, 1, 3, 10, 30, 100], def: 2 },
    { id: 'shift', label: '整体平移', lab: '均值 μ', stops: [0, 0.04, 0.1, 0.25, 0.5, 1, 2, 4], def: 0 },
  ] as const;
  let ti = $state(0);
  let steps = $state([2, 0]);
  let dragging = $state(false);
  let tab = $derived(tabs[ti]);
  let val = $derived(tab.stops[steps[ti]]);
  let s = $derived(ti === 0 ? val : 1);
  let mu = $derived(ti === 1 ? val : 0);
  let x = $derived(u.map((v) => s * (v + mu)));
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const rmsOf = (v: number[]) => Math.sqrt(v.reduce((a, b) => a + b * b, 0) / v.length);
  let ln = $derived.by(() => { const m = mean(x); const c = x.map((v) => v - m); const r = rmsOf(c); return c.map((v) => v / r); });
  let rms = $derived.by(() => { const r = rmsOf(x); return x.map((v) => v / r); });
  let ratio = $derived(Math.abs(mean(x)) / rmsOf(x));
  let cos = $derived(Math.sqrt(Math.max(0, 1 - ratio * ratio)));
  let rmsStd = $derived(Math.sqrt(rms.reduce((a, v) => a + (v - mean(rms)) ** 2, 0) / N));

  const CLIP = 3;
  // Two drawings of the same rows. Wide: names in a left column (720 units, shown at 0.85–1×). Narrow, for phones:
  // each row's name goes on a line above its bars, so the drawing is 300 units wide and the names stay at about
  // 10–12 px; in the wide drawing they shrank to about 4 px there.
  type Geo = { cls: string; VW: number; VH: number; X0: number; W: number; K: number; pad: number; rowY: number[]; stacked: boolean };
  const WIDE: Geo = { cls: 'wide', VW: 720, VH: 290, X0: 150, W: 520, K: 15, pad: 3, rowY: [58, 148, 238], stacked: false };
  const NARROW: Geo = { cls: 'narrow', VW: 300, VH: 252, X0: 10, W: 280, K: 9, pad: 2.5, rowY: [52, 136, 220], stacked: true };
  const rowsMeta = [
    { k: '输入 x', s: '不归一化时子层看到的' },
    { k: 'LayerNorm', s: '减均值，除以标准差' },
    { k: 'RMSNorm', s: '只除以均方根' },
  ];
  let rows = $derived([x, ln, rms]);
  const hh = (g: Geo, v: number) => Math.max(-CLIP, Math.min(CLIP, v)) * g.K;
  const fmt = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2));
  const QWEN = { lo: 0.013, hi: 0.042 };
  let inQwen = $derived(ti === 1 && mu <= 0.05);
</script>

{#snippet rowsSvg(g: Geo)}
  {@const BW = g.W / N}
  <svg viewBox="0 0 {g.VW} {g.VH}" class="rows {g.cls}" role="img" aria-label="{tab.label} {val}：LayerNorm 和 RMSNorm 输出方向的余弦 {cos.toFixed(3)}">
    {#each rows as r, ri}
      {@const y = g.rowY[ri]}
      {@const over = Math.max(...r.map(Math.abs)) > CLIP}
      {#if g.stacked}
        <text x={g.X0} y={y - g.K * CLIP - 10} class="rk">{rowsMeta[ri].k}<tspan class="rs" dx="8">{rowsMeta[ri].s}</tspan></text>
        {#if ri === 0}<text x={g.X0 + g.W} y={y - g.K * CLIP - 10} class="side end clip-t" class:on={over}>超出画幅</text>{/if}
      {:else}
        <text x="0" y={y - 4} class="rk">{rowsMeta[ri].k}</text>
        <text x="0" y={y + 14} class="rs">{rowsMeta[ri].s}</text>
        {#if ri === 0}<text x={g.X0 + g.W + 14} y={y + 4} class="side clip-t" class:on={over}>超出画幅</text>{/if}
      {/if}
      <line x1={g.X0 - 6} x2={g.X0 + g.W + 6} y1={y} y2={y} class="zero" />
      {#each r as v, i}
        <rect x={g.X0 + i * BW + g.pad} y={y - g.K} width={BW - 2 * g.pad} height={g.K} rx="1.5" class="bar" class:clip={Math.abs(v) > CLIP} class:soft={ri === 0}
          style="transform-origin: 0 {y}px; transform: scaleY({hh(g, v) / g.K})" />
      {/each}
    {/each}
  </svg>
{/snippet}

<figure class="figure nc" class:dragging>
  <div class="figure-body">
    <div class="tabs" role="tablist" aria-label="改哪个量">
      {#each tabs as tb, i}
        <button type="button" role="tab" class="tab" aria-selected={ti === i} onclick={() => (ti = i)}>{tb.label}</button>
      {/each}
    </div>
    <div class="slider">
      <label class="lab" for="nc-s">{tab.lab}</label>
      <div class="track-wrap">
        <input id="nc-s" type="range" min="0" max={tab.stops.length - 1} step="1" bind:value={steps[ti]} aria-valuetext={String(val)}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        {#key ti}<div class="ticks" aria-hidden="true" in:fade={t(2)}>
          {#each tab.stops as v, i}<span class:on={i === steps[ti]} style="left: {(i / (tab.stops.length - 1)) * 100}%">{ti === 0 ? `×${v}` : v}</span>{/each}
        </div>{/key}
        <div class="band" class:on={ti === 1} aria-hidden={ti !== 1} style="--from: {0}; --to: {1.05 / (tabs[1].stops.length - 1)}"><span>Qwen3 实测的范围</span></div>
      </div>
      <output class="num" for="nc-s">{ti === 0 ? `×${val}` : val}</output>
    </div>
    {#key ti}<p class="fixed" in:fade={t(2)}>{ti === 0 ? '这一页只改放大倍数，均值 μ 固定为 0' : '这一页只改均值 μ，放大倍数固定为 ×1'}</p>{/key}

    {@render rowsSvg(WIDE)}
    {@render rowsSvg(NARROW)}

    <div class="readout">
      {#if ti === 0}
        <div class="stat"><span class="v num">{fmt(rmsOf(x))}</span><span class="k">输入的均方根</span><span class="k2">不归一化时，子层的输入跟着放大</span></div>
        <div class="stat"><span class="v num">1.00</span><span class="k">两种归一化后的均方根</span><span class="k2">放大多少倍，输出都一样</span></div>
      {:else}
        <div class="stat"><span class="v num">{ratio.toFixed(3)}</span><span class="k">|均值| / 均方根</span><span class="k2">Qwen3-0.6B 实测：各处中位数 {QWEN.lo}–{QWEN.hi}</span></div>
        <div class="stat"><span class="v num" class:bad={cos < 0.95}>{cos.toFixed(3)}</span><span class="k">两种输出方向的余弦</span><span class="k2">1 表示只差一个缩放；Qwen3 实测（乘 γ 前）最低 0.995</span></div>
      {/if}
      {#key ti + '-' + steps[ti]}
        <p class="state" class:bad={ti === 1 && cos < 0.95} in:fade={t(2)}>
          {#if ti === 0 && s === 1}
            输入的均方根正好是 1，三行一样。往两边拖：输入跟着变大变小，两种归一化的输出一格都不动。
          {:else if ti === 0}
            输入放大了 {val} 倍，两种归一化的输出都没变：它们只看分量之间的相对大小。这是两者共有的性质，论文认为 LayerNorm 起作用主要靠它。
          {:else if mu === 0}
            均值是 0 时，LayerNorm 和 RMSNorm 的输出逐项相同。往右拖，给每个分量加上同一个数。
          {:else if inQwen}
            均值只有均方根的 {(ratio * 100).toFixed(0)}%，两种输出几乎重合（余弦 {cos.toFixed(4)}）。Qwen3 里送进 RMSNorm 的向量大多在这个范围。
          {:else if cos >= 0.95}
            RMSNorm 的输出开始整体偏向正值，LayerNorm 的不变。两者方向的余弦是 {cos.toFixed(3)}。
          {:else}
            均值大了以后，RMSNorm 的输出几乎全是正的一样大小，起伏被压扁（标准差 {rmsStd.toFixed(2)}，原来是 1）；LayerNorm 减掉了均值，不受影响。
          {/if}
        </p>
      {/key}
    </div>
  </div>
  <figcaption class="caption">
    同一个 16 维向量 x = 放大倍数 ×（固定图案 + μ），固定图案均值 0、标准差 1。可学习的缩放 γ 取 1，偏置取 0，不计 ε。两种输出方向的余弦等于 √(1 − (均值 / 均方根)²)。“Qwen3 实测”是 Qwen3-0.6B-Base 在 WikiText-2 的 1024 个 token 上，57 处 RMSNorm 的输入（不含第 0 个 token），脚本在 scripts/rmsnorm/qwen_norm_probe.py。
  </figcaption>
</figure>

<style>
  .tabs { display: flex; justify-content: center; gap: 0.2rem; margin-bottom: 0.8rem; }
  .tab { font: inherit; font-size: 0.82rem; min-height: 32px; padding: 0 0.8rem; border: 1px solid transparent; border-radius: var(--r-sm); background: none; color: var(--soft); cursor: pointer; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab[aria-selected='true'] { color: var(--ink); background: var(--wash); border-color: var(--line); }
  .slider { max-width: 40rem; margin: 0 auto; display: grid; grid-template-columns: 4.5rem 1fr 3.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 2.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }
  .band { position: absolute; top: 3.2rem; height: 0; left: calc(9px + (100% - 18px) * var(--from) - 6px); width: calc((100% - 18px) * (var(--to) - var(--from)) + 12px); border-top: 2px solid var(--line); opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .band.on { opacity: 1; }
  .fixed { max-width: 40rem; margin: -0.6rem auto 0; min-height: 1.5em; line-height: 1.5; font-size: 0.75rem; color: var(--soft); text-align: center; }
  .band span { position: absolute; left: 0; top: 0.15rem; white-space: nowrap; font-size: 0.7rem; color: var(--soft); }

  .rows { display: block; width: 100%; max-width: 46rem; margin: 0.4rem auto 0; overflow: visible; }
  .rows.narrow { display: none; }
  @container (max-width: 40rem) {
    .rows.wide { display: none; }
    .rows.narrow { display: block; max-width: 19rem; margin-top: 0.8rem; }
    .narrow .rs, .narrow .side { font-size: 12px; }
  }
  .rk { font-size: 14px; fill: var(--ink); }
  .rs { font-size: 11.5px; fill: var(--soft); }
  .zero { stroke: var(--fig-line); stroke-dasharray: 3 3; }
  .bar { fill: var(--fig-ink); transition: transform var(--dur-3) var(--ease-move), fill var(--dur-2) var(--ease-out); }
  .bar.soft { fill: color-mix(in srgb, var(--fig-ink) 45%, var(--surface)); }
  .bar.clip { fill: color-mix(in srgb, var(--c-bad) 30%, var(--surface)); stroke: var(--c-bad); stroke-width: 1.2; }
  :global([data-theme='dark']) .bar { fill: color-mix(in srgb, var(--fig-ink) 80%, var(--surface)); }
  .nc.dragging .bar { transition-duration: 0ms; }
  .side { font-size: 11.5px; fill: var(--c-bad-ink); opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .side.on { opacity: 1; }
  .side.end { text-anchor: end; }

  .readout { max-width: 44rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: 1.5em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
</style>
