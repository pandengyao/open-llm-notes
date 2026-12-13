<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  // Why q, k and v each get their own projection: on a real model, compare "one vector serves as both q and k" with "q and k each have their own projection".
  // The data is real (scripts/attention/attn_export.py): Qwen3-0.6B-Base on the sentence “我昨天在书店买了一本小说” ("I bought a novel at the bookstore yesterday"), showing how much weight the last word “小说” (novel) gives each earlier word.
  // An <|endoftext|> is prepended as the opening token (Qwen3's document separator in pretraining): from layer 4 on, much of the weight lands on it (a sink), so it is drawn as a separate hatched bar.
  //   - Same vector: score = h·h / √1024, where h is the vector entering the attention layer (already RMSNorm'ed); no q/k projection.
  //   - Separate projections: the model's own weights averaged over its 16 heads (RoPE and the causal mask included).
  // The reader changes one variable: the scoring method. The layer is a secondary choice, only for checking whether the effect shows up in just one layer.
  import data from './attention-data.json';

  const toks: string[] = data.tokens;
  const layers = data.layers;                       // layer is 0-indexed
  const stats = data.stats;
  let mode: 'raw' | 'qkv' = $state('raw');
  let li = $state(2);                               // default: layer 6
  let L = $derived(layers[li]);
  let probs = $derived(mode === 'raw' ? L.raw : L.avg);
  let n = toks.length;
  // Only look for the maximum among the real words (column 0 is the opening token)
  let top = $derived(probs.indexOf(Math.max(...probs.slice(1))));
  let start = $derived(probs[0]);
  let self = $derived(probs[n - 1]);
  let st = $derived(stats[L.layer]);
  const pct = (x: number) => (x * 100 < 0.1 && x > 0 ? '<0.1' : (x * 100).toFixed(1));
  const pct0 = (x: number) => Math.round(x * 100);
  let note = $state('');
  function pick(m: 'raw' | 'qkv', i: number) {
    const same = mode === m && li === i;
    const modeChanged = mode !== m;
    mode = m; li = i;
    if (!same) note = modeChanged ? 'mode' : 'layer';
  }

  function restoreDefaults() {
    mode = 'raw';
    li = 2;
    note = '';
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure qkv">
  <div class="figure-body">
    <div class="pick">
      <div class="group" role="radiogroup" aria-label="打分方式">
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'raw'} onclick={() => pick('raw', li)}>同一个向量当 q、k</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'qkv'} onclick={() => pick('qkv', li)}>q、k 各有投影（16 个头平均）</button>
      </div>
      <div class="group" role="group" aria-label="看哪一层">
        <span class="lab">第几层</span>
        {#each layers as l, i}
          <button type="button" class="ex-btn" aria-pressed={li === i} onclick={() => pick(mode, i)}>第 {l.layer + 1} 层</button>
        {/each}
      </div>
    </div>

    <div class="chart" role="img" aria-label="“小说”对前面各个词的注意力权重，句子里最大的一个是“{toks[top]}”，{pct(probs[top])}%；开头标记 {pct(start)}%">
      {#each probs as p, i}
        <div class="col">
          <div class="track" style="--h: {Math.max(p * 100, 0.8)}">
            <span class="pct num" class:peak={i === top}>{pct(p)}%</span>
            <div class="bar" class:peak={i === top} class:start={i === 0}></div>
          </div>
          {#if i === 0}<span class="word soft">开头</span><span class="tag">分隔符</span>{:else}<span class="word">{toks[i]}</span><span class="tag">{i === n - 1 ? '自己' : ''}</span>{/if}
        </div>
      {/each}
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{pct(self)}<small>%</small></span>
        <span class="k">“小说”给自己的权重</span>
        <span class="k2">这一句里，最后一个词对自己的权重</span>
      </div>
      <div class="stat">
        <span class="v num">{pct0(mode === 'raw' ? st.raw_self_top : st.qkv_self_top)}<small>%</small></span>
        <span class="k">最大权重落在自己身上的位置占比</span>
        <span class="k2">WikiText-2 的 512 个 token；{mode === 'raw' ? '每个位置算一次' : '16 个头 × 每个位置'}</span>
      </div>
      <p class="state">
        {#if mode === 'raw'}
          {#if note === 'layer'}换到第 {L.layer + 1} 层：{/if}同一个向量既当 q 又当 k，分数是 h<sub>i</sub>·h<sub>j</sub>，第 i 个词给第 j 个词的分数和第 j 个词给第 i 个词的一样；自己和自己的点积是它的长度平方，在 {pct0(st.raw_self_top)}% 的位置上都是最高的，权重多半落在自己身上。
        {:else}
          {#if note === 'layer'}换到第 {L.layer + 1} 层：{/if}q、k 各用自己的投影，“小说”给自己 {pct0(self)}%，句子里最多的给了“{toks[top]}”（{pct0(probs[top])}%）。{#if start > 0.3}另有 {pct0(start)}% 放在开头的分隔符上：没有要找的东西时，权重总得有个去处，这叫 sink。{:else if L.layer === 0}第 1 层的头多半看自己和前一两个词。{/if}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    真实数据：Qwen3-0.6B-Base（28 层，每层 16 个 query 头，8 组 K、V），句子“我昨天在书店买了一本小说”，前面加了一个 &lt;|endoftext|&gt; 当开头（预训练时文档之间的分隔符，斜线柱），看最后一个词“小说”。“同一个向量”一栏用进入注意力层的向量 <i>h</i>（已做 RMSNorm）直接算 <i>h</i>·<i>h</i> / √1024，没有 q、k 投影，也没有 RoPE；这是为了对照而做的计算，不是模型实际的前向。“各有投影”一栏是模型自己的权重，16 个头取平均。占比统计用 WikiText-2 测试集前 512 个 token，位置 0 只能看自己，不计入。脚本 scripts/attention/attn_export.py。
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

  .chart { display: grid; grid-template-columns: repeat(9, 1fr); gap: 0.9rem; max-width: 46rem; margin: 0.5rem auto 0; }
  .col { display: flex; flex-direction: column; align-items: center; min-width: 0; }
  .track { position: relative; width: 100%; height: 10rem; display: flex; align-items: flex-end; margin-top: 1.3rem; }
  /* --h is the weight in percent, set per column; the narrow layout turns the same value into a width */
  .pct { position: absolute; left: 0; right: 0; bottom: calc(var(--h) * 1% + 6px); text-align: center; font-size: 0.78rem; color: var(--soft); transition: bottom var(--dur-3) var(--ease-move), color var(--dur-2) var(--ease-out); }
  .pct.peak { color: var(--ink); }
  .bar { width: 100%; height: calc(var(--h) * 1%); background: color-mix(in srgb, var(--fig-ink) 22%, var(--surface)); border-radius: 6px 6px 2px 2px; transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .bar.peak { background: var(--fig-ink); }
  .bar.start { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--fig-ink) 40%, var(--surface)) 0 3px, var(--surface) 3px 6px); box-shadow: inset 0 0 0 1px var(--fig-soft); }
  :global([data-theme='dark']) .bar.peak { background: color-mix(in srgb, var(--fig-ink) 78%, var(--surface)); }
  .word { font-family: var(--font-serif); font-size: 1.02rem; color: var(--ink); margin-top: 0.7rem; white-space: nowrap; }
  .word.soft { color: var(--soft); }
  .tag { font-size: 0.7rem; color: var(--soft); min-height: 1.1em; margin-top: 0.1rem; white-space: nowrap; }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }

  .readout { max-width: 46rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  /* Narrow figures: nine columns of about 26 px cannot hold labels such as “10.7%” (about 35 px), so neighbouring
     percentages overlapped in every state. Below 26rem each column becomes a row: the word (with its tag under it),
     a horizontal bar on the same scale, and the percentage in a column of its own. */
  @container (max-width: 26rem) {
    .chart { grid-template-columns: minmax(0, 1fr); gap: 0.35rem; margin-top: 1rem; }
    .col { display: grid; grid-template-columns: 3.2rem minmax(0, 1fr) 3.2rem; column-gap: 0.5rem; align-items: center; }
    .word { grid-area: 1 / 1; justify-self: end; margin-top: 0; font-size: 0.92rem; line-height: 1.3; }
    .tag { grid-area: 2 / 1; justify-self: end; min-height: 0; margin-top: 0; line-height: 1.3; }
    .tag:empty { display: none; }
    .track { grid-area: 1 / 2 / span 2 / 3; display: block; height: 1.15rem; margin-top: 0; border-left: 1px solid var(--fig-line); }
    .bar { position: absolute; left: 0; top: 0; bottom: 0; width: calc(var(--h) * 1%); height: auto; border-radius: 2px 6px 6px 2px; transition: width var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
    .pct { left: calc(100% + 0.5rem); right: auto; bottom: auto; top: 50%; width: 3.2rem; transform: translateY(-50%); text-align: right; transition: color var(--dur-2) var(--ease-out); }
  }
</style>
