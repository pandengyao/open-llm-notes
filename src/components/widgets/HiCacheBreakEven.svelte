<script lang="ts">
  // The same already-computed prefix: loading it back into GPU memory from another storage tier vs. re-running prefill, amortized per token.
  // Formulas and values match scripts/hicache/break_even.py. Idealized estimate: ignores queuing, startup latency, overlap and multi-GPU sharding.
  // Only one variable changes: the model. Storage-tier bandwidths are fixed (nominal values, illustrative).
  const PEAK = 989e12, MFU = 0.5, L = 8192;
  type M = { id: string; label: string; layers: number; kvPerLayer: number; params: number; heads: number; dqk: number; dv: number; note: string };
  const models: M[] = [
    { id: 'q06', label: 'Qwen3-0.6B', layers: 28, kvPerLayer: 2 * 8 * 128, params: 0.44e9, heads: 16, dqk: 128, dv: 128, note: 'GQA，8 组 KV、每组 128 维' },
    { id: 'q32', label: 'Qwen3-32B', layers: 64, kvPerLayer: 2 * 8 * 128, params: 31.2e9, heads: 64, dqk: 128, dv: 128, note: 'GQA，8 组 KV、每组 128 维' },
    { id: 'dsv3', label: 'DeepSeek-V3', layers: 61, kvPerLayer: 576, params: 37e9, heads: 128, dqk: 192, dv: 128, note: 'MLA，每层只存 576 个数；激活参数 37B' },
  ];
  const links = [
    { id: 'cpu', label: 'CPU 内存', from: '从 CPU 内存搬回', sub: 'PCIe 5.0 x16，约 64 GB/s', bw: 64e9 },
    { id: 'net', label: '远端存储', from: '从远端存储搬回', sub: '400 Gb/s 网卡，50 GB/s', bw: 50e9 },
    { id: 'ssd', label: '本地 NVMe SSD', from: '从本地 SSD 搬回', sub: '约 7 GB/s', bw: 7e9 },
  ];
  let mi = $state(0);
  let m = $derived(models[mi]);
  let kvBytes = $derived(m.layers * m.kvPerLayer * 2);
  let flops = $derived(2 * m.params + 2 * m.layers * m.heads * (m.dqk + m.dv) * (L / 2));
  let tRe = $derived(flops / (PEAK * MFU));
  let rows = $derived(links.map((k) => ({ ...k, t: kvBytes / k.bw })));
  let breakEven = $derived(kvBytes / tRe);
  let slower = $derived(rows.filter((r) => r.t > tRe));

  // log scale: 0.5 µs to 500 µs
  const LO = Math.log10(0.5e-6), HI = Math.log10(500e-6);
  const w = (t: number) => Math.max(1, Math.min(100, ((Math.log10(t) - LO) / (HI - LO)) * 100));
  const ticks = [1e-6, 10e-6, 100e-6].map((t) => ({ pos: w(t), t: `${Math.round(t * 1e6)} µs` }));
  const us = (t: number) => (t < 10e-6 ? (t * 1e6).toFixed(1) : (t * 1e6).toFixed(0));
  const kib = (b: number) => (b / 1024).toFixed(1);
  const gbs = (b: number) => (b < 10e9 ? (b / 1e9).toFixed(1) : (b / 1e9).toFixed(0));
</script>

