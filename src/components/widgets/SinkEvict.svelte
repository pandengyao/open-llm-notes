<script lang="ts">
  // What happens when the opening tokens are pushed out of the window: measured on Qwen3-0.6B-Base on WikiText-2 (scripts/attention/sink_window_ppl.py, attn_export.py).
  // The reader changes one variable: which tokens stay in the cache. Bars show how far each layer's output deviates from the full-context run (“全部前文”), as relative L2 error;
  // the row of small gray blocks on top is the weight each layer gives the first token under full attention (averaged over heads and positions from 8 on, first 512 tokens).
  // Control: at every step, recompute from scratch using only the last W tokens (scripts/attention/sink_recompute_ppl.py); the window's first token is then the "start", so no sink is missing, only content outside the window.
  import win from './sink-window.json';
  import att from './attention-data.json';

  const runs = win.runs;
  const NL = 28;
  const share: number[] = att.stats.map((s: any) => s.sink0);
  const maxDev = Math.max(...runs.flatMap((r: any) => r.dev));
  const maxShare = Math.max(...share);
  const W = win.window;
  // options: full context, 0+W, 1+(W-1), 4+(W-4)
  const opts = [
    runs.find((r: any) => r.sinks === null)!,
    runs.find((r: any) => r.sinks === 0)!,
    runs.find((r: any) => r.sinks === 1)!,
    runs.find((r: any) => r.sinks === 4)!,
  ];
  let oi = $state(1);
  let cur = $derived(opts[oi]);
  const labelOf = (r: any) => (r.sinks === null ? '全部前文' : r.sinks === 0 ? `只留最近 ${r.window}` : `开头 ${r.sinks} + 最近 ${r.window}`);
  let full = opts[0].ppl;
  const re = win.recompute;
  let avgDev = $derived(cur.dev.reduce((a: number, b: number) => a + b, 0) / NL);
  function setI(i: number) { oi = i; }
  const fmt = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: x >= 100 ? 0 : x >= 10 ? 1 : 2 });
  const pct0 = (x: number) => Math.round(x * 100);
</script>

<figure class="figure ev">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label="缓存里留哪些 token">
      {#each opts as o, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={oi === i} onclick={() => setI(i)}>{labelOf(o)}</button>
      {/each}
    </div>

    <div class="chartwrap" role="img" aria-label="各层输出相对全部前文的偏差，当前设置：{labelOf(cur)}">
      <div class="rowlab top">全部前文时，这一层分给第一个 token 的权重</div>
      <div class="cols share">
        {#each share as s, i}
          <span class="sh" style="--s: {s / maxShare}" title="第 {i + 1} 层：{pct0(s)}%"></span>
        {/each}
      </div>
      <div class="rowlab">这一层的输出和“全部前文”相比偏了多少</div>
      <div class="cols dev">
        {#each cur.dev as d, i}
          <div class="dcol" title="第 {i + 1} 层：{(d * 100).toFixed(1)}%">
            <div class="dbar" class:bad={cur.ppl > full * 3} style="height: {Math.max((d / maxDev) * 100, 0.8)}%"></div>
          </div>
        {/each}
      </div>
      <div class="xlab"><span>第 1 层</span><span>第 14 层</span><span>第 28 层</span></div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={cur.ppl > full * 3}>{fmt(cur.ppl)}</span>
        <span class="k">困惑度（WikiText-2，位置 {win.start} 以后）</span>
        <span class="k2">全部前文 {fmt(full)}；每步只用最近 {re.window} 个重算 {fmt(re.ppl)}</span>
      </div>
      <div class="stat">
        <span class="v num">{(avgDev * 100).toFixed(1)}<small>%</small></span>
        <span class="k">28 层的平均偏差</span>
        <span class="k2">相对 L2 误差：‖Δh‖ / ‖h‖</span>
      </div>
      <p class="state">
        {#if cur.sinks === null}
          每个词都能看到全部前文。上面一排是各层分给第一个 token 的权重：前 3 层几乎为 0，从第 4 层起每层 30%–79%，28 层平均 {pct0(share.reduce((a, b) => a + b, 0) / NL)}%。
        {:else if cur.sinks === 0}
          只留最近 {cur.window} 个 token，开头早被挤出去了。原来堆在它身上的权重只能分给窗口里的词：第 1–3 层几乎不用 sink，偏差很小；从第 4 层起偏差跳上去，困惑度从 {fmt(full)} 变成 {fmt(cur.ppl)}。
        {:else}
          在最近 {cur.window} 个 token 之外再留开头 {cur.sinks} 个，缓存的总数不变：多出来的权重又有了去处，困惑度回到 {fmt(cur.ppl)}，和每步重算最近 {re.window} 个的 {fmt(re.ppl)} 差不多。剩下和 {fmt(full)} 的差距，和“窗口外的内容本来就看不到”这个解释一致。
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    实测：Qwen3-0.6B-Base，WikiText-2 测试集前 {win.tokens} 个 token，一次前向用 4D 掩码实现“每个词只看最近 {W} 个，外加开头 s 个”，只统计位置 {win.start} 以后的 token。和 StreamingLLM 的差别：这里仍用原始位置索引做 RoPE，不在缓存内重新分配索引；模型小得多，文本也不同，所以数字不能和论文的 5158 → 5.40 直接比。偏差柱按所有设置里最大的偏差统一缩放，上排灰块按最大的一层缩放。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .chartwrap { max-width: 44rem; margin: 1.1rem auto 0; }
  .rowlab { font-size: 0.74rem; color: var(--soft); margin: 0 0 0.3rem; }
  .rowlab.top { margin-bottom: 0.3rem; }
  .cols { display: grid; grid-template-columns: repeat(28, minmax(0, 1fr)); gap: 3px; }
  .cols.share { height: 2rem; align-items: end; margin-bottom: 0.9rem; }
  .sh { display: block; height: calc(100% * var(--s)); min-height: 2px; background: var(--fig-soft); border-radius: 1px 1px 0 0; opacity: 0.7; }
  .cols.dev { height: 8.5rem; align-items: end; border-bottom: 1px solid var(--fig-line); }
  .dcol { height: 100%; display: flex; align-items: flex-end; }
  .dbar { width: 100%; background: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); border-radius: 3px 3px 0 0; transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .dbar.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .xlab { display: flex; justify-content: space-between; font-size: 0.7rem; color: var(--soft); margin-top: 0.3rem; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: 1.1em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
