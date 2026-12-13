<script lang="ts">
  // N-gram lookup hashing (illustrative): every 2-gram in a passage is hashed into a few small tables; see whether it lands in the same row as another 2-gram.
  // Only one variable changes: the number of hash heads (1 to 4). Clicking a 2-gram picks a different object to look up (a new object, same rule). The selected one is drawn in ink; those colliding with it in every head are drawn in red.
  // The hash follows inference/engram.py of DeepSeek-V4.1-Flash: multiply each token ID by an odd number, then XOR;
  //   that integer for a 2-gram, taken modulo one prime per head, is its row index in that head's table.
  // Illustrative parts: the token IDs (in order of first appearance, plus 101), the two multipliers 40001 and 9973, and the four primes 11, 13, 17, 19.
  //   In the real model every prime is above 16 million and the tables are far larger; the tables are shrunk here so collisions become visible within a single passage.
  // Same numbers as scripts/ngram-embedding/engram_numbers.py.
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';

  const tokens = ['中国', '四大', '发明', '包括', '：', '造纸', '术', '、', '指南', '针', '、', '火药', '和', '印刷', '术', '。'];
  const vocab = new Map<string, number>();
  const ids = tokens.map((tk) => { if (!vocab.has(tk)) vocab.set(tk, 101 + vocab.size); return vocab.get(tk)!; });
  const M0 = 40001, M1 = 9973;
  const PRIMES = [11, 13, 17, 19];
  // Each position t (t ≥ 1) corresponds to the 2-gram ending there; identical 2-grams are counted once
  type Gram = { key: string; text: string; h: number; at: number[] };
  const grams: Gram[] = [];
  for (let t = 1; t < tokens.length; t++) {
    const key = tokens[t - 1] + '|' + tokens[t];
    const g = grams.find((x) => x.key === key);
    if (g) g.at.push(t);
    else grams.push({ key, text: tokens[t - 1] + '·' + tokens[t], h: (ids[t] * M0) ^ (ids[t - 1] * M1), at: [t] });
  }

  let k = $state(1);
  let prevK = $state(1);
  let sel = $state('四大|发明');
  function setK(v: number) { if (v === k) return; prevK = k; k = v; }
  let g = $derived(grams.find((x) => x.key === sel)!);
  const rowOf = (x: Gram, p: number) => x.h % p;
  // in the same row as the selected 2-gram in every one of the first k heads
  let full = $derived(grams.filter((x) => x !== g && PRIMES.slice(0, k).every((p) => rowOf(x, p) === rowOf(g, p))));
  let fullSet = $derived(new Set(full.map((x) => x.key)));
  const pairsAll = (kk: number) => {
    let n = 0;
    for (let i = 0; i < grams.length; i++) for (let j = i + 1; j < grams.length; j++)
      if (PRIMES.slice(0, kk).every((p) => rowOf(grams[i], p) === rowOf(grams[j], p))) n++;
    return n;
  };
  let pairs = $derived(pairsAll(k));
  const expect = (kk: number) => (grams.length * (grams.length - 1)) / 2 / PRIMES.slice(0, kk).reduce((a, p) => a * p, 1);

  // Tables: one row of cells per head, as many cells as that head's prime; the number in a cell is how many 2-grams land in that row
  const CW = 22, GAP = 3;
  // Each head's table is drawn twice: one line of up to 19 cells, and for phones lines of 10, which phones show at about 1×
  // (a single line of 19 would shrink the counts to about 6 px)
  const NARROW_PER_LINE = 10;
  const count = (p: number, r: number) => grams.filter((x) => rowOf(x, p) === r).length;
  const others = (p: number) => grams.filter((x) => x !== g && rowOf(x, p) === rowOf(g, p));
  const fmtE = (v: number) => (v >= 1 ? v.toFixed(1) : v >= 0.05 ? v.toFixed(2) : '< 0.05');
</script>

