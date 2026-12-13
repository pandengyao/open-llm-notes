<script lang="ts">
  // Mamba's selective scan: 12 tokens; the 1st, 4th and 8th are the ones to remember (A, B, C), the rest are filler.
  // One channel, state dimension 1, A = −1, B = 1, discretized with zero-order hold (Gu & Dao 2023, arXiv:2312.00752, Eq. 4, Theorem 1):
  //   a_t = exp(−Δ_t), h_t = a_t h_{t−1} + (1 − a_t) x_t
  // Unrolled as y = M x with M_ij = (1 − a_j) Π_{s=j+1..i} a_s: row i is how much each token contributes to the state at step i (the matrix form from Mamba-2, arXiv:2405.21060 §3).
  // Only one variable changes: how Δ is chosen. Fixed at 0.1, fixed at 2 (non-selective, LTI), or set by the current token (0.7 for tokens to remember, 0.005 for filler).
  // Every number is computed live in the browser; scripts/mamba/mamba_scan.py checked the summary values.
  const toks = ['A', '·', '·', 'B', '·', '·', '·', 'C', '·', '·', '·', '·'];
  const T = toks.length;
  const isC = (j: number) => toks[j] !== '·';
  const opts = [
    { id: 'small', label: '固定 Δ = 0.1', d: (_: number) => 0.1 },
    { id: 'big', label: '固定 Δ = 2', d: (_: number) => 2 },
    { id: 'sel', label: '选择性：Δ 由当前词算', d: (j: number) => (isC(j) ? 0.7 : 0.005) },
  ];
  let oi = $state(0);
  let D = $derived(Array.from({ length: T }, (_, j) => opts[oi].d(j)));
  let a = $derived(D.map((x) => Math.exp(-x)));
  let M = $derived(Array.from({ length: T }, (_, i) => Array.from({ length: T }, (_, j) => {
    if (j > i) return 0;
    let p = 1 - a[j];
    for (let s = j + 1; s <= i; s++) p *= a[s];
    return p;
  })));
  let w = $derived(M[T - 1]);
  let content = $derived(w.reduce((s, x, j) => s + (isC(j) ? x : 0), 0));
  let filler = $derived(w.reduce((s, x, j) => s + (isC(j) ? 0 : x), 0));
  const pct = (x: number) => (x < 0.001 ? '0' : x < 0.1 ? (x * 100).toFixed(1) : Math.round(x * 100).toString());

  // Layout: the top row is each token's Δ (bar height, capped at 2) and a = exp(−Δ); below is the matrix M, with the last row outlined
  const X0 = 150, CW = 26, DY = 6, DH = 34, TY = 74, MY = 96;
  const cx = (j: number) => X0 + j * CW;
  const op = (m: number) => 0.03 + Math.sqrt(Math.min(m, 1)) * 0.82;
  const H = MY + T * CW + 16;
  // Narrow drawing for phones (300 units, shown at about 0.88×): the wide one is 600 units and its labels shrank to
  // about 4 px there. Row and section labels move onto their own lines, the per-token a values (constant within each
  // kind of token) become one line of text, and the notes beside the matrix go under it.
  const NX0 = 20, NCW = 23, NDY = 18, NDH = 30, NTY = 92, NMY = 128;
  const ncx = (j: number) => NX0 + j * NCW;
  const NH = NMY + T * NCW + 26;
  const fa = (x: number) => x.toFixed(3).replace(/^0/, '');
  let aLine = $derived(oi === 2 ? `A、B、C 是 ${fa(a[0])}，其余 ${fa(a[1])}` : `每个词都是 ${fa(a[0])}`);
  const states = [
    () => `所有词用同一个 Δ = 0.1：每个词都写进一点，旧内容每步留 0.905。到第 12 个词，A、B、C 合计只占 ${pct(content)}%，9 个填充词占 ${pct(filler)}%：模型分不出哪个词该记。矩阵每条斜线上的数都一样，权重只看隔了几个词，这就是一个卷积。`,
    () => `Δ = 2：旧内容每步只留 0.135，新词几乎整个覆盖状态。到第 12 个词，状态里 ${pct(w[T - 1])}% 是最后一个填充词，A、B、C 合计约 ${pct(content)}%。固定的 Δ 只能在“每个都记一点”和“只记最后一个”之间挑，不能按内容挑。`,
    () => `Δ 由当前词算出：A、B、C 的 Δ 是 0.7，写进一半；填充词的 Δ 只有 0.005，几乎不写，旧状态原样通过。到第 12 个词，A、B、C 合计占 ${pct(content)}%，填充词只占 ${pct(filler)}%。斜线上的数不再相等：权重取决于中间经过了哪些词，不再是卷积。`,
  ];
