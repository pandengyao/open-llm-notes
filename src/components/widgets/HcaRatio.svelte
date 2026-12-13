<script lang="ts">
  // HCA: 1M tokens of context, no selection, all compressed entries are attended; only the compression ratio m' changes.
  // Top: a log axis from 1 to 1M, split at m'. The left part is "tokens merged into each entry" and the right part is "entries each layer attends to"; together the two segments always span 1M.
  // Bottom: a zoom on the last 512 tokens. Tokens in the same block are merged into one entry; the rightmost 128 are seen as-is through the window (every V4 layer has one, sliding_window = 128).
  // Same measurement basis as scripts/hca/hca_cost.py: V4-Pro, one layer, one generation step, 128 heads × (512 + 512) multiply-adds per entry; cache in BF16.
  import { fmtBytes } from '../../data/kv';
  const T = 1048576, W = 128, MAIN = 128 * (512 + 512);
  const ms = [1, 4, 16, 128, 1024, 8192];
  let mi = $state(1);
  let m = $derived(ms[mi]);
  let dragging = $state(false);
  let entries = $derived(m === 1 ? T : T / m + W);
  let step = $derived(entries * MAIN);
  const full = T * MAIN;
  let cache = $derived(entries * 512 * 2);
  const fb = (b: number) => { const f = fmtBytes(b); return `${f.v} ${f.unit}`; };
  const fmtN = (n: number) => n >= 1e8 ? `${(n / 1e8).toFixed(n >= 1e10 ? 0 : 1)} 亿` : `${(n / 1e4).toFixed(0)} 万`;
  const n0 = (n: number) => n.toLocaleString('en-US');
  const mLabel = (v: number) => (v >= 1024 ? `${v / 1024}K` : `${v}`);

  // Geometry of the two drawings. Wide: the article column. Narrow: phones, where the two segment labels go above the bar
  // (inside it they would not fit) with a swatch each.
  type Geo = { cls: string; W: number; X0: number; X1: number; narrow: boolean };
  const WIDE: Geo = { cls: 'wide', W: 700, X0: 20, X1: 680, narrow: false };
  const NARROW: Geo = { cls: 'narrow', W: 300, X0: 8, X1: 288, narrow: true };
  // log axis
  const L20 = 20;
  const ax = (g: Geo, v: number) => g.X0 + (Math.log2(v) / L20) * (g.X1 - g.X0);
  const axTicks = [1, 4, 16, 128, 1024, 8192, 65536, 1048576];
  const axLabel = (v: number) => (v >= 1048576 ? '1M' : v >= 1024 ? `${v / 1024}K` : `${v}`);
  // zoom on the last 512 tokens
  const Z = 512, ZY = 4, ZH = 26;
  const zx = (g: Geo, i: number) => g.X0 + (i / Z) * (g.X1 - g.X0);
  let blocks = $derived(m === 1 ? [] : m >= Z ? [[0, Z]] : Array.from({ length: Z / m }, (_, b) => [b * m, (b + 1) * m]));
  const winL = Z - W;
</script>

