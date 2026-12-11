<script lang="ts">
  // Why MTP's second prediction needs to know "what the next token is".
  // Treat Qwen3-0.6B-Base's own distribution as "the true language" (exported by scripts/mtp/mtp_branch.py, float32):
  //   the main model predicts the distribution P(a) of the 1st token a; the top 8 are drawn as branches, each with P(b | a) beneath it.
  //   A parallel head (Gloeckle et al. 2024) doesn't know a, so at best it outputs the marginal Σ_a P(a) P(b|a), which doesn't change across branches.
  //   The marginal and both "best-case accuracy" numbers are conditioned on a being in the top 32: P(a) is renormalized over those 32.
  //   A sequential module (DeepSeek-V3) has a's embedding in its input, so at best it outputs P(b | a), which changes with the branch.
  // The reader clicks a branch (pretending the main model sampled it) and sees what each kind of second head outputs next. Switching the opening loads a different data set, cross-faded as a whole.
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  import data from './mtp-branch.json';

  const rows = data.rows;
  let pi = $state(0);
  let ai = $state(0);
  let row = $derived(rows[pi]);
  let br = $derived(row.branches[ai]);
  function pick(i: number) { pi = i; ai = 0; }
  const show = (w: string) => w.replace(/\n/g, '↵').replace(/^ /, '␣');
  const pct = (x: number) => (x < 0.001 ? '<0.1' : (x * 100).toFixed(1));
  let guessPar = $derived(row.marg[0][0] as string);
  let guessSeq = $derived(br.next[0][0] as string);
  let maxA = $derived(Math.max(...row.branches.map((b) => b.p)));
  let note = $derived(
    guessPar === guessSeq
      ? `主模型接了“${show(br.a)}”。在这个分支里，两种头都猜“${show(guessSeq)}”：并行头的猜测碰巧对得上，在这里有 ${pct(br.pMargTop)}% 的把握。`
      : `主模型接了“${show(br.a)}”。并行头不知道这一点，照旧猜“${show(guessPar)}”，在这个分支里只有 ${pct(br.pMargTop)}% 的机会对；串联模块知道前一个是“${show(br.a)}”，猜“${show(guessSeq)}”（${pct(br.next[0][1] as number)}%）。`,
  );
</script>

