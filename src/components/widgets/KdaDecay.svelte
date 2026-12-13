<script lang="ts">
  // KDA: within one head, every key dimension has its own retention rate. See how much of what was written Δ steps ago survives in each dimension;
  // then see how much weight a query using only two of those dimensions gives to context at different distances.
  // Rule (Kimi Linear paper, arXiv:2510.26692, §3, Eq. 1): the KDA gate is a vector Diag(α_t), one entry per key dimension; in GDN it is a scalar α_t.
  // Dropping the delta term, the weight at time t on a token from Δ steps earlier is Σ_j q_j k_j · Π α_{s,j}.
  // Illustrative: gates are constant (in a real model α changes with every token), and the q·k product falls only on the two chosen dimensions, half each.
  // scripts/kda/kda_decay_pattern.py checked the half-life distances with the same numbers.
  const KDA = [0.5, 0.7, 0.82, 0.9, 0.95, 0.98, 0.993, 0.999];
  const GDN = KDA.map(() => 0.9);
  const picks = [
    { id: 'fast', label: '最快的两维', dims: [0, 1] },
    { id: 'mid', label: '中间两维', dims: [3, 4] },
    { id: 'slow', label: '最慢的两维', dims: [6, 7] },
  ];
  const N = 64; // distances drawn: 0 … 63

  let mode = $state<'gdn' | 'kda'>('gdn');
  let pi = $state(0);
  let alpha = $derived(mode === 'gdn' ? GDN : KDA);
  let dims = $derived(picks[pi].dims);
  const curve = (a: number[], ds: number[], dt: number) => ds.reduce((s, j) => s + a[j] ** dt, 0) / ds.length;
  function half(a: number[], ds: number[]) {
    let lo = 0, hi = 1e5;
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (curve(a, ds, m) > 0.5) lo = m; else hi = m; }
    return lo;
  }
  let hl = $derived(half(alpha, dims));
  let at32 = $derived(curve(alpha, dims, 32));
  const fmtHl = (x: number) => (x < 10 ? x.toFixed(1) : Math.round(x).toString());
  const pctTxt = (x: number) => (x < 0.001 ? '0' : x < 0.1 ? (x * 100).toFixed(1) : Math.round(x * 100).toString());

  // Layout: a heatmap on top (rows = key dimensions, columns = distance), three weight curves below
  // Two drawings. Wide: row labels "第 j 维 · α" in a left column (600 units, shown at 1–1.1×). Narrow, for phones
  // (306 units, shown at about 0.86×): rows are labeled with α alone, and the two headings wrap onto two lines each;
  // in the wide drawing the labels shrank to about 5 px there.
  type Geo = { cls: string; narrow: boolean; VW: number; LX: number; CW: number; RH: number; HY: number; CY: number; CH: number };
  const WIDE: Geo = { cls: 'wide', narrow: false, VW: 600, LX: 128, CW: 6.6, RH: 14, HY: 30, CY: 30 + 8 * 14 + 48, CH: 84 };
  const NARROW: Geo = { cls: 'narrow', narrow: true, VW: 306, LX: 46, CW: 3.9, RH: 16, HY: 52, CY: 242, CH: 76 };
  const px = (g: Geo, dt: number) => g.LX + dt * g.CW + g.CW / 2;
  const py = (g: Geo, w: number) => g.CY + g.CH - w * g.CH;
  const path = (g: Geo, a: number[], ds: number[]) => Array.from({ length: N }, (_, dt) => `${dt ? 'L' : 'M'} ${px(g, dt).toFixed(1)} ${py(g, curve(a, ds, dt)).toFixed(1)}`).join(' ');
  let paths = $derived({ wide: picks.map((p) => path(WIDE, alpha, p.dims)), narrow: picks.map((p) => path(NARROW, alpha, p.dims)) });
  const aTxt = (a: number) => a.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  const stateText = (m: 'gdn' | 'kda', i: number) => {
    if (m === 'gdn') return `Gated DeltaNet 的一个头只有一个门：8 维每步都保留 0.9，热图 8 行一模一样。不管 q、k 落在哪几维，权重都按同一条曲线随距离下降，三条曲线叠成了一条。这个头只有一种“记性”。`;
    return [
      `KDA 的每一维有自己的门。q、k 只落在忘得最快的两维（每步保留 0.5、0.7）时，1.4 步以外的前文权重就降到一半：这次读取只看紧挨着的几个词。`,
      `落在中间两维（0.9、0.95）时，半衰距离约 9 步：看最近一小段。同一个头，换几维用，看的远近就不同。`,
      `落在最慢的两维（0.993、0.999）时，63 步以前还剩约 79%：这次读取几乎不在乎距离。三条曲线分得很开，一个头里就有快慢不同的几种记性，query 用哪几维，就选了哪种。`,
    ][i];
  };
