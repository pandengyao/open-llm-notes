<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  // How much less memory traffic the tiled implementation actually does: it depends on how many q rows a block holds (Br), not on sequence length.
  // Measurement basis (one head, one forward pass, BF16 at 2 bytes per number; leading terms only; ignores m, ℓ, masking, and L2 cache hits):
  // - Standard implementation (FA1 appendix, Algorithm 0): write and read S, write and read P, 4N² in total; read Q, K, V and write O, 4Nd in total.
  // - Tiled implementation (FA2 loop order): keep Br rows of q on chip at a time and sweep over all of K and V.
  //   Q read once and O written once: 2Nd; K and V read once per q block: 2Nd · N/Br.
  // Values match scripts/flash-attention/io_count.py.
  const N = 16384, d = 128, BYTES = 2;
  const opts = [16, 32, 64, 128, 256];
  let Br = $state(128);
  const std = (4 * N * N + 4 * N * d) * BYTES;
  const qo = 2 * N * d * BYTES;
  let passes = $derived(Math.ceil(N / Br));
  let kv = $derived(2 * N * d * passes * BYTES);
  let blk = $derived(qo + kv);
  let r = $derived(blk / std);

  const GiB = 2 ** 30, MiB = 2 ** 20;
  const fmt = (b: number) => (b >= GiB ? `${(b / GiB).toFixed(2)} GiB` : `${(b / MiB).toFixed(0)} MiB`);
  // linear scale; the longest bar is the tiled implementation at Br = 16
  const MAX = qo + 2 * N * d * Math.ceil(N / 16) * BYTES;
  const w = (x: number) => (x / MAX) * 100;
  const ticks = [0, 2, 4, 6, 8].map((g) => ({ pos: w(g * GiB), t: g === 0 ? '0' : `${g} GiB` }));
  let ratioText = $derived(r >= 1 ? `×${r.toFixed(r < 1.05 ? 2 : 1)}` : `1 / ${(1 / r).toFixed(1)}`);

  function restoreDefaults() {
    Br = 128;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure fio">
  <div class="figure-body">
    <div class="controls" role="radiogroup" aria-label="一块 q 有多少行">
      <span class="grp-label">一块 q 有几行（Br）</span>
      {#each opts as o}
        <button type="button" class="chip-btn" role="radio" aria-checked={Br === o} onclick={() => (Br = o)}>{o}</button>
      {/each}
    </div>

    <ol class="kernel-flow" aria-label="分块实现处理一块 Q 的数据流">
      <li><strong>显存 → 片上</strong><span>读入 {Br} 行 Q</span></li>
      <li><strong>在片上算</strong><span>逐块从显存读 K、V，更新在线 softmax 的统计量和输出累积量</span></li>
      <li><strong>片上 → 显存</strong><span>扫完整份 K、V 后写回这块 O</span></li>
    </ol>

    <div class="chart" role="img" aria-label="一个头一次前向的显存读写：标准实现 {fmt(std)}，分块实现 {fmt(blk)}">
      <span class="name">标准实现</span>
      <div class="track">
        <div class="bar std" style="width: {w(std - 4 * N * d * BYTES)}%"></div>
        <div class="bar std-io" style="left: {w(std - 4 * N * d * BYTES)}%; width: {w(4 * N * d * BYTES)}%"></div>
      </div>
      <span class="val num"><b>{fmt(std)}</b></span>

      <span class="name">分块实现</span>
      <div class="track">
        <div class="bar kv" style="width: {w(kv)}%"></div>
        <div class="bar qo" style="left: {w(kv)}%; width: {w(qo)}%"></div>
      </div>
      <span class="val num"><b>{fmt(blk)}</b></span>

      <span class="name"></span>
      <div class="axis">
        {#each ticks as t}<span class="tick" style="left: {t.pos}%">{t.t}</span>{/each}
      </div>
      <span></span>
    </div>
    <div class="legend" aria-hidden="true">
      <span><i class="sw sw-std"></i>标准：S、P 写进显存再读回（4N²）</span>
      <span><i class="sw sw-kv"></i>分块：K、V 每个 q 块重读一遍</span>
      <span><i class="sw sw-qo"></i>标准读 Q、K、V、写 O；分块只读 Q、写 O</span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={r > 1.05}>{ratioText}</span>
        <span class="k">分块实现的读写量，相对标准实现</span>
        <span class="k2">N 换成 1K 或 64K，这个比值几乎不变：两边都随 N² 增长</span>
      </div>
      <div class="stat">
        <span class="v num">{passes.toLocaleString('en-US')} 遍</span>
        <span class="k">全部 K、V 要从显存读几遍</span>
        <span class="k2">N ÷ Br = {N.toLocaleString('en-US')} ÷ {Br}；块越大，遍数越少，片上要放的也越多</span>
      </div>
      <p class="state">
        {#if Br < 64}
          每块只有 {Br} 行 q，K、V 要读 {passes} 遍，读的反而比标准实现多。只分块、块又太小，搬运省不下来。
        {:else if Br === 64}
          Br = 64 = d / 2 时打平：N×N 的表不写了，可 K、V 重读 256 遍，读写的总量和标准实现差不多。
        {:else if Br === 128}
          Br = d = 128 时，K、V 重读的量正好是 2N²，只有标准实现 4N² 的一半。FA2 常用的块就是 64 或 128 行。
        {:else}
          Br = 256：K、V 只读 64 遍，读写降到约四分之一。代价是片上要同时放下更大的 q 块和分数块，块大小受片上存储限制。
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    一个注意力头、一次前向，N = 16K，d = 128，BF16，按 FA2 的循环顺序（外层取一块 q，内层扫全部 K、V）。只算主导项：不算 m、ℓ 统计量和掩码，也不算 L2 缓存命中。真实 GPU 上同时运行的块读的是同一份 K、V，有一部分会命中缓存，所以这里分块那一侧偏多；标准实现在框架里还要单独做 mask、dropout，这里那一侧偏少。数值见 <code>scripts/flash-attention/io_count.py</code>。
  </figcaption>
</figure>

<style>
  .controls { display: flex; align-items: center; justify-content: center; gap: 0.4rem; margin-bottom: 1.3rem; flex-wrap: wrap; }
  .grp-label { font-size: 0.88rem; color: var(--soft); margin-right: 0.2rem; }

  .kernel-flow { list-style: none; max-width: 44rem; margin: 0 auto var(--space-4); padding: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) minmax(0, 1fr); gap: var(--space-2); }
  .kernel-flow li { display: grid; align-content: start; gap: 0.2rem; border-top: 1px solid var(--line); padding-top: var(--space-2); font-size: 0.78rem; line-height: 1.5; color: var(--soft); }
  .kernel-flow strong { font-weight: 650; color: var(--ink); }
  @container (max-width: 30rem) {
    .kernel-flow { grid-template-columns: minmax(0, 1fr); }
    .kernel-flow li { grid-template-columns: 5.2rem minmax(0, 1fr); }
  }

  .chart { max-width: 44rem; margin: 0 auto; display: grid; grid-template-columns: 6rem 1fr 6.5rem; column-gap: 0.9rem; row-gap: 0.15rem; align-items: center; }
  .name { font-size: 0.82rem; color: var(--soft); text-align: right; height: 2.4rem; line-height: 2.4rem; }
  .track { position: relative; height: 1.15rem; }
  .bar { position: absolute; top: 0; bottom: 0; left: 0; border-radius: 3px; transition: width var(--dur-3) var(--ease-move), left var(--dur-3) var(--ease-move); }
  .bar.std { background: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); }
  .bar.kv { background: color-mix(in srgb, var(--fig-ink) 62%, var(--surface)); }
  .bar.std-io, .bar.qo { background: var(--fig-ink); }
  .val { font-size: 0.82rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .val b { color: var(--ink); font-weight: 650; }
  .axis { position: relative; height: 1.4rem; border-top: 1px solid var(--line); }
  .tick { position: absolute; top: 0.3rem; transform: translateX(-50%); font-size: 0.68rem; color: var(--faint); white-space: nowrap; }

  .legend { max-width: 44rem; margin: 0.4rem auto 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 1.1rem; font-size: 0.74rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { width: 0.85rem; height: 0.7rem; border-radius: 2px; display: inline-block; }
  .sw-std { background: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); }
  .sw-kv { background: color-mix(in srgb, var(--fig-ink) 62%, var(--surface)); }
  .sw-qo { background: var(--fig-ink); }
  /* Narrow figures: the fixed name column would leave the bars almost no width, so each name moves
     above its bar, the bars and the axis take the remaining width, and the legend starts at the same left edge. */
  @container (max-width: 34rem) {
    .chart { grid-template-columns: minmax(0, 1fr) 4.6rem; column-gap: 0.6rem; }
    .name { grid-column: 1 / -1; height: auto; line-height: 1.4; text-align: left; margin-top: 0.5rem; }
    .name:first-child { margin-top: 0; }
    .name:empty { display: none; }
    .legend { justify-content: flex-start; gap: 0.3rem 1rem; }
  }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
