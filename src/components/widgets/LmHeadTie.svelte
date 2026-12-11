<script lang="ts">
  // With tied input table and output layer: if the intermediate layers did nothing, the output layer would predict "repeat the token just read".
  // The data is measured: Qwen3-0.6B-Base (input table and output layer are the same tensor), float32, exported by scripts/lm-head/tie_direct.py.
  // Left: skip all 28 layers, h = final RMSNorm(the input row), scores = the same table · h. Right: feed only this one token and run the full model.
  // Switching tokens loads a different data set: both sides cross-fade as a whole.
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  import data from './lm-head-tie.json';

  const show = (w: string) => w.replace(/^ /, '␣').replace(/\t/, '⇥');
  const rows = data.rows;
  let ri = $state(0);
  let r = $derived(rows[ri]);
  const pct = (x: number) => (x >= 0.9995 ? '>99.9' : x < 0.001 ? '<0.1' : (x * 100).toFixed(1));
  const sides = [
    { key: 'direct', title: '跳过中间 28 层', sub: '输入那一行归一化后，直接和同一张表的每一行做内积' },
    { key: 'full', title: '完整模型', sub: '只输入这一个 token，跑完 28 层再打分' },
  ] as const;
  // Bar length is scaled to each side's own top entry: the right-hand distribution is very flat and would be invisible if drawn against 100%
  let scale = $derived({ direct: r.direct.top[0][1] as number, full: r.full.top[0][1] as number });
  // Tokens that don't rank themselves first when the layers are skipped (only one, as measured) are listed by count, so percentage rounding can't hide the exception
  const miss = data.direct.miss as [string, number, string][];
  const missNote = miss.length === 0 ? '没有例外'
    : miss.length <= 2 ? '例外：' + miss.map(([w, k, top]) => `“${show(w)}”排第 ${k}（第一名是“${show(top)}”）`).join('、')
    : `${miss.length} 个例外`;
</script>

<figure class="figure tie">
  <div class="figure-body">
    <div class="toks" role="radiogroup" aria-label="输入哪个 token">
      <span class="tk-k">输入</span>
      {#each rows as x, i}<button type="button" class="tab" role="radio" aria-checked={ri === i} onclick={() => (ri = i)}>{show(x.w)}</button>{/each}
    </div>

    <div class="pair">
      {#each sides as s}
        {@const d = r[s.key]}
        <div class="side">
          <p class="st">{s.title}</p>
          <p class="ss">{s.sub}</p>
          {#key ri}
            <ol class="top" in:fade={t(2)} aria-label="{s.title}：概率最高的 5 个 token">
              {#each d.top as [w, p]}
                <li class:self={w === r.w}>
                  <span class="w">{show(w as string)}</span>
                  <span class="lane"><span class="bar" class:self={w === r.w} style="width: {Math.max(((p as number) / scale[s.key]) * 100, 1)}%"></span></span>
                  <span class="p num">{pct(p as number)}%</span>
                </li>
              {/each}
            </ol>
          {/key}
          <p class="rank">“{show(r.w)}”自己排第 <b class="num">{d.selfRank.toLocaleString('en-US')}</b> 名，概率 {pct(d.selfP)}%</p>
        </div>
      {/each}
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{data.direct.top1SelfCount.toLocaleString('en-US')}<small>/ {data.n.toLocaleString('en-US')}</small></span>
        <span class="k">跳过各层时，把自己排第一的 token</span>
        <span class="k2">WikiText-2 测试集里出现过的不同 token；{missNote}</span>
      </div>
      <div class="stat">
        <span class="v num">{data.full.top1SelfCount.toLocaleString('en-US')}<small>/ {data.n.toLocaleString('en-US')}</small></span>
        <span class="k">完整模型把自己排第一的 token</span>
        <span class="k2">同样这些 token，每个单独输入</span>
      </div>
      <div class="stat">
        <span class="v num">{(data.repeatRate * 100).toFixed(1)}<small>%</small></span>
        <span class="k">真实文本里紧接着重复</span>
        <span class="k2">同一测试集，下一个 token 和这一个相同</span>
      </div>
      {#key ri}<p class="state" in:fade={t(2)}>跳过各层时，“{show(r.w)}”那一行和自己的内积最大，模型几乎只会预测再来一个“{show(r.w)}”，排在后面的是写法相近的 token。跑完 28 层以后，第一名换成了“{show(r.full.top[0][0] as string)}”，“{show(r.w)}”自己退到第 {r.full.selfRank.toLocaleString('en-US')} 名。</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    Qwen3-0.6B-Base 实测（float32），输入表和输出层是同一个 151,936 × 1024 的矩阵。柱长按每一边自己的第一名缩放，百分比是真实概率。“跳过中间 28 层”只保留最后一个 RMSNorm，不是模型实际会走的路，用来看这张表本身的倾向。␣ 表示词前的空格。脚本：scripts/lm-head/tie_direct.py。
  </figcaption>
</figure>

<style>
  .toks { display: flex; justify-content: center; align-items: center; gap: 0.15rem; flex-wrap: wrap; }
  .tk-k { font-size: 0.78rem; color: var(--soft); margin-right: 0.3rem; }
  .tab { font: inherit; font-family: var(--font-serif); font-size: 0.88rem; min-height: 32px; padding: 0 0.65rem; border: 1px solid transparent; border-radius: var(--r-sm); background: none; color: var(--soft); cursor: pointer; white-space: pre; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--line); }

  .pair { max-width: 46rem; margin: 1.4rem auto 0; display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; }
  .side { min-width: 0; }
  .st { margin: 0; font-size: 0.92rem; color: var(--ink); }
  .ss { margin: 0.15rem 0 0.7rem; font-size: 0.74rem; color: var(--soft); min-height: calc(1.5em * 2); line-height: 1.5; }
  .top { list-style: none; margin: 0; padding: 0; min-height: calc(5 * 1.9rem); }
  .top li { display: grid; grid-template-columns: 5.5rem 1fr 3.4rem; gap: 0.6rem; align-items: center; min-height: 1.9rem; }
  .w { font-family: var(--font-serif); font-size: 0.92rem; color: var(--text); white-space: pre; overflow: hidden; text-overflow: ellipsis; }
  li.self .w { color: var(--ink); }
  .lane { position: relative; height: 12px; }
  .bar { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 0 3px 3px 0; background: color-mix(in srgb, var(--fig-ink) 35%, var(--surface)); }
  .bar.self { background: var(--fig-ink); }
  .p { font-size: 0.78rem; color: var(--soft); text-align: right; }
  .rank { margin: 0.6rem 0 0; font-size: 0.8rem; color: var(--soft); min-height: 1.5em; }
  .rank b { font-weight: 650; color: var(--ink); }

  .readout { max-width: 46rem; margin: 1.3rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 26rem) {
    .pair { grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    .ss { min-height: 0; }
  }
</style>