</script>

{#snippet pic(g: Geo)}
  <svg viewBox="0 0 {g.VW} {g.CY + g.CH + 30}" class="pic {g.cls}" role="img" aria-label="{mode === 'gdn' ? 'Gated DeltaNet' : 'KDA'}，q、k 落在{picks[pi].label}：半衰距离 {fmtHl(hl)} 步，32 步以前剩 {pctTxt(at32)}%">
    {#if g.narrow}
      <text x="4" y="14" class="head start">Δ 步以前写入的内容，这一维还剩多少</text>
      <text x="4" y="30" class="head start">（每步乘一次保留率 <tspan class="sym">α</tspan>）</text>
      <text x={g.LX - 6} y={g.HY - 5} class="rl sym">α</text>
    {:else}
      <text x={g.LX} y="18" class="head start">Δ 步以前写入的内容，这一维还剩多少（每步乘一次保留率）</text>
    {/if}
    {#each alpha as a, j}
      {@const on = dims.includes(j)}
      <text x={g.LX - 8} y={g.HY + j * g.RH + (g.RH - 2) / 2 + 4.5} class="rl num">{g.narrow ? aTxt(a) : `第 ${j + 1} 维 · ${aTxt(a)}`}</text>
      {#each Array(N) as _, dt}
        <rect x={g.LX + dt * g.CW} y={g.HY + j * g.RH} width={g.CW - 0.8} height={g.RH - 2} class="hc" style="fill-opacity: {0.05 + a ** dt * 0.8}" />
      {/each}
      <rect x={g.LX - 1.5} y={g.HY + j * g.RH - 1.5} width={N * g.CW + 2.2} height={g.RH + 1} rx="2" class="sel" class:on />
    {/each}
    {#each [0, 16, 32, 48, 63] as dt}
      <text x={px(g, dt)} y={g.HY + 8 * g.RH + 12} class="ax">{dt}</text>
    {/each}

    {#if g.narrow}
      <text x="4" y={g.CY - 26} class="head start">q、k 只落在所选两维时，给 Δ 步以前的</text>
      <text x="4" y={g.CY - 10} class="head start">token 的权重（距离 0 时是 1）</text>
    {:else}
      <text x={g.LX} y={g.CY - 8} class="head start">q、k 只落在所选两维时，给 Δ 步以前的 token 的权重（距离 0 时是 1）</text>
    {/if}
    <line x1={g.LX} y1={g.CY + g.CH} x2={g.LX + N * g.CW} y2={g.CY + g.CH} class="axis" />
    <line x1={g.LX} y1={py(g, 0.5)} x2={g.LX + N * g.CW} y2={py(g, 0.5)} class="ref" />
    <text x={g.LX - 8} y={py(g, 0.5) + 4} class="rl">一半</text>
    <text x={g.LX - 8} y={py(g, 1) + 4} class="rl">1</text>
    <text x={g.LX - 8} y={g.CY + g.CH + 4} class="rl">0</text>
    {#each paths[g.narrow ? 'narrow' : 'wide'] as d, i}
      <path {d} style="d: path('{d}')" class="cv" class:on={i === pi} />
    {/each}
    <text x={px(g, 0)} y={g.CY + g.CH + 18} class="ax start">0</text>
    <text x={g.LX + N * g.CW} y={g.CY + g.CH + 18} class="ax end">距离 Δ（步）63</text>
  </svg>
{/snippet}

<figure class="figure kd">
  <div class="figure-body">
    <div class="controls">
      <div class="modes" role="radiogroup" aria-label="门的形状">
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'gdn'} onclick={() => (mode = 'gdn')}>Gated DeltaNet：整头一个门</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'kda'} onclick={() => (mode = 'kda')}>KDA：每维一个门</button>
      </div>
      <div class="tabs" role="radiogroup" aria-label="q、k 落在哪两维">
        <span class="lab">q、k 落在</span>
        {#each picks as p, i}
          <button type="button" class="tab" role="radio" aria-checked={pi === i} onclick={() => (pi = i)}>{p.label}</button>
        {/each}
      </div>
    </div>

    {@render pic(WIDE)}
    {@render pic(NARROW)}

    <div class="readout">
      <div class="stat">
        <span class="v num">{fmtHl(hl)}<small>步</small></span>
        <span class="k">半衰距离</span>
        <span class="k2">权重降到一半时离当前词多远</span>
      </div>
      <div class="stat">
        <span class="v num">{pctTxt(at32)}<small>%</small></span>
        <span class="k">32 步以前的 token 剩多少权重</span>
        <span class="k2">所选两维的 α<sup>32</sup> 取平均</span>
      </div>
      <div class="stat">
        <span class="v num">{mode === 'gdn' ? 1 : 8}<small>种</small></span>
        <span class="k">这个头里有几种衰减速度</span>
        <span class="k2">{mode === 'gdn' ? '每步一个数，所有维度一起乘' : '每维一种，q、k 在各维的乘积给它们加权'}</span>
      </div>
      <p class="state">{stateText(mode, pi)}</p>
    </div>
  </div>
  <figcaption class="caption">
    示意：8 个 key 维度，门取常数、不随词变；只画衰减，不画 delta 规则的改写。真实模型里一个头有 128 维，α 由当前词算出来（KDA 每个词每个头 128 个数，Gated DeltaNet 1 个数），所以“剩多少”取决于中间经过了哪些词。权重假设 q、k 的乘积只落在所选两维、各占一半。
  </figcaption>
</figure>

<style>
  .controls { display: flex; flex-direction: column; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; }
  .modes { display: flex; gap: 0.35rem; flex-wrap: wrap; justify-content: center; }
  .tabs { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem; align-items: center; }
  .tabs .lab { font-size: 0.8rem; color: var(--soft); margin-right: 0.3rem; }
  .tab { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.6rem; border: 1px solid var(--line); border-radius: 8px; background: none; color: var(--text); cursor: pointer; white-space: nowrap; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab:active { transform: scale(0.97); }
  .tab[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }

  .pic { display: block; width: 100%; max-width: 46rem; margin: 0.6rem auto 0; height: auto; }
  .pic.narrow { display: none; }
  @container (max-width: 40rem) {
    .pic.wide { display: none; }
    .pic.narrow { display: block; max-width: 19rem; }
    .narrow .head, .narrow .rl, .narrow .ax { font-size: 12px; }
  }
  .sym { font-family: 'KaTeX_Math', 'Times New Roman', serif; font-style: italic; }
  .rl.sym { font-size: 14px; }
  .head { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); }
  .head.start { text-anchor: start; }
  .rl { font-family: var(--font-ui); font-size: 10.5px; fill: var(--fig-text); text-anchor: end; }
  .ax { font-family: var(--font-ui); font-size: 10.5px; fill: var(--fig-text); text-anchor: middle; }
  .ax.start { text-anchor: start; } .ax.end { text-anchor: end; }
  .hc { fill: var(--fig-ink); transition: fill-opacity var(--dur-2) var(--ease-out); }
  .sel { fill: none; stroke: var(--ink); stroke-width: 1.4; opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .sel.on { opacity: 1; }
  .axis { stroke: var(--fig-line); stroke-width: 1; }
  .ref { stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 3 3; }
  .cv { fill: none; stroke: var(--fig-soft); stroke-width: 1.4; stroke-opacity: 0.55; transition: d var(--dur-3) var(--ease-move), stroke var(--dur-2) var(--ease-out), stroke-opacity var(--dur-2) var(--ease-out), stroke-width var(--dur-2) var(--ease-out); }
  .cv.on { stroke: var(--fig-ink); stroke-opacity: 1; stroke-width: 2.2; }

  .readout { max-width: 42rem; margin: 0.9rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @media (prefers-reduced-motion: reduce) { .cv { transition: none; } }
</style>
