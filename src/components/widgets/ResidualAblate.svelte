<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  import data from './residual-ablate.json';
  // Measured on Qwen3-0.6B-Base (scripts/residual/qwen_skip_cut.py): change only 1 layer at a time (attention + FFN), leave the other 27 layers untouched, no retraining.
  //   Skip: this layer adds nothing; the trunk passes through unchanged
  //   Cut the residual: keep this layer's two sublayers but don't add them back onto the trunk; the sublayer output replaces the trunk directly (like a plain stack)
  // First 4 × 1024 tokens of the WikiText-2 test set, float32. Bars show perplexity on a log scale, starting from the original model's line.
  // Switching method loads a different experiment, cross-faded as a whole; click a bar to see that layer's numbers.
  const L = data.skip.length;
  const BASE = data.base;
  const kinds = [
    { id: 'skip', label: '跳过这一层' },
    { id: 'cut', label: '切断这一层的残差' },
  ] as const;
  let kind: 'skip' | 'cut' = $state('skip');
  let pick = $state(14);
  let vals = $derived(data[kind] as number[]);
  let v = $derived(vals[pick - 1]);
  const LO = 1, HI = 9;   // 10 to 1 billion
  const ly = (p: number) => (Math.log10(Math.max(p, 10)) - LO) / (HI - LO);
  const ticks = [10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9];
  const tl: Record<number, string> = { 10: '10', 100: '100', 1e3: '1千', 1e4: '1万', 1e5: '10万', 1e6: '100万', 1e7: '1千万', 1e8: '1亿', 1e9: '10亿' };
  // Two drawings of the same bars: wide, and narrow for phones (shown at about 0.9×; the wide one is 690 units, so its
  // axis labels shrank to about 4 px there). Same scales, only the geometry differs.
  type Geo = { cls: string; W: number; X0: number; CW: number; pad: number };
  const WIDE: Geo = { cls: 'wide', W: 690, X0: 52, CW: 620, pad: 2 };
  const NARROW: Geo = { cls: 'narrow', W: 300, X0: 46, CW: 248, pad: 1.2 };
  const H = 200, Y0 = 10;
  const bwOf = (g: Geo) => g.CW / L;
  const y = (p: number) => Y0 + H - ly(p) * H;
  const fmt = (p: number) => (p < 100 ? p.toFixed(2) : Math.round(p).toLocaleString('en-US'));
  const bad = (p: number) => p > BASE * 2;
  let note = $derived.by(() => {
    if (kind === 'skip') {
      if (pick <= 3) return `第 ${pick} 层不能跳：困惑度 ${fmt(v)}。前 3 层在第 0 个 token 上写出了一个很大的激活（主干均方根从 ${data.tok0_rms_in[pick - 1]} 涨到第 4 层输入时的 ${data.tok0_rms_in[3]}，其余 token 只有 0.4 左右），这和注意力 sink 有关，是一个可能的原因，这里没有单独验证。`;
      if (pick === L) return `最后一层直接连着输出层，跳过它困惑度到 ${fmt(v)}，比中间层影响大，但模型还能用。`;
      return `跳过第 ${pick} 层，困惑度从 ${BASE.toFixed(1)} 变成 ${fmt(v)}。后面的层读的主干上，只少了这一层的改动量，别的都还在。`;
    }
    if (pick === 1) return `第 1 层比较特殊：词向量本身很小（均方根约 ${data.rms_in[0]}），第一个注意力写进来的东西比它大 7 倍，丢掉主干损失相对少，但困惑度也到了 ${fmt(v)}。`;
    return `切断第 ${pick} 层的残差，困惑度 ${fmt(v)}。子层的输出只是一个改动量，单独拿出来不是完整的表示，后面的层读不懂它。`;
  });
</script>

