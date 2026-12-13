<script lang="ts">
  // NoPE: with no position encoding, can a single attention head in the first layer compute "which position am I at"?
  // Following the construction in Theorem 1 of Kazemnejad et al. (2023, arXiv:2305.19466, Appendix C.1): all keys identical → weight is split evenly over the visible tokens;
  // value is 1 only on the start token <bos> and 0 elsewhere → the output at position n = 1/n. A later FFN then turns 1/n into n.
  // Two toggles: the mask (causal / bidirectional) and whether there is a <bos> at the start. Flip only one at a time.
  // These are parameters constructed in the paper's proof, not a trained model; the values are exact for these parameters.
  const T = 8;
  let causal = $state(true);
  let bos = $state(true);
  // Value at each position: ⟨bos⟩ is 1, the ordinary token “啊” is 0. The two settings differ only in the first token; the remaining 7 tokens and their values are unchanged.
  let vals = $derived(Array.from({ length: T }, (_, j) => (bos && j === 0 ? 1 : 0)));
  // which columns row i can see
  const sees = (i: number, j: number, c: boolean) => (c ? j <= i : true);
  let out = $derived(Array.from({ length: T }, (_, i) => {
    let s = 0, n = 0;
    for (let j = 0; j < T; j++) if (sees(i, j, causal)) { s += vals[j]; n++; }
    return s / n;
  }));
  let distinct = $derived(new Set(out.map((x) => x.toFixed(6))).size);
  const frac = (x: number) => {
    for (let d = 1; d <= T; d++) { const n = Math.round(x * d); if (Math.abs(n / d - x) < 1e-9) return n === 0 ? '0' : d === 1 ? String(n) : `${n}/${d}`; }
    return x.toFixed(3);
  };
  let labels = $derived(Array.from({ length: T }, (_, j) => (bos && j === 0 ? '⟨bos⟩' : '啊')));
  const C = 34, GX = 70, GY = 34;
  // Narrow drawing for phones (300 units, shown at about 0.88×): the output bars sit right next to the matrix rows
  // they belong to and the captions are shortened or split; the wide drawing is 600 units and its labels shrank to
  // about 5 px there.
  const NC = 24, NGX = 40, NGY = 42, NBX = NGX + T * NC + 8, NBW = 32;
  // Remember which toggle was flipped last, so the status sentence first says "what just changed" and then gives the current result
  let last = $state<'mask' | 'input' | null>(null);
  function setMask(v: boolean) { if (causal !== v) { causal = v; last = 'mask'; } }
  function setInput(v: boolean) { if (bos !== v) { bos = v; last = 'input'; } }
  const CLOSE = 'softmax 求的是平均，不是个数，遮罩自己数不出前面有几个词。';
  const ANCHOR = '遮罩决定平均几个，起始标记给了一个可数的锚。';
  let stateText = $derived.by(() => {
    if (causal && bos) {
      if (last === 'mask') return `换回因果遮罩：第 n 行只看前 n 个词，权重各 1/n，只有起始标记的 value 是 1，输出变成 1/n，8 行各不相同。${ANCHOR}`;
      if (last === 'input') return `遮罩没变，开头换回起始标记：它的 value 是 1，第 n 行平均 n 个词，输出变成 1/n，8 行各不相同。${ANCHOR}`;
      return `第 n 行看得见 n 个词，权重各 1/n，只有起始标记的 value 是 1，所以输出正好是 1/n。位置是遮罩和起始标记一起给的：${ANCHOR}`;
    }
    if (causal && !bos) {
      if (last === 'mask') return `换成因果遮罩，输入还是 8 个“啊”：每行看到的个数不同了，可 value 全是 0，平均几个都是 0。${CLOSE}`;
      return `遮罩没变，只把起始标记换成同样的“啊”：value 全是 0，每行都在对相同的数求平均，平均 1 个和平均 8 个一样。${CLOSE}`;
    }
    if (!causal && bos) {
      if (last === 'input') return '遮罩还是双向，开头换回起始标记：每一行都看得见全部 8 个词，输出都是 1/8。每一行看到的集合一样，位置分不出来。';
      return '换成双向：每一行都看得见全部 8 个词，输出都是 1/8。起始标记还在，可每一行看到的集合一样，位置分不出来。';
    }
    if (last === 'input') return '遮罩还是双向，把起始标记换成同样的“啊”：所有行看到的完全相同，输出也完全相同，都是 0。';
    return '换成双向，输入是 8 个相同的“啊”：所有行看到的完全相同，输出也完全相同，都是 0。';
  });