</script>

<figure class="figure ms">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label="Δ 怎么取">
      {#each opts as o, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={oi === i} onclick={() => (oi = i)}>{o.label}</button>
      {/each}
    </div>

    <svg viewBox="0 0 600 {H}" class="pic wide" role="img" aria-label="{opts[oi].label}：第 12 步的状态里，要记的 A、B、C 合计占 {pct(content)}%，填充词占 {pct(filler)}%">
      <!-- Each token's Δ: when a bar's value changes it scales to the new value -->
      <text x={X0 - 12} y={DY + DH - 14} class="rl">写入比例</text>
      <text x={X0 - 12} y={DY + DH - 2} class="rl">1 − a</text>
      <line x1={X0 - 2} y1={DY + DH} x2={cx(T)} y2={DY + DH} class="axis" />
      {#each D as _, j}
        <rect x={cx(j) + 5} y={DY} width={CW - 10} height={DH} class="db" class:c={isC(j)} style="transform: scaleY({Math.max(1 - a[j], 0.02)})" />
        <text x={cx(j) + CW / 2} y={DY + DH + 13} class="av num">{a[j].toFixed(3).replace(/^0/, '')}</text>
      {/each}
      <text x={X0 - 12} y={DY + DH + 13} class="rl">留下 a = e<tspan baseline-shift="super" font-size="9">−Δ</tspan></text>

      <!-- tokens -->
      {#each toks as t, j}
        <rect x={cx(j) + 2} y={TY - 12} width={CW - 4} height="18" rx="4" class="tok" class:c={isC(j)} />
        <text x={cx(j) + CW / 2} y={TY + 1.5} class="tt" class:c={isC(j)}>{t}</text>
      {/each}
      <text x={X0 - 12} y={TY + 1.5} class="rl">输入的词</text>

      <!-- Matrix M: row i = how much each token contributes to the state at step i -->
      {#each M as row, i}
        <text x={X0 - 8} y={MY + i * CW + 16} class="rl num">第 {i + 1} 步</text>
        {#each row as m, j}
          {#if j <= i}
            <rect x={cx(j) + 1} y={MY + i * CW + 1} width={CW - 2} height={CW - 2} rx="2.5" class="mc" style="fill-opacity: {op(m)}" />
            {#if i === T - 1}<text x={cx(j) + CW / 2} y={MY + i * CW + 16.5} class="mv num" class:inv={op(m) > 0.5}>{Math.round(m * 100)}</text>{/if}
          {/if}
        {/each}
      {/each}
      <rect x={cx(0) - 1} y={MY + (T - 1) * CW - 1} width={T * CW + 2} height={CW + 2} rx="4" class="last" />
      <text x={cx(T) + 8} y={MY + (T - 1) * CW + 11} class="side">第 12 步的状态</text>
      <text x={cx(T) + 8} y={MY + (T - 1) * CW + 25} class="side soft">各词占多少（%）</text>
      <text x={cx(T) + 8} y={MY + 4 * CW} class="side soft">第 i 行第 j 列：</text>
      <text x={cx(T) + 8} y={MY + 4 * CW + 15} class="side soft">第 j 个词在第 i 步</text>
      <text x={cx(T) + 8} y={MY + 4 * CW + 30} class="side soft">的状态里占多少</text>
    </svg>

    <svg viewBox="0 0 300 {NH}" class="pic narrow" role="img" aria-label="{opts[oi].label}：第 12 步的状态里，要记的 A、B、C 合计占 {pct(content)}%，填充词占 {pct(filler)}%">
      <text x={NX0} y="12" class="nl">写入比例 1 − a</text>
      <line x1={NX0 - 2} y1={NDY + NDH} x2={ncx(T)} y2={NDY + NDH} class="axis" />
      {#each D as _, j}
        <rect x={ncx(j) + 4} y={NDY} width={NCW - 8} height={NDH} class="db" class:c={isC(j)} style="transform: scaleY({Math.max(1 - a[j], 0.02)})" />
      {/each}
      <text x={NX0} y={NDY + NDH + 17} class="nl">留下 a = e<tspan baseline-shift="super" font-size="9">−Δ</tspan>：{aLine}</text>
      <text x={NX0 - 5} y={NTY + 1.5} class="rl">词</text>
      {#each toks as t, j}
        <rect x={ncx(j) + 2} y={NTY - 12} width={NCW - 4} height="18" rx="4" class="tok" class:c={isC(j)} />
        <text x={ncx(j) + NCW / 2} y={NTY + 1.5} class="tt" class:c={isC(j)}>{t}</text>
      {/each}
      <text x={NX0} y={NMY - 8} class="nl">第 i 行：第 i 步的状态里各词占多少</text>
      {#each M as row, i}
        <text x={NX0 - 5} y={NMY + i * NCW + 15.5} class="rl num">{i + 1}</text>
        {#each row as m, j}
          {#if j <= i}
            <rect x={ncx(j) + 1} y={NMY + i * NCW + 1} width={NCW - 2} height={NCW - 2} rx="2.5" class="mc" style="fill-opacity: {op(m)}" />
            {#if i === T - 1}<text x={ncx(j) + NCW / 2} y={NMY + i * NCW + 15.5} class="mv num" class:inv={op(m) > 0.5}>{Math.round(m * 100)}</text>{/if}
          {/if}
        {/each}
      {/each}
      <rect x={ncx(0) - 1} y={NMY + (T - 1) * NCW - 1} width={T * NCW + 2} height={NCW + 2} rx="4" class="last" />
      <text x={NX0} y={NMY + T * NCW + 18} class="nl"><tspan class="strong">第 12 步的状态</tspan>：各词占多少（%）</text>
    </svg>

    <div class="readout">
      <div class="stat">
        <span class="v num">{pct(content)}<small>%</small></span>
        <span class="k">A、B、C 合计占多少</span>
        <span class="k2">第 12 步的状态里，3 个要记的词的权重之和</span>
      </div>
      <div class="stat">
        <span class="v num">{pct(filler)}<small>%</small></span>
        <span class="k">9 个填充词合计占多少</span>
        <span class="k2">其余是初始状态 0 留下的空位</span>
      </div>
      <div class="stat">
        <span class="v num">{pct(w[0])}<small>%</small></span>
        <span class="k">最早的 A 还剩多少</span>
        <span class="k2">A 写入时的 1 − a，乘上之后每一步的 a</span>
      </div>
      <p class="state">{states[oi]()}</p>
    </div>
  </div>
  <figcaption class="caption">
    示意：一个通道、状态只有 1 维（A = −1、B = 1），Δ 是手工取的；上面的柱子是每个词写进状态的比例 1 − a，a = e<sup>−Δ</sup> 是旧状态留下的比例。真实的 Mamba 里 Δ 由当前词经一个线性层和 softplus 算出，状态有 N 维（Mamba-2 常取 64 到 256），B、C 也随词变，决定写进状态的哪几维、读哪几维。矩阵里每格的深浅按权重的平方根画，小权重也看得见；最后一行的数是百分比。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.4rem; }
  .pic { display: block; width: 100%; max-width: 44rem; margin: 0.9rem auto 0; height: auto; }
  .pic.narrow { display: none; }
  @container (max-width: 40rem) {
    .pic.wide { display: none; }
    .pic.narrow { display: block; max-width: 19rem; }
    .narrow .rl, .narrow .mv { font-size: 12px; }
  }
  .nl { font-family: var(--font-ui); font-size: 12px; fill: var(--fig-text); }
  .nl .strong { fill: var(--ink); font-weight: 600; }
  .rl { font-family: var(--font-ui); font-size: 10.5px; fill: var(--fig-text); text-anchor: end; }
  .axis { stroke: var(--fig-line); stroke-width: 1; }
  .db { fill: var(--fig-soft); fill-opacity: 0.55; transform-box: fill-box; transform-origin: 50% 100%; transition: transform var(--dur-3) var(--ease-move); }
  .db.c { fill: var(--fig-ink); fill-opacity: 0.85; }
  .av { font-family: var(--font-ui); font-size: 10px; fill: var(--fig-text); text-anchor: middle; }
  .tok { fill: var(--surface); stroke: var(--fig-line); stroke-width: 1; }
  .tok.c { fill: var(--fig-fill); stroke: var(--fig-ink); stroke-width: 1.3; }
  .tt { font-family: var(--font-ui); font-size: 12px; fill: var(--fig-text); text-anchor: middle; }
  .tt.c { fill: var(--ink); font-weight: 650; }
  .mc { fill: var(--fig-ink); transition: fill-opacity var(--dur-2) var(--ease-out); }
  .mv { font-family: var(--font-ui); font-size: 10px; fill: var(--ink); text-anchor: middle; transition: fill var(--dur-2) var(--ease-out); }
  .mv.inv { fill: var(--surface); }
  .last { fill: none; stroke: var(--ink); stroke-width: 1.4; }
  .side { font-family: var(--font-ui); font-size: 11.5px; fill: var(--ink); font-weight: 600; }
  .side.soft { fill: var(--fig-text); font-weight: 400; font-size: 11px; }

  .readout { max-width: 42rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @media (prefers-reduced-motion: reduce) { .db { transition: none; } }
</style>