{#snippet barPanel(g: Geo)}
  {@const by = g.narrow ? 20 : 4}
  <svg viewBox="0 0 {g.W} {by + 42}" class="map {g.cls}" role="img" aria-label="前文 1M 个 token，每 {m} 个压成 1 条，每层要看 {entries} 条">
    <rect x={g.X0} y={by} width={ax(g, m) - g.X0} height="22" class="seg left" style="width: {ax(g, m) - g.X0}px" />
    <rect x={ax(g, m)} y={by} width={g.X1 - ax(g, m)} height="22" class="seg right" class:bad={mi <= 1} style="x: {ax(g, m)}px; width: {g.X1 - ax(g, m)}px" />
    <rect x={ax(g, m) - 0.75} y={by - 4} width="1.5" height="30" class="div" style="x: {ax(g, m) - 0.75}px" />
    {#each axTicks as v}
      <line x1={ax(g, v)} x2={ax(g, v)} y1={by + 22} y2={by + 26} class="tk" />
      <text x={ax(g, v)} y={by + 38} class="tl">{axLabel(v)}</text>
    {/each}
    {#if g.narrow}
      <rect x={g.X0} y="3" width="9" height="9" rx="1.5" class="seg left" />
      <text x={g.X0 + 13} y="11.5" class="sk">每条 {n0(m)} 个 token</text>
      <text x={g.X1 - 13} y="11.5" class="sk end">{n0(T / m)} 条</text>
      <rect x={g.X1 - 9} y="3" width="9" height="9" rx="1.5" class="seg right" class:bad={mi <= 1} />
    {:else}
      <text x={g.X0 + 4} y={by + 15} class="sl" style="opacity: {mi >= 2 ? 1 : 0}">每条 {n0(m)} 个 token</text>
      <text x={g.X1 - 4} y={by + 15} class="sr" style="opacity: {mi <= 4 ? 1 : 0}">{n0(T / m)} 条</text>
    {/if}
  </svg>
{/snippet}

{#snippet zoomPanel(g: Geo)}
  <svg viewBox="0 0 {g.W} {ZY + ZH + 24}" class="map zoom {g.cls}" aria-hidden="true">
    {#if m === 1}
      {#each Array(64) as _, j}<rect x={zx(g, j * 8) + 0.3} y={ZY} width={zx(g, 8) - g.X0 - 0.6} height={ZH} class="blk" />{/each}
    {:else}
      {#each blocks as [a, z], j (`${m}-${j}`)}
        <rect x={zx(g, a) + 0.6} y={ZY} width={Math.max(0.8, zx(g, z) - zx(g, a) - 1.2)} height={ZH} rx="2" class="blk" class:alt={j % 2 === 1} />
      {/each}
    {/if}
    <rect x={zx(g, winL)} y={ZY - 4} width={zx(g, Z) - zx(g, winL)} height={ZH + 8} rx="4" class="win" />
    <text x={(zx(g, winL) + zx(g, Z)) / 2} y={ZY + ZH + 19} class="tl">窗口 128</text>
  </svg>
{/snippet}

<figure class="figure hca" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="hca-m">压缩比 <i>m′</i></label>
      <div class="track-wrap">
        <input id="hca-m" type="range" min="0" max={ms.length - 1} step="1" bind:value={mi} aria-valuetext="每 {m} 个 token 压成 1 条"
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each ms as v, i}<span class:on={i === mi} style="left: {(i / (ms.length - 1)) * 100}%">{v === 1 ? '1（不压）' : mLabel(v)}{v === 128 ? '（V4）' : ''}</span>{/each}
        </div>
      </div>
      <output class="num" for="hca-m">{m === 1 ? '不压' : `${n0(m)} → 1`}</output>
    </div>

    <!-- Two panels, each drawn twice from the same values: wide, and narrow for phones (shown at about 0.9×; the wide one
         is 700 units, so on a phone its text shrank to about 4 px). Panel titles and the zoom caption are HTML. -->
    <p class="hd">前文 1M 个 token = 每条合成几个 × 一共几条（对数轴）</p>
    {@render barPanel(WIDE)}
    {@render barPanel(NARROW)}
    <p class="hd">放大最后 512 个 token：同一块合成同一条，最右边 128 个由窗口原样看</p>
    {@render zoomPanel(WIDE)}
    {@render zoomPanel(NARROW)}
    <p class="cap">{m === 1 ? '每个 token 自己一条（示意每格 8 个）' : m >= Z ? `这 512 个都在同一条里（一条合成 ${n0(m)} 个）` : `每格一条，合成 ${m} 个 token`}</p>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={mi <= 1}>{n0(entries)}</span>
        <span class="k">一层生成一步要看的条目</span>
        <span class="k2">{m === 1 ? '不压缩，前文每个 token 都看' : `${n0(T / m)} 条压缩条目全部参与，加窗口里的 128 个 token`}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={mi <= 1}>{fmtN(step)}</span>
        <span class="k">这一步的乘加，占全看的 {(step / full * 100).toFixed(step / full < 0.01 ? 2 : 1)}%</span>
        <span class="k2">128 个头，每条打分 512 维、取回 512 维</span>
      </div>
      <div class="stat">
        <span class="v num">{fb(cache)}</span>
        <span class="k">这一层的缓存（BF16）</span>
        <span class="k2">每条 512 个数，K、V 是同一条</span>
      </div>
      <p class="state">
        {#if m === 1}
          不压缩：每一步要和 1M 个 token 全部算一遍，这就是普通的全注意力，一层一步约 {fmtN(step)} 次乘加。
        {:else if m <= 16}
          每 {m} 个压 1 条、全部都看：还剩 {n0(T / m)} 条，计算只降到全看的 1/{m}。压得这么轻，就得像 CSA 那样再挑一部分。
        {:else if m === 128}
          V4 的选择：{n0(T / m)} 条压缩条目加 128 个窗口 token，一步要看的条目和 8K 上下文的全注意力差不多。代价是远处每条都是 128 个 token 的摘要。
        {:else}
          只剩 {n0(T / m)} 条，计算几乎可以忽略；可一条要代表 {n0(m)} 个 token，远处每一段只剩一个很粗的摘要。V4 用的是 128。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    前文固定 1M 个 token（V4-Pro 的 max_position_embeddings 是 1,048,576）。维度取 DeepSeek-V4-Pro：128 头，K、V 是同一条 512 维条目，每层另有最近 128 个 token 的窗口（config 的 sliding_window）。只改压缩比，其余不变；V4 实际只用 4（CSA，要再挑）和 128（HCA）两种，其余几档是假设。乘加只数一层生成一步里和前文长度有关的部分，缓存按 BF16、一条序列、一层。脚本是 scripts/hca/hca_cost.py。
  </figcaption>
</figure>

<style>
  .slider { max-width: 42rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 5.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }
  .slider output { font-size: 1.1rem; font-weight: 650; color: var(--ink); text-align: right; white-space: nowrap; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .map { display: block; width: 100%; max-width: 46rem; margin: 0.3rem auto 0; height: auto; overflow: visible; }
  .map.narrow { display: none; }
  .hd, .cap { max-width: 46rem; margin: 1rem auto 0; font-family: var(--font-ui); font-size: 0.76rem; line-height: 1.45; color: var(--fig-text); }
  .cap { margin-top: 0.2rem; }
  /* Drawing units: the wide drawing is shown at 0.85–0.95×, so 11.5–12 units stay at about 10 px */
  .tl { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); text-anchor: middle; font-variant-numeric: tabular-nums; }
  .sl, .sr { font-family: var(--font-ui); font-size: 12px; transition: opacity var(--dur-2) var(--ease-out); }
  .sk { font-family: var(--font-ui); font-size: 12px; fill: var(--ink); font-variant-numeric: tabular-nums; }
  .sk.end { text-anchor: end; }
  @container (max-width: 34rem) {
    .map.wide { display: none; }
    .map.narrow { display: block; max-width: 19rem; }
    .narrow .tl { font-size: 12px; }
  }
  .sl { fill: var(--ink); }
  .sr { fill: var(--surface); text-anchor: end; }
  .seg { transition: x var(--dur-3) var(--ease-move), width var(--dur-3) var(--ease-move), fill var(--dur-2) var(--ease-out); }
  .seg.left { fill: color-mix(in srgb, var(--fig-ink) 18%, var(--surface)); }
  .seg.right { fill: color-mix(in srgb, var(--fig-ink) 70%, var(--surface)); }
  .seg.right.bad { fill: color-mix(in srgb, var(--c-bad) 55%, var(--surface)); }
  .div { fill: var(--ink); transition: x var(--dur-3) var(--ease-move); }
  .tk { stroke: var(--fig-line); }
  .hca.dragging .seg, .hca.dragging .div { transition-duration: 0ms; }
  .blk { fill: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); animation: hca-fade var(--dur-2) var(--ease-out); }
  @keyframes hca-fade { from { opacity: 0; } to { opacity: 1; } }
  .blk.alt { fill: color-mix(in srgb, var(--fig-ink) 50%, var(--surface)); }
  .win { fill: none; stroke: var(--fig-ink); stroke-width: 1.3; stroke-dasharray: 3 2; }

  .readout { max-width: 46rem; margin: 1.1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
