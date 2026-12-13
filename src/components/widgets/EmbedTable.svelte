<script lang="ts">
  // Pairwise cosine similarity among 12 words in the embedding table, comparing three cases: not learned (one-hot), random init, and after training.
  // “训练以后” (after training) is measured: model.embed_tokens.weight of Qwen3-0.6B-Base (151,936 × 1024, BF16),
  // exported to embed-table.json by scripts/embedding/emb_sim.py export; nearest neighbours are searched over all 151,643 regular vocabulary entries.
  // “随机初始化” (random init) is illustrative: also 1024-dim, drawn from a normal distribution (numpy seed 0); cosine does not depend on the standard deviation.
  // Only one variable changes at a time: the three buttons on top switch how the table was obtained; clicking a word on the left only changes whose nearest neighbours are shown on the right.
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  import data from './embed-table.json';

  type Mode = 'onehot' | 'random' | 'trained';
  const modes: { id: Mode; label: string }[] = [
    { id: 'onehot', label: '不学：one-hot' },
    { id: 'random', label: '随机初始化' },
    { id: 'trained', label: '训练以后' },
  ];
  let mode: Mode = $state('trained');
  let sel = $state(0);
  const W = data.words, G = data.groups, N = W.length;
  const eye = W.map((_, i) => W.map((_, j) => (i === j ? 1 : 0)));
  let M = $derived(mode === 'onehot' ? eye : mode === 'random' ? data.random : data.trained);
  const mean = (m: number[][], same: boolean) => {
    let s = 0, n = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (i !== j && (G[i] === G[j]) === same) { s += m[i][j]; n++; }
    return s / n;
  };
  let inG = $derived(mean(M, true));
  let outG = $derived(mean(M, false));
  const f2 = (x: number) => (Math.abs(x) < 0.005 ? '0.00' : x.toFixed(2));

  // Heatmap: darker cell = more similar; negative values are drawn as light as 0.
  // Two drawings of the same matrix: the wide one, and a narrow one with smaller cells that phones show at about 1×,
  // so its labels stay 11–13 px instead of shrinking to about 7 px (C: cell size, X0: room for row labels, lab: how far
  // the selected-row outline reaches into the labels).
  type Geo = { C: number; X0: number; lab: number };
  const WIDE: Geo = { C: 27, X0: 64, lab: 56 };
  const NARROW: Geo = { C: 17, X0: 44, lab: 42 };
  const Y0 = 8;
  const shade = (v: number) => (v >= 0.999 ? 88 : Math.max(0, Math.min(1, v / 0.6)) * 70);
  // same-group blocks: drawn along the diagonal
  const blocks: { a: number; b: number }[] = [];
  for (let i = 0; i < N; ) { let j = i; while (j + 1 < N && G[j + 1] === G[i]) j++; blocks.push({ a: i, b: j }); i = j + 1; }
  const tok = (s: string) => s.replace(/^ /, '␣');
  let nb = $derived(data.neighbors[sel]);
</script>