</script>

<figure class="figure nope">
  <div class="figure-body">
    <div class="top">
      <div class="grp" role="radiogroup" aria-label="注意力遮罩">
        <span class="lab">遮罩</span>
        <button type="button" class="chip-btn" role="radio" aria-checked={causal} onclick={() => setMask(true)}>因果：只看前文</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={!causal} onclick={() => setMask(false)}>双向：前后都看</button>
      </div>
      <div class="grp" role="radiogroup" aria-label="输入">
        <span class="lab">输入</span>
        <button type="button" class="step-btn" role="radio" aria-checked={bos} onclick={() => setInput(true)}>起始标记 + 7 个“啊”</button>
        <button type="button" class="step-btn" role="radio" aria-checked={!bos} onclick={() => setInput(false)}>8 个“啊”，没有起始标记</button>
      </div>
    </div>

    <svg viewBox="0 0 600 352" class="wide" role="img" aria-label="8 个位置的输出，有 {distinct} 种不同的值">
      <text x={GX + (T * C) / 2} y={18} class="cap">注意力权重（行：当前词，列：被看的词）</text>
      {#each Array(T) as _, i}
        <text x={GX - 8} y={GY + i * C + C / 2 + 4} class="rl">{labels[i]}</text>
        <text x={GX + i * C + C / 2} y={GY + T * C + 16} class="cl">{labels[i]}</text>
        {#each Array(T) as _, j}
          <rect x={GX + j * C + 1} y={GY + i * C + 1} width={C - 2} height={C - 2} rx="2"
            class="cell" class:on={sees(i, j, causal)} class:bos={bos && j === 0 && sees(i, j, causal)} />
        {/each}
      {/each}
      <text x={GX + (T * C) / 2} y={GY + T * C + 36} class="cap">{bos ? '每行看得见的格子平分权重；实色列（起始标记）value = 1，其余 0' : '每行看得见的格子平分权重；8 个词的 value 都是 0'}</text>

      <text x={420} y={18} class="cap left">这个头的输出（每一行）</text>
      {#each out as o, i}
        <rect x={420} y={GY + i * C + 7} width={Math.max(o * 130, 3)} height={C - 14} rx="2" class="bar" class:flat={distinct === 1} />
        <text x={420 + Math.max(o * 130, 3) + 8} y={GY + i * C + C / 2 + 4} class="val">{frac(o)}</text>
      {/each}
    </svg>
    <svg viewBox="0 0 300 {NGY + T * NC + 60}" class="narrow" role="img" aria-label="8 个位置的输出，有 {distinct} 种不同的值">
      <text x="150" y="14" class="cap">注意力权重：行是当前词，列是被看的词</text>
      <text x={NBX} y={NGY - 8} class="cap left">输出</text>
      {#each Array(T) as _, i}
        <text x={NGX - 6} y={NGY + i * NC + NC / 2 + 4} class="rl">{labels[i]}</text>
        <text x={NGX + i * NC + NC / 2} y={NGY + T * NC + 14} class="cl">{labels[i]}</text>
        {#each Array(T) as _, j}
          <rect x={NGX + j * NC + 1} y={NGY + i * NC + 1} width={NC - 2} height={NC - 2} rx="2"
            class="cell" class:on={sees(i, j, causal)} class:bos={bos && j === 0 && sees(i, j, causal)} />
        {/each}
      {/each}
      {#each out as o, i}
        <rect x={NBX} y={NGY + i * NC + 5} width={Math.max(o * NBW, 3)} height={NC - 10} rx="2" class="bar" class:flat={distinct === 1} />
        <text x={NBX + Math.max(o * NBW, 3) + 5} y={NGY + i * NC + NC / 2 + 4} class="val">{frac(o)}</text>
      {/each}
      <text x="150" y={NGY + T * NC + 36} class="cap">每行看得见的格子平分权重；</text>
      <text x="150" y={NGY + T * NC + 52} class="cap">{bos ? '实色列（起始标记）value = 1，其余 0' : '8 个词的 value 都是 0'}</text>
    </svg>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={distinct === 1}>{distinct} 种</span>
        <span class="k">8 个位置的输出有几种不同的值</span>
        <span class="k2">8 种 = 这一层就能分出每个位置</span>
      </div>
      <p class="state" class:bad={distinct === 1} class:good={distinct === T}>{stateText}</p>
    </div>
  </div>
  <figcaption class="caption">
    按 Kazemnejad 等（2023，arXiv:2305.19466）定理 1 的证明（附录 C.1）构造的一个注意力头：所有词的 key 相同，value 只在起始标记 ⟨bos⟩ 上为 1。这是“存在一组参数能做到”的证明，不是训练出来的模型，也不是说任何输入、任何参数下都会这样；普通词“啊”的 value 是 0，两档输入只差第一个词。后面的 FFN 把 1/n 换算成 n，图里没画。
  </figcaption>
</figure>

<style>
  .top { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.6rem 1.6rem; margin-bottom: 0.6rem; }
  .grp { display: flex; align-items: center; gap: 0.35rem; }
  .grp button { white-space: nowrap; }
  /* Phones: the group name gets its own line above its buttons instead of being squeezed to one character per line */
  @container (max-width: 34rem) {
    .grp { flex-wrap: wrap; justify-content: center; }
    .grp .lab { flex-basis: 100%; text-align: center; margin: 0; }
  }
  .lab { font-size: 0.86rem; color: var(--soft); margin-right: 0.2rem; }
  .step-btn { font: inherit; font-size: 0.8rem; min-height: 30px; padding: 0 0.6rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  .step-btn[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }
  svg { display: block; width: 100%; max-width: 46rem; margin: 0 auto; }
  svg.narrow { display: none; }
  @container (max-width: 40rem) {
    svg.wide { display: none; }
    svg.narrow { display: block; max-width: 19rem; }
    .narrow .cap, .narrow .cl { font-size: 12px; }
  }
  .cap { font-size: 11.5px; fill: var(--fig-text); text-anchor: middle; }
  .cap.left { text-anchor: start; }
  .rl { font-size: 12px; fill: var(--fig-ink); text-anchor: end; font-family: var(--font-serif); }
  .cl { font-size: 11px; fill: var(--fig-text); text-anchor: middle; font-family: var(--font-serif); }
  .cell { fill: var(--fig-fill); transition: fill var(--dur-2) var(--ease-out); }
  .cell.on { fill: color-mix(in srgb, var(--fig-ink) 26%, var(--surface)); }
  .cell.bos { fill: var(--fig-ink); }
  .bar { fill: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); transition: width var(--dur-3) var(--ease-move), fill var(--dur-2) var(--ease-out); }
  .bar.flat { fill: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); stroke: var(--c-bad); stroke-width: 1.5; }
  .val { font-size: 12px; fill: var(--fig-ink); font-variant-numeric: tabular-nums; transition: x var(--dur-3) var(--ease-move); }
  .readout { max-width: 46rem; margin: 0.6rem auto 0; display: grid; grid-template-columns: 14rem 1fr; column-gap: 2rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }
  .state { min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
  .state.good { color: var(--c-value-ink); }
  @container (max-width: 26rem) {
    .readout { grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
    .state { min-height: 0; }
  }
</style>
