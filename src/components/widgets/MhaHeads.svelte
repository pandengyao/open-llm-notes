<script lang="ts">
  // Multiple heads let "the same token hold several sets of attention weights at once": the 16 query heads of Qwen3-0.6B-Base, showing the weight the last word “小说” (novel) gives each earlier word.
  // The data is real (scripts/attention/attn_export.py). An <|endoftext|> is prepended as the opening token, and many heads put most of their weight on it (a sink).
  // To show whom each head picks within the sentence, every row drops the opening token and renormalizes (same measurement basis as scripts/gqa/gqa_tv2.py on the GQA page); the opening token's share is shown separately in the leftmost column.
  // The reader changes one variable: how many weight sets. “只允许一套” (one set only) averages the 16 heads' full distributions (opening token included) and replaces all 16 rows with that one distribution:
  // the opening-token column becomes the average opening share, and the in-sentence part is likewise renormalized without the opening token. This is not a retrained single-head model;
  // it only shows "how much each head's original allocation would have to change if every head were forced to use the same weights".
  import data from './attention-data.json';

  const toks: string[] = data.tokens;          // index 0 is the opening token
  const words = toks.slice(1);
  const layers = data.layers;
  const H = 16;
  let one = $state(false);
  let li = $state(2);                          // default: layer 6
  let L = $derived(layers[li]);
  let startShare: number[] = $derived(L.heads.map((r: number[]) => r[0]));
  let own: number[][] = $derived(L.heads.map((r: number[]) => { const s = r.slice(1); const t = s.reduce((a, b) => a + b, 0); return s.map((x) => x / t); }));
  // Average of the full distributions: index 0 is the opening share, the rest are the in-sentence tokens; then renormalize the in-sentence part, matching the per-row measurement basis
  let full = $derived(L.heads[0].map((_: number, j: number) => L.heads.reduce((a: number, r: number[]) => a + r[j], 0) / H));
  let avgStart = $derived(full[0]);
  let avg = $derived(full.slice(1).map((x: number) => x / (1 - full[0])));
  let rows = $derived(one ? own.map(() => avg) : own);
  let starts = $derived(one ? startShare.map(() => avgStart) : startShare);
  const tv = (a: number[], b: number[]) => 0.5 * a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0);
  const argmax = (r: number[]) => r.indexOf(Math.max(...r));
  let tops = $derived(own.map(argmax));
  let distinct = $derived(new Set(tops).size);
  let pairTv = $derived.by(() => { let s = 0, c = 0; for (let i = 0; i < H; i++) for (let j = i + 1; j < H; j++) { s += tv(own[i], own[j]); c++; } return s / c; });
  let lossAvg = $derived(own.reduce((a, r) => a + tv(r, avg), 0) / H);
  let topAvg = $derived(argmax(avg));
  let meanStart = $derived(startShare.reduce((a, b) => a + b, 0) / H);
  const pct0 = (x: number) => Math.round(x * 100);
  let note = $state('');
  function setOne(v: boolean) { if (v !== one) note = 'mode'; one = v; }
  function setLayer(i: number) { if (i !== li) note = 'layer'; li = i; }
</script>