{#snippet heat({ C, X0, lab }: Geo, cls: string)}
  <svg viewBox="0 0 {X0 + N * C + 6} {Y0 + N * C + 40}" class="heat {cls}" role="img" aria-label="12 个词两两之间的余弦相似度，同组平均 {f2(inG)}，不同组平均 {f2(outG)}">
      {#each W as w, i}
        <text x={X0 - 8} y={Y0 + i * C + C / 2 + 4.5} class="wl" class:on={i === sel}>{w}</text>
        <text x={X0 + i * C + C / 2} y={Y0 + N * C + 16} class="wc">{w.length > 1 ? w[0] : w}</text>
        {#each W as _, j}
          <rect x={X0 + j * C + 1} y={Y0 + i * C + 1} width={C - 2} height={C - 2} rx="2" class="cell"
            style="fill: color-mix(in srgb, var(--fig-ink) {shade(M[i][j])}%, var(--surface))" />
        {/each}
      {/each}
      {#each blocks as b}
        <rect x={X0 + b.a * C} y={Y0 + b.a * C} width={(b.b - b.a + 1) * C} height={(b.b - b.a + 1) * C} rx="3" class="blk" />
      {/each}
      <rect x={X0 - lab} y={Y0 + sel * C} width={N * C + lab} height={C} rx="3" class="selrow" />
      <text x={X0 + (N * C) / 2} y={Y0 + N * C + 36} class="cap">列的顺序和行相同（两字词只写第一个字）</text>
    </svg>
{/snippet}

<figure class="figure emb">
  <div class="figure-body">
    <div class="modes" role="radiogroup" aria-label="Embedding 表是怎么来的">
      {#each modes as m}<button type="button" class="chip-btn" role="radio" aria-checked={mode === m.id} onclick={() => (mode = m.id)}>{m.label}</button>{/each}
    </div>

    <div class="body">
      {@render heat(WIDE, 'heat-wide')}
      {@render heat(NARROW, 'heat-narrow')}

      <div class="side">
        <div class="pick" role="radiogroup" aria-label="看哪个词的最近邻">
          {#each W as w, i}<button type="button" class="step-btn" role="radio" aria-checked={sel === i} onclick={() => (sel = i)}>{w}</button>{/each}
        </div>
        <div class="nb-wrap">
          {#key mode + sel}
            <div class="nb" in:fade={t(2)}>
              <p class="nb-h">全词表里离“{W[sel]}”最近的 5 个</p>
              {#if mode === 'trained'}
                <ol>
                  {#each nb as [s, v]}
                    <li><span class="nt">{tok(s)}</span><span class="nbar" style="width: {v * 100}%"></span><span class="nv num">{v.toFixed(2)}</span></li>
                  {/each}
                </ol>
              {:else if mode === 'random'}
                <p class="nb-t">随便哪几个词。1024 维的随机方向两两之间的余弦大多落在 ±0.1 以内，谁离谁近只是运气，和意思无关。</p>
              {:else}
                <p class="nb-t">没有。one-hot 里任何两个不同的词都正交，余弦都是 0，谁也不比谁更近。</p>
              {/if}
            </div>
          {/key}
        </div>
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{f2(inG)}</span>
        <span class="k">同组的词，平均余弦</span>
        <span class="k2">猫狗兔、书纸笔、北京上海……组内两两的平均</span>
      </div>
      <div class="stat">
        <span class="v num">{f2(outG)}</span>
        <span class="k">不同组的词，平均余弦</span>
        <span class="k2">{mode === 'trained' ? `全词表随机挑两个词平均 ${data.randomPairMean.toFixed(2)}` : '　'}</span>
      </div>
      <div class="stat">
        <span class="v num">{mode === 'onehot' ? '151,936' : '1,024'}</span>
        <span class="k">每个词用几个数表示</span>
        <span class="k2">{mode === 'onehot' ? '词表多大就有多少维，只有一位是 1' : '一行 1024 个数（Qwen3-0.6B 的 hidden_size）'}</span>
      </div>
      {#key mode}
        <p class="state" in:fade={t(2)}>
          {#if mode === 'onehot'}
            每个词是一个只有一位是 1 的长向量，任何两个不同的词都正交，输入本身不告诉模型谁和谁像。词和词之间的相似，只能靠后面的权重去学。
          {:else if mode === 'random'}
            训练开始前，每行是 1024 个随机数。同组和不同组的余弦都在 0 附近，表里还没有任何关于用法的信息。
          {:else}
            训练以后，同组的词明显更近：猫和狗 {f2(data.trained[0][1])}，北京和上海 {f2(data.trained[6][7])}。没有人告诉模型它们是一类，相近是训练推出来的。
          {/if}
        </p>
      {/key}
    </div>
  </div>
  <figcaption class="caption">
    “训练以后”是实测：Qwen3-0.6B-Base 的输入 Embedding 表（151,936 × 1024，和输出层共用），每个词都是单独一个 token；最近邻在全部 151,643 个普通词条里找，␣ 表示开头的空格。“随机初始化”是示意：同样 1024 维的正态随机向量。“不学”指直接把 one-hot 向量送进模型。数据由仓库的 scripts/embedding/emb_sim.py 导出。
  </figcaption>
</figure>

<style>
  .modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem; margin-bottom: 1rem; }
  .body { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 1.6rem; align-items: start; max-width: 46rem; margin: 0 auto; }
  .heat { display: block; width: 100%; height: auto; }
  .heat-narrow { display: none; }
  .wl { font-family: var(--font-serif); font-size: 13px; fill: var(--fig-text); text-anchor: end; transition: fill var(--dur-1) var(--ease-out); }
  .wl.on { fill: var(--ink); }
  .wc { font-family: var(--font-serif); font-size: 12px; fill: var(--fig-text); text-anchor: middle; }
  .cap { font-size: 12px; fill: var(--fig-text); text-anchor: middle; }
  .cell { transition: fill var(--dur-2) var(--ease-out); }
  .blk { fill: none; stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 3 2; }
  .selrow { fill: none; stroke: var(--fig-ink); stroke-width: 1.5; transition: y var(--dur-2) var(--ease-move); }

  .side { display: flex; flex-direction: column; gap: 0.8rem; }
  .pick { display: flex; flex-wrap: wrap; gap: 0.25rem; }
  .step-btn { font-family: var(--font-serif); font-size: 0.85rem; min-height: 30px; padding: 0 0.5rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  .step-btn[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }
  .nb-wrap { display: grid; min-height: 12.5rem; }
  .nb { grid-area: 1 / 1; }
  .nb-h { margin: 0 0 0.5rem; font-size: 0.8rem; color: var(--soft); }
  .nb ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.3rem; }
  .nb li { display: grid; grid-template-columns: 6.5rem 1fr 2.6rem; align-items: center; gap: 0.5rem; }
  .nt { font-family: var(--font-serif); font-size: 0.98rem; color: var(--ink); white-space: pre; overflow: hidden; text-overflow: ellipsis; }
  .nbar { height: 10px; border-radius: 0 2px 2px 0; background: color-mix(in srgb, var(--fig-ink) 45%, var(--surface)); }
  .nv { font-size: 0.82rem; color: var(--ink); text-align: right; }
  .nb-t { margin: 0; font-family: var(--font-serif); font-size: 0.95rem; line-height: 1.7; color: var(--text); }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.8rem; row-gap: 0.5rem; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: 2.6em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 34rem) {
    .body { grid-template-columns: minmax(0, 1fr); gap: 0.85rem; }
    .heat-wide { max-width: 22rem; margin-inline: auto; }
    .nb li { grid-template-columns: minmax(4.5rem, 6rem) minmax(0, 1fr) 2.45rem; }
  }
  /* Phones: the narrow drawing, capped at 18rem so its text grows to at most about 1.15× */
  @container (max-width: 26rem) {
    .heat-wide { display: none; }
    .heat-narrow { display: block; max-width: 18rem; margin-inline: auto; }
    .heat-narrow .cap { font-size: 11px; }
  }
</style>