<figure class="figure mtpb">
  <div class="figure-body">
    <div class="ctx" role="radiogroup" aria-label="开头">
      <span class="ctx-k">开头</span>
      {#each rows as r, i}<button type="button" class="tab" role="radio" aria-checked={pi === i} onclick={() => pick(i)}>{show(r.prompt)}……</button>{/each}
    </div>

    {#key pi}
    <div in:fade={t(2)}>
      <p class="lab">主模型预测第 1 个 token（前 8 名）。点一个，当作主模型这一步接了它</p>
      <div class="branches" role="radiogroup" aria-label="主模型接了哪个 token">
        {#each row.branches as b, i}
          <button type="button" class="br" role="radio" aria-checked={ai === i} onclick={() => (ai = i)}>
            <span class="bw">{show(b.a)}</span>
            <span class="blane"><span class="bb" style="width: {(b.p / maxA) * 100}%"></span></span>
            <span class="bp num">{pct(b.p)}%</span>
          </button>
        {/each}
      </div>

      <div class="pair">
        <div class="side">
          <p class="st">并行头：不知道第 1 个是什么</p>
          <p class="ss">最好也只能输出各分支混在一起的分布，点哪个分支都一样</p>
          <ol class="top">
            {#each row.marg.slice(0, 5) as [w, p], k}
              <li><span class="w" class:first={k === 0}>{show(w as string)}</span><span class="lane"><span class="bar soft" style="width: {((p as number) / (row.marg[0][1] as number)) * 100}%"></span></span><span class="p num">{pct(p as number)}%</span></li>
            {/each}
          </ol>
        </div>
        <div class="side">
          <p class="st">串联模块：输入里有第 1 个 token</p>
          <p class="ss">知道主模型接了“{show(br.a)}”，输出这个分支里的分布</p>
          {#key ai}
            <ol class="top" in:fade={t(2)}>
              {#each br.next.slice(0, 5) as [w, p], k}
                <li><span class="w" class:first={k === 0}>{show(w as string)}</span><span class="lane"><span class="bar" style="width: {((p as number) / (br.next[0][1] as number)) * 100}%"></span></span><span class="p num">{pct(p as number)}%</span></li>
              {/each}
            </ol>
          {/key}
        </div>
      </div>

      <div class="joined">
        <span class="jk">两步连起来</span>
        <span class="js"><span class="pr">{show(row.prompt)}</span>{show(br.a)}<span class:badw={guessPar !== guessSeq && br.pMargTop < 0.05}>{show(guessPar)}</span><em>并行头</em></span>
        <span class="js"><span class="pr">{show(row.prompt)}</span>{show(br.a)}{show(guessSeq)}<em>串联模块</em></span>
      </div>
    </div>
    {/key}

    <div class="readout">
      <div class="stat">
        <span class="v num">{pct(row.par)}<small>%</small></span>
        <span class="k">并行头最多猜对第 2 个</span>
        <span class="k2">这个开头；第 1 个 token 落在前 32 名时（前 32 名合计 {pct(row.cover)}%）</span>
      </div>
      <div class="stat">
        <span class="v num">{pct(row.seq)}<small>%</small></span>
        <span class="k">串联模块最多猜对第 2 个</span>
        <span class="k2">同上，每个分支各猜自己的第一名</span>
      </div>
      <div class="stat">
        <span class="v num">{pct(data.wiki.par)}<small>%</small> → {pct(data.wiki.seq)}<small>%</small></span>
        <span class="k">WikiText-2 上 {data.wiki.positions} 个位置的平均</span>
        <span class="k2">并行头 → 串联模块；同样只看前 32 名（平均合计 {pct(data.wiki.cover)}%）</span>
      </div>
      {#key pi + '-' + ai}<p class="state" in:fade={t(2)}>{note}</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    Qwen3-0.6B-Base 实测，把它自己给出的分布当作“真实的语言”，算两种理想的第二头最多能猜对多少（每次猜概率最高的那个），不是训练出来的 MTP 模块。并行头最多猜对 max<sub>b</sub> Σ<sub>a</sub> P(a)P(b|a)，串联模块最多猜对 Σ<sub>a</sub> P(a) max<sub>b</sub> P(b|a)；a 只取主模型的前 32 名，P(a) 在这 32 个里重新归一化，所以读数和并行头那一栏都是“第 1 个 token 落在前 32 名”这个条件下的值，不是完整分布下的正确率。WikiText-2 那一项每个位置只看前 64 个 token。柱长按每一栏自己的第一名缩放。␣ 是词前的空格，↵ 是换行。脚本：scripts/mtp/mtp_branch.py。
  </figcaption>
</figure>

<style>
  .ctx { display: flex; justify-content: center; align-items: center; gap: 0.15rem; flex-wrap: wrap; margin-bottom: 1rem; }
  .ctx-k { font-size: 0.78rem; color: var(--soft); margin-right: 0.3rem; }
  .tab { font: inherit; font-family: var(--font-serif); font-size: 0.86rem; min-height: 32px; padding: 0 0.7rem; border: 1px solid transparent; border-radius: var(--r-sm); background: none; color: var(--soft); cursor: pointer; white-space: pre; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--line); }

  .lab { max-width: 46rem; margin: 0 auto 0.5rem; font-size: 0.78rem; color: var(--soft); }
  .branches { max-width: 46rem; margin: 0 auto; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem; }
  .br { display: grid; grid-template-columns: auto 1fr auto; gap: 0.4rem; align-items: center; min-height: 36px; padding: 0 0.55rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; font: inherit; color: inherit; cursor: pointer; text-align: left; transition: background-color var(--dur-1) var(--ease-out), box-shadow var(--dur-1) var(--ease-out); }
  .br:hover { background: var(--wash); }
  .br[aria-checked='true'] { background: var(--wash); box-shadow: inset 3px 0 0 var(--fig-ink); }
  .bw { font-family: var(--font-serif); font-size: 0.92rem; color: var(--ink); white-space: pre; }
  .blane { position: relative; height: 6px; background: var(--fig-fill); border-radius: 2px; }
  .bb { position: absolute; left: 0; top: 0; bottom: 0; background: color-mix(in srgb, var(--fig-ink) 45%, var(--surface)); border-radius: 2px; }
  .bp { font-size: 0.72rem; color: var(--soft); }

  .pair { max-width: 46rem; margin: 1.3rem auto 0; display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; }
  .side { min-width: 0; }
  .st { margin: 0; font-size: 0.9rem; color: var(--ink); }
  .ss { margin: 0.15rem 0 0.6rem; font-size: 0.74rem; color: var(--soft); line-height: 1.5; min-height: calc(1.5em * 2); }
  .top { list-style: none; margin: 0; padding: 0; min-height: calc(5 * 1.8rem); }
  .top li { display: grid; grid-template-columns: 5rem 1fr 3.2rem; gap: 0.6rem; align-items: center; min-height: 1.8rem; }
  .w { font-family: var(--font-serif); font-size: 0.92rem; color: var(--text); white-space: pre; overflow: hidden; text-overflow: ellipsis; }
  .w.first { color: var(--ink); }
  .lane { position: relative; height: 11px; }
  .bar { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 0 3px 3px 0; background: var(--fig-ink); }
  .bar.soft { background: color-mix(in srgb, var(--fig-ink) 35%, var(--surface)); }
  .p { font-size: 0.76rem; color: var(--soft); text-align: right; }

  .joined { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: auto 1fr 1fr; gap: 0.4rem 1.2rem; align-items: baseline; }
  .jk { font-size: 0.76rem; color: var(--soft); }
  .js { font-family: var(--font-serif); font-size: 0.95rem; color: var(--ink); white-space: pre-wrap; }
  .js .pr { color: var(--soft); }
  .js em { font-style: normal; font-family: var(--font-ui); font-size: 0.7rem; color: var(--soft); margin-left: 0.5rem; }
  .badw { background: color-mix(in srgb, var(--c-bad) 18%, transparent); color: var(--c-bad-ink); box-shadow: inset 0 0 0 1.5px var(--c-bad); border-radius: 2px; padding: 0 1px; }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; white-space: nowrap; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 26rem) {
    .branches { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .pair, .joined { grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
    .ss { min-height: 0; }
    .js { overflow-wrap: anywhere; }
  }
</style>