<figure class="figure mh">
  <div class="figure-body">
    <div class="pick">
      <div class="group" role="radiogroup" aria-label="几套注意力分配">
        <button type="button" class="chip-btn" role="radio" aria-checked={!one} onclick={() => setOne(false)}>16 个头，各一套</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={one} onclick={() => setOne(true)}>只允许一套（16 套取平均）</button>
      </div>
      <div class="group" role="group" aria-label="看哪一层">
        <span class="lab">第几层</span>
        {#each layers as l, i}
          <button type="button" class="ex-btn" aria-pressed={li === i} onclick={() => setLayer(i)}>第 {l.layer + 1} 层</button>
        {/each}
      </div>
    </div>

    <div class="heat" role="img" aria-label="{one ? '一套' : '16 套'}注意力权重：当前词“小说”对句子里每个词的权重">
      <div class="hrow hhead">
        <span class="hn"></span>
        <span class="hs">开头拿走</span>
        {#each words as t}<span class="ht">{t}</span>{/each}
        <span class="hm">最大的给了</span>
      </div>
      {#each rows as r, i}
        {@const mx = Math.max(...r)}
        <div class="hrow">
          <span class="hn num">头 {i + 1}</span>
          <span class="hs num">{pct0(starts[i])}%</span>
          {#each r as p, j}
            <span class="cell" class:peak={p === mx} style="--p: {p}"><span class="cv num" class:light={p > 0.45}>{p >= 0.05 ? pct0(p) : ''}</span></span>
          {/each}
          <span class="hm">{words[argmax(r)]}</span>
        </div>
      {/each}
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{one ? 1 : distinct}<small>个</small></span>
        <span class="k">16 个头的句内最大权重落在几个不同的词上（不含开头）</span>
        <span class="k2">{one ? `都给了“${words[topAvg]}”：只有一套权重，只能有一个最大的` : '每个头只有一套权重，各自挑出一个最大的'}</span>
      </div>
      <div class="stat">
        <span class="v num">{(one ? lossAvg : pairTv).toFixed(2)}</span>
        <span class="k">{one ? '每个头的句内分配平均要改变多少' : '任意两个头的句内分配平均相差多少'}</span>
        <span class="k2">去掉开头后重新归一，再算总变差距离：0 表示完全一样，1 表示毫无重叠</span>
      </div>
      <p class="state">
        {#if one}
          {note === 'layer' ? `换到第 ${L.layer + 1} 层：` : '换成一套：'}16 行连同开头一列变得一模一样，每个头都把 {pct0(avgStart)}% 放在开头。每个头原来在句内的分配（去掉开头再归一），平均要把 {lossAvg.toFixed(2)} 的权重挪到别的词上，才能变成这一套；取回来的 <i>v</i> 也只剩这一种加权平均。
        {:else}
          {note === 'layer' ? `换到第 ${L.layer + 1} 层：` : ''}同一个词、同一时刻，16 个头各有一套权重，句内最大的分别落在 {distinct} 个不同的词上，两个头平均相差 {pairTv.toFixed(2)}。{meanStart > 0.3 ? `这一层平均有 ${pct0(meanStart)}% 的权重放在开头上（sink），表里没有算进去。` : ''}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    真实数据：Qwen3-0.6B-Base，句子“我昨天在书店买了一本小说”，前面加了一个 &lt;|endoftext|&gt; 当开头，当前词是最后一个词“小说”。每格是这个头给这个词的权重（%，小于 5% 不写数字），已经去掉开头标记、在句子的 8 个词里重新归一；开头拿走的份额写在左边一列。这个模型 16 个 query 头共用 8 组 K、V，相邻两个头的 K、V 是同一份，但 <i>q</i> 不同，权重也不同。“只允许一套”只是把 16 个头含开头标记的完整权重取平均，再按同样的口径拆出开头一列和句内各词，不是重新训练的单头模型：单头模型自己会学成什么样，这里没有测。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-direction: column; align-items: center; gap: 0.7rem; }
  .group { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.4rem; }
  .lab { font-size: 0.84rem; color: var(--soft); margin-right: 0.4rem; }
  .ex-btn { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.7rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .ex-btn:active { transform: scale(0.97); }
  .ex-btn:hover { color: var(--ink); background: var(--wash); }
  .ex-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }

  .heat { max-width: 44rem; margin: 1.1rem auto 0; display: flex; flex-direction: column; gap: 2px; }
  .hrow { display: grid; grid-template-columns: 3rem 3.6rem repeat(8, minmax(0, 1fr)) 4.6rem; gap: 2px; align-items: stretch; height: 1.35rem; }
  .hhead { height: auto; margin-bottom: 0.25rem; align-items: end; }
  .ht { font-family: var(--font-serif); font-size: 0.86rem; color: var(--ink); text-align: center; white-space: nowrap; }
  .hn { font-size: 0.72rem; color: var(--soft); align-self: center; }
  .hs { font-size: 0.72rem; color: var(--soft); align-self: center; text-align: right; padding-right: 0.55rem; }
  .hhead .hs, .hhead .hm { font-size: 0.7rem; line-height: 1.3; }
  .hm { font-size: 0.78rem; color: var(--text); align-self: center; padding-left: 0.55rem; font-family: var(--font-serif); white-space: nowrap; }
  .hhead .hm { font-family: var(--font-ui); color: var(--soft); }
  .cell { position: relative; display: grid; place-items: center; border-radius: 3px; background: color-mix(in srgb, var(--fig-ink) calc(var(--p) * 100%), var(--fig-fill)); transition: background-color var(--dur-3) var(--ease-move), box-shadow var(--dur-2) var(--ease-out); }
  .cell.peak { box-shadow: inset 0 0 0 1.5px var(--fig-ink); }
  .cv { font-size: 0.66rem; color: var(--ink); transition: color var(--dur-2) var(--ease-out); }
  .cv.light { color: var(--surface); }
  /* Narrow figures: with the label columns at full width the eight word columns would get 8 px each.
     The rightmost column repeats what the outlined peak cell already shows, so it goes, and the head and
     opening-share columns shrink to their numbers. Every two-character word sits between one-character
     words, so a header slightly wider than its column still clears its neighbours. */
  @container (max-width: 30rem) {
    .hrow { grid-template-columns: 1.8rem 2.3rem repeat(8, minmax(0, 1fr)); }
    .hm { display: none; }
    .hn { font-size: 0.66rem; }
    .hs { font-size: 0.66rem; padding-right: 0.3rem; }
    /* two characters per line, so the header breaks as “开头 / 拿走” */
    .hhead .hs { font-size: 0.62rem; justify-self: end; box-sizing: content-box; width: 2.2em; }
    .ht { font-size: 0.8rem; }
  }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
