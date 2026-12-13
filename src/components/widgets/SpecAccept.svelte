<script lang="ts">
  // At a single position, three ways to handle a draft token and the output distribution each produces.
  // p (target model) and q (draft) are hand-written illustrative distributions; values match scripts/speculative-decoding/accept_demo.py.
  const words = ['好', '热', '冷', '不错', '糟'];
  const p = [0.45, 0.25, 0.15, 0.1, 0.05];
  const q = [0.7, 0.1, 0.05, 0.1, 0.05];
  const mins = p.map((a, i) => Math.min(a, q[i]));
  const alpha = mins.reduce((a, b) => a + b, 0);
  const resRaw = p.map((a, i) => Math.max(0, a - q[i]));
  const z = resRaw.reduce((a, b) => a + b, 0);
  const res = resRaw.map((r) => r / z);
  const pq = p.reduce((a, x, i) => a + x * q[i], 0);

  type Way = { id: string; label: string; kept: number[]; redraw: number[]; accept: number; note: string };
  const ways: Way[] = [
    { id: 'raw', label: '草稿直接用', kept: q, redraw: [0, 0, 0, 0, 0], accept: 1,
      note: '草稿全收。快是快了，可输出按草稿的分布走：“好”从 45% 变成 70%，“热”和“冷”被压低。草稿的偏好混进了结果。' },
    { id: 'match', label: '各抽一个，相同才收', kept: p.map((a, i) => a * q[i]), redraw: p.map((a, i) => a * (1 - q[i])), accept: pq,
      note: '大模型自己也抽一个，和草稿一样才收下，不一样就用大模型抽的。输出分布是对的，可只有 36% 的时候能收下草稿，大多数草稿都浪费了。' },
    { id: 'spec', label: '投机采样', kept: mins, redraw: res.map((r) => (1 - alpha) * r), accept: alpha,
      note: '草稿比大模型更爱“好”（70% 对 45%），只按 45/70 的概率收下；其余词草稿给得不比大模型多，全收。被拒的 25% 从大模型多出来的部分（“热”“冷”）里重抽。合起来正好是大模型的分布。' },
  ];
  let wi = $state(2);
  let way = $derived(ways[wi]);
  let out = $derived(way.kept.map((k, i) => k + way.redraw[i]));
  let dev = $derived(Math.max(...out.map((o, i) => Math.abs(o - p[i]))));
  const MAX = 0.75;
  const h = (x: number) => (x / MAX) * 100;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
</script>

<figure class="figure sa">
  <div class="figure-body">
    <div class="controls" role="radiogroup" aria-label="怎么处理草稿模型猜的词">
      {#each ways as w, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={wi === i} onclick={() => (wi = i)}>{w.label}</button>
      {/each}
    </div>

    <div class="cols" role="img" aria-label="五个词的输出概率：{words.map((w, i) => `${w} ${pct(out[i])}`).join('，')}">
      {#each words as wd, i}
        <div class="col">
          <div class="plot">
            <div class="stack" class:bad={Math.abs(out[i] - p[i]) > 0.005}>
              <div class="seg redraw" style="height: {h(way.redraw[i])}%"></div>
              <div class="seg kept" style="height: {h(way.kept[i])}%"></div>
            </div>
            <div class="mark p" style="bottom: {h(p[i])}%" title="大模型 {pct(p[i])}"></div>
            <div class="mark q" style="bottom: {h(q[i])}%" title="草稿 {pct(q[i])}"></div>
          </div>
          <span class="word">{wd}</span>
          <span class="nums num">大 {pct(p[i])} · 草 {pct(q[i])}</span>
          <span class="outv num" class:badt={Math.abs(out[i] - p[i]) > 0.005}>输出 {pct(out[i])}</span>
        </div>
      {/each}
    </div>
    <div class="legend" aria-hidden="true">
      <span><i class="sw sw-kept"></i>收下草稿得到的</span>
      <span><i class="sw sw-redraw"></i>不收时由大模型补的</span>
      <span><i class="ln ln-p"></i>大模型自己的概率 p</span>
      <span><i class="ln ln-q"></i>草稿的概率 q</span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{pct(way.accept)}</span>
        <span class="k">草稿被收下的概率</span>
        <span class="k2">越高，大模型一次前向能多出越多个词</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={dev > 0.005}>{dev > 0.005 ? `差 ${Math.round(dev * 100)} 个百分点` : '完全一样'}</span>
        <span class="k">输出分布和大模型自己采样比</span>
        <span class="k2">按每个词的最大差别算</span>
      </div>
      <p class="state">{way.note}</p>
    </div>
  </div>
  <figcaption class="caption">
    示意数据：一个位置上，大模型和草稿模型的概率分布是手写的，已经按同样的温度、top-p 调整过。柱子是输出每个词的概率：实色是“草稿猜了这个词并被收下”，灰色是“草稿被拒、大模型补了这个词”。投机采样的规则见 Leviathan 等 2022（arXiv 2211.17192）§2.3 与 Chen 等 2023（arXiv 2302.01318）。数值和 20 万次抽样的验证见 <code>scripts/speculative-decoding/accept_demo.py</code>。
  </figcaption>
</figure>

<style>
  .controls { display: flex; justify-content: center; gap: 0.4rem; flex-wrap: wrap; margin-bottom: 1.3rem; }
  .cols { max-width: 36rem; margin: 0 auto; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 1rem; }
  .col { display: flex; flex-direction: column; align-items: center; gap: 0.15rem; }
  .plot { position: relative; width: 100%; height: 11rem; border-bottom: 1px solid var(--line); }
  .stack { position: absolute; left: 22%; right: 22%; bottom: 0; top: 0; display: flex; flex-direction: column; justify-content: flex-end; }
  .seg { width: 100%; transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .seg.kept { background: var(--fig-ink); border-radius: 0; }
  .seg.redraw { background: color-mix(in srgb, var(--fig-ink) 32%, var(--surface)); border-radius: 3px 3px 0 0; }
  .stack.bad .seg.kept { background: color-mix(in srgb, var(--c-bad) 55%, var(--surface)); }
  .mark { position: absolute; left: 8%; right: 8%; height: 0; transform: translateY(50%); }
  .mark.p { border-top: 2px solid var(--fig-ink); }
  .mark.q { border-top: 1.5px dashed var(--fig-soft); }
  .word { font-size: 0.9rem; color: var(--ink); margin-top: 0.35rem; }
  .nums { font-size: 0.68rem; color: var(--soft); white-space: nowrap; }
  .outv { font-size: 0.74rem; color: var(--ink); transition: color var(--dur-2) var(--ease-out); }
  .outv.badt { color: var(--c-bad-ink); }
  .legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.1rem; margin-top: 0.9rem; font-size: 0.74rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { width: 0.8rem; height: 0.8rem; border-radius: 2px; display: inline-block; }
  .sw-kept { background: var(--fig-ink); }
  .sw-redraw { background: color-mix(in srgb, var(--fig-ink) 32%, var(--surface)); }
  .ln { width: 1rem; height: 0; display: inline-block; }
  .ln-p { border-top: 2px solid var(--fig-ink); }
  .ln-q { border-top: 1.5px dashed var(--fig-soft); }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 28rem) {
    .cols { gap: var(--space-2); }
    .nums { white-space: normal; }
  }
</style>