{#snippet chart(g: Geo)}
  <svg viewBox="0 0 {g.W} {H + 46}" class="chart {g.cls}" role="group" aria-label="每次改一层时的困惑度">
    {#each ticks as tk}
      <line x1={g.X0} x2={g.X0 + g.CW} y1={y(tk)} y2={y(tk)} class="gl" />
      <text x={g.X0 - 6} y={y(tk) + 4} class="yt">{tl[tk]}</text>
    {/each}
    <line x1={g.X0} x2={g.X0 + g.CW} y1={y(BASE)} y2={y(BASE)} class="base" />
    <text x={g.X0 + g.CW - 4} y={y(BASE) - 5} class="bl">原模型 {BASE.toFixed(1)}</text>
    {#key kind}
      <g in:fade={t(2)}>
        {#each vals as p, i}
          <rect x={g.X0 + i * bwOf(g) + g.pad} y={y(p)} width={bwOf(g) - 2 * g.pad} height={Math.max(y(BASE) - y(p), 1.5)} rx="2" class="bar" class:bad={bad(p)} class:on={pick === i + 1} />
        {/each}
      </g>
    {/key}
    {#each vals as _, i}
      <rect x={g.X0 + i * bwOf(g)} y={Y0} width={bwOf(g)} height={H + 22} class="hit" role="button" tabindex="0" aria-label="第 {i + 1} 层" aria-pressed={pick === i + 1}
        onclick={() => (pick = i + 1)} onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick = i + 1; } if (e.key === 'ArrowRight') pick = Math.min(L, pick + 1); if (e.key === 'ArrowLeft') pick = Math.max(1, pick - 1); }} />
      {#if (i + 1) % 3 === 1 || i + 1 === L}<text x={g.X0 + i * bwOf(g) + bwOf(g) / 2} y={Y0 + H + 16} class="xt" class:on={pick === i + 1}>{i + 1}</text>{/if}
    {/each}
    <rect x={g.X0 + (pick - 1) * bwOf(g)} y={Y0} width={bwOf(g)} height={H} class="sel" />
    <text x={g.X0 + g.CW / 2} y={Y0 + H + 36} class="xl">改的是第几层（从 1 数）</text>
  </svg>
{/snippet}

<figure class="figure ra">
  <div class="figure-body">
    <div class="modes" role="radiogroup" aria-label="怎么删">
      {#each kinds as k}<button type="button" class="chip-btn" role="radio" aria-checked={kind === k.id} onclick={() => (kind = k.id)}>{k.label}</button>{/each}
    </div>
    {@render chart(WIDE)}
    {@render chart(NARROW)}

    <div class="readout">
      <div class="stat"><span class="v num" class:bad={bad(v)}>{fmt(v)}</span><span class="k">第 {pick} 层：困惑度（越低越好）</span></div>
      <div class="stat"><span class="v num">{v / BASE < 10 ? `× ${(v / BASE).toFixed(2)}` : `× ${Math.round(v / BASE).toLocaleString('en-US')}`}</span><span class="k">和原模型比</span></div>
      {#key kind + pick}<p class="state" class:bad={bad(v)} in:fade={t(2)}>{note}</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    Qwen3-0.6B-Base 实测：每次只改一层（注意力和 FFN 两个子层），其余层不动，不再训练；WikiText-2 测试集前 4 × 1024 个 token，float32。纵轴是困惑度的对数刻度，柱子从原模型的 {BASE.toFixed(1)} 画起，红框是比原模型差一倍以上。点柱子或用方向键看每一层。脚本在 scripts/residual/qwen_skip_cut.py。
  </figcaption>
</figure>

<style>
  .modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .chart { display: block; width: 100%; max-width: 46rem; margin: 1rem auto 0; overflow: visible; }
  .chart.narrow { display: none; }
  @container (max-width: 34rem) {
    .chart.wide { display: none; }
    .chart.narrow { display: block; max-width: 19rem; }
    .narrow .yt, .narrow .xt, .narrow .bl, .narrow .xl { font-size: 12px; }
  }
  .gl { stroke: color-mix(in srgb, var(--fig-soft) 25%, transparent); stroke-width: 1; }
  /* Drawing units: the wide chart is shown at 0.9–1× */
  .yt, .xt { font-size: 11px; fill: var(--soft); font-variant-numeric: tabular-nums; }
  .yt { text-anchor: end; }
  .xt { text-anchor: middle; }
  .xt.on { fill: var(--ink); }
  .xl { font-size: 11px; fill: var(--soft); text-anchor: middle; }
  .base { stroke: var(--fig-ink); stroke-width: 1.5; }
  .bl { font-size: 11px; fill: var(--soft); text-anchor: end; }
  .bar { fill: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); transition: fill var(--dur-1) var(--ease-out); }
  .bar.bad { fill: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); stroke: var(--c-bad); stroke-width: 1.5; }
  .bar.on:not(.bad) { fill: var(--fig-ink); }
  .bar.on.bad { fill: color-mix(in srgb, var(--c-bad) 40%, var(--surface)); }
  .hit { fill: transparent; cursor: pointer; outline: none; }
  .hit:focus-visible { stroke: var(--brand); stroke-width: 1.5; }
  .sel { fill: none; stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 2 3; pointer-events: none; transition: x var(--dur-2) var(--ease-move); }

  .readout { max-width: 44rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
</style>