{#snippet cells(p: number, hi: number, maxPerLine: number, cls: string)}
  <!-- Lines are balanced (11 cells → 6 + 5, not 10 + 1); the width stays maxPerLine cells so every head has the same cell size -->
  {@const lines = Math.ceil(p / maxPerLine)}
  {@const perLine = Math.ceil(p / lines)}
  <svg viewBox="0 0 {maxPerLine * (CW + GAP)} {lines * (CW + GAP) - GAP}" class="cells {cls}" role="img" aria-label="头 {hi + 1}：{g.text} 落在第 {rowOf(g, p)} 行">
    {#each Array(p) as _, r}
      {@const c = count(p, r)}
      {@const mine = r === rowOf(g, p)}
      {@const x = (r % perLine) * (CW + GAP)}
      {@const y = Math.floor(r / perLine) * (CW + GAP)}
      <rect {x} {y} width={CW} height={CW} rx="3" class="cell" class:used={c > 0} class:mine class:clash={mine && c > 1} />
      {#if c > 0}<text x={x + CW / 2} y={y + CW / 2 + 4} class="cn" class:mine>{c}</text>{/if}
    {/each}
  </svg>
{/snippet}

<figure class="figure egh">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label="哈希头的个数">
      <span class="lab">每种 n-gram 用几个哈希头</span>
      {#each [1, 2, 3, 4] as v}
        <button type="button" class="chip-btn" role="radio" aria-checked={k === v} onclick={() => setK(v)}>{v} 个</button>
      {/each}
    </div>

    <p class="hint">“中国四大发明包括：造纸术、指南针、火药和印刷术。”里的 15 个不同的 2-gram，点一个看它落在哪几行</p>
    <div class="sent" role="radiogroup" aria-label="要查的 2-gram">
      {#each grams as gi (gi.key)}
        <button type="button" class="tok" role="radio" aria-checked={gi.key === sel} class:pair={gi.key === sel} class:hit={fullSet.has(gi.key)} onclick={() => (sel = gi.key)}>{gi.text}</button>
      {/each}
    </div>

    <div class="tables">
      {#each PRIMES as p, hi}
        {@const on = hi < k}
        <div class="trow" style="opacity: {on ? 1 : 0.28}" aria-hidden={!on}>
          <span class="tl">头 {hi + 1}<small>{p} 行</small></span>
          {@render cells(p, hi, 19, 'cells-wide')}
          {@render cells(p, hi, NARROW_PER_LINE, 'cells-narrow')}
          <span class="same">{#key `${sel}-${hi}`}<span in:fade={t(2)}>{others(p).length ? '同一行还有：' + others(p).map((x) => x.text).join('、') : '这一行只有它'}</span>{/key}</span>
        </div>
      {/each}
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={full.length > 0}>{full.length}<small>个</small></span>
        <span class="k">和“{g.text}”在每个头都冲突</span>
        <span class="k2">{full.length ? full.map((x) => x.text).join('、') + '：取回的向量完全一样，查表分不开' : '对每个别的 2-gram，都至少有一个头把两者分开'}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={pairs > 0}>{pairs}<small>对</small></span>
        <span class="k">整段话里在每个头都冲突的 2-gram</span>
        <span class="k2">一共 {grams.length} 个不同的 2-gram；随机哈希的期望约 {fmtE(expect(k))} 对</span>
      </div>
      {#key `${k}-${sel}`}<p class="state" in:fade={t(2)}>
        {#if k === 1 && full.length}
          {prevK !== k ? `哈希头从 ${prevK} 个改成 1 个：` : ''}只有一张 11 行的表，15 个 2-gram 挤进 11 行。“{g.text}”所在的那一行还有别人，取回来的是几个 2-gram 混在一起学出来的同一个向量。
        {:else if full.length}
          {prevK !== k ? `哈希头从 ${prevK} 个改成 ${k} 个：` : ''}多一个头，就多一个各自独立的行号。“{g.text}”和“{full.map((x) => x.text).join('、')}”还是在每个头都同一行，查表分不开它们，只能靠门按上下文压低。
        {:else}
          {prevK !== k ? `哈希头从 ${prevK} 个改成 ${k} 个：` : ''}对任意另一个 2-gram，总有至少一个头把它和“{g.text}”分到不同的行（每个头上都可能有别人和它同一行）。把 {k} 个头取回的向量拼在一起，它的行号组合就和别人都不一样。
        {/if}
      </p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    示意：句子按 Engram 论文图 7 的切法分成 16 个 token；token ID、乘数和每个头的行数（11、13、17、19）都是为了看得到哈希冲突而选的小数字。哈希写法照 DeepSeek-V4.1-Flash 的 inference/engram.py：token ID 乘奇数后异或，再对每个头的质数取余。V4.1 每个头的表有 1600 万行以上，每个 token 查 2、3、4 三种长度，各 8 个头。脚本：scripts/ngram-embedding/engram_numbers.py。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.4rem; }
  .lab { font-size: 0.9rem; color: var(--soft); margin-right: 0.4rem; }
  .hint { text-align: center; margin: 1rem 0 0.5rem; font-size: 0.76rem; color: var(--soft); }
  .sent { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem; max-width: 40rem; margin: 0 auto; }
  .tok { font: inherit; font-family: var(--font-serif); font-size: 0.92rem; min-height: 32px; padding: 0 0.55rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface); color: var(--text); cursor: pointer;
    transition: background-color var(--dur-2) var(--ease-out), border-color var(--dur-2) var(--ease-out), color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .tok:hover { border-color: var(--soft); }
  .tok:active { transform: scale(0.97); }
  .tok.pair { background: var(--ink); border-color: var(--ink); color: var(--surface); }
  .tok.hit { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); border-color: var(--c-bad); box-shadow: inset 0 0 0 0.5px var(--c-bad); color: var(--c-bad-ink); }

  .tables { max-width: 44rem; margin: 1.2rem auto 0; display: flex; flex-direction: column; gap: 0.55rem; }
  .trow { display: grid; grid-template-columns: 4.2rem 27rem 1fr; align-items: center; gap: 0.8rem; transition: opacity var(--dur-2) var(--ease-out); }
  .tl { font-size: 0.82rem; color: var(--ink); display: flex; flex-direction: column; line-height: 1.25; }
  .tl small { font-size: 0.7rem; color: var(--soft); }
  .cells { width: 100%; display: block; }
  .cells-narrow { display: none; }
  .cell { fill: var(--surface); stroke: var(--fig-line); stroke-width: 1; transition: fill var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out); }
  .cell.used { fill: var(--fig-fill); }
  .cell.mine { fill: var(--fig-ink); stroke: var(--fig-ink); }
  .cell.clash { stroke: var(--c-bad); stroke-width: 2; }
  .cn { font-size: 11px; text-anchor: middle; fill: var(--fig-text); font-variant-numeric: tabular-nums; }
  .cn.mine { fill: var(--surface); }
  .same { font-size: 0.74rem; color: var(--soft); line-height: 1.4; min-height: 2.8em; display: flex; align-items: center; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 34rem) {
    .trow { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 0.3rem 0.6rem; }
    .cells { grid-column: 1 / -1; grid-row: 2; }
    .same { min-height: 0; justify-content: flex-end; text-align: right; }
  }
  /* Phones: lines of 10 cells, capped at 17rem so the counts grow to at most about 1.1× */
  @container (max-width: 28rem) {
    .cells-wide { display: none; }
    .cells-narrow { display: block; max-width: 17rem; }
  }
</style>