<figure class="figure hc">
  <div class="figure-body">
    <div class="controls" role="radiogroup" aria-label="选一个模型">
      {#each models as mm, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={mi === i} onclick={() => (mi = i)}>{mm.label}</button>
      {/each}
    </div>
    <p class="model-note">{m.note}：每个 token 的 KV cache {kib(kvBytes)} KiB，重新预填充一个 token 约 {(flops / 1e9).toFixed(1)} GFLOP</p>

    <div class="chart" role="img" aria-label="每个 token：重算 {us(tRe)} 微秒；{rows.map((r) => `${r.label}搬回 ${us(r.t)} 微秒`).join('，')}">
      <span class="name">重新预填充<small>H100，峰值的 50%</small></span>
      <div class="track"><div class="bar re" style="width: {w(tRe)}%"></div><span class="re-mark" style="left: {w(tRe)}%"></span></div>
      <span class="val num">{us(tRe)} µs</span>
      {#each rows as r}
        <span class="name">{r.from}<small>{r.sub}</small></span>
        <div class="track"><div class="bar ld" class:bad={r.t > tRe} style="width: {w(r.t)}%"></div><span class="re-mark" style="left: {w(tRe)}%"></span></div>
        <span class="val num" class:bad={r.t > tRe}>{us(r.t)} µs</span>
      {/each}
      <span class="name"></span>
      <div class="axis">
        <span class="re-line" style="left: {w(tRe)}%"></span>
        {#each ticks as t}<span class="tick" style="left: {t.pos}%">{t.t}</span>{/each}
      </div>
      <span></span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{gbs(breakEven)} GB/s</span>
        <span class="k">搬运要比重算快，链路至少要有的带宽</span>
        <span class="k2">= 每 token 的 KV 字节数 ÷ 重算一个 token 的时间</span>
      </div>
      <div class="stat">
        <span class="v num">{Math.round(tRe / rows[0].t)} 倍</span>
        <span class="k">从 CPU 内存搬回，比重算快</span>
        <span class="k2">每个 token 平均，前缀 8K；没算排队和启动延迟</span>
      </div>
      <p class="state">
        {#if slower.length}
          {m.label} 每个 token 的运算很少，KV 却不小：从 SSD 搬回来反而比重算慢 {(slower[0].t / tRe).toFixed(1)} 倍，从内存搬也只快一倍左右。小模型放到慢存储里的缓存，不如丢弃后重算。
        {:else if m.id === 'q32'}
          换成 32B：KV 只多了一倍多，每个 token 的运算却多了约 40 倍。临界带宽降到约 2 GB/s，三层存储搬回来都比重算快。
        {:else}
          MLA 每个 token 只存 68.6 KiB，运算量又大：临界带宽不到 1 GB/s，哪一层搬回来都比重算快得多。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    理想化估算，只比两个时间：搬回 = 每 token 的 KV 字节数（BF16）÷ 链路带宽；重算 = 预填充一个 token 的运算量 ÷（H100 BF16 稠密峰值 989 TFLOPs/s × 50%）。运算量按 2 × 参数量（不含 embedding 和输出头）加上前缀 8K 时注意力的平均运算。三条链路的带宽是标称值，50% 也是假设，都是示意；没有算排队、启动延迟、搬运和计算的重叠，也没有算多卡切分（DeepSeek-V3 放不进一张卡，这里只看比例）。模型配置取自各自的 config.json。计算见 <code>scripts/hicache/break_even.py</code>。
  </figcaption>
</figure>

<style>
  .controls { display: flex; justify-content: center; gap: 0.4rem; flex-wrap: wrap; }
  .model-note { text-align: center; margin: 0.7rem 0 1.2rem; font-size: 0.8rem; color: var(--soft); min-height: 1.5em; }
  .chart { max-width: 44rem; margin: 0 auto; display: grid; grid-template-columns: 9.5rem 1fr 4.5rem; column-gap: 0.9rem; row-gap: 0.5rem; align-items: center; }
  .name { font-size: 0.82rem; color: var(--text); text-align: right; display: flex; flex-direction: column; line-height: 1.25; }
  .name small { font-size: 0.68rem; color: var(--soft); }
  .track { position: relative; height: 1.15rem; }
  .bar { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 3px; transition: width var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .bar.re { background: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); }
  .bar.ld { background: var(--fig-ink); }
  .bar.ld.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .val { font-size: 0.82rem; color: var(--ink); font-variant-numeric: tabular-nums; transition: color var(--dur-2) var(--ease-out); }
  .val.bad { color: var(--c-bad-ink); }
  .axis { position: relative; height: 1.4rem; border-top: 1px solid var(--line); }
  .tick { position: absolute; top: 0.3rem; transform: translateX(-50%); font-size: 0.68rem; color: var(--faint); white-space: nowrap; }
  /* A dashed line at the end of the recompute bar runs through every row: a transfer bar that extends past it is slower than recomputing */
  .re-line { position: absolute; bottom: 100%; height: 9.6rem; border-left: 1.5px dashed var(--fig-soft); transition: left var(--dur-3) var(--ease-move); }
  /* The same reference drawn on each bar, for the narrow layout where the rows have no fixed height */
  .re-mark { display: none; position: absolute; top: -0.25rem; bottom: -0.25rem; border-left: 1.5px dashed var(--fig-soft); transition: left var(--dur-3) var(--ease-move); }
  /* Narrow figures: the fixed name column would leave the bars almost no width, so each name moves above
     its bar. The rows then vary in height, so the long dashed line gives way to a mark on every bar. */
  @container (max-width: 34rem) {
    .chart { grid-template-columns: minmax(0, 1fr) 4.5rem; column-gap: 0.6rem; row-gap: 0.25rem; }
    .name { grid-column: 1 / -1; flex-direction: row; flex-wrap: wrap; align-items: baseline; column-gap: 0.5rem; text-align: left; margin-top: 0.5rem; }
    .name:first-child { margin-top: 0; }
    .name:empty { display: none; }
    .re-line { display: none; }
    .re-mark { display: block; }
  }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
