<script lang="ts">
  // Softmax weights must sum to 1: when nothing is relevant, where does the leftover weight go? Three approaches side by side:
  //   plain softmax: weight can only go to real tokens;
  //   add a sink (gpt-oss style: one learnable scalar per head that enters the softmax denominator and has no value): weight can go to the sink, so the weights on real tokens sum to less than 1;
  //   output gate (Qwen3-Next style: softmax unchanged, output then multiplied by a gate between 0 and 1): the weight allocation is unchanged, the output is scaled down.
  // The reader changes one variable: "is any token relevant to the current one" (the score of the most relevant token). The other scores, v, the sink value, and the gate's form are all illustrative, not numbers from a model.
  const words = ['我', '昨天', '在', '书店', '买', '了一'];
  const base = [0.3, -0.2, 0.1, 0, -0.3, 0.2];          // scores of the other tokens (illustrative)
  const JR = 3;                                         // the most relevant token: 书店
  const vv = [3, 5, 4, 6, 2, 5];                        // each token's v (illustrative; one number stands in for a vector)
  const SINK = 3;                                       // learnable sink score (illustrative)
  type Mode = 'plain' | 'sink' | 'gate';
  let mode: Mode = $state('plain');
  let r = $state(0);
  let dragging = $state(false);
  let note = $state('');

  let scores = $derived(base.map((x, i) => (i === JR ? x + r : x)));
  let withSink = $derived(mode === 'sink');
  let probsAll = $derived.by(() => {
    const s = withSink ? [...scores, SINK] : scores;
    const m = Math.max(...s);
    const e = s.map((x) => Math.exp(x - m));
    const t = e.reduce((a, b) => a + b, 0);
    return e.map((x) => x / t);
  });
  let w = $derived(probsAll.slice(0, words.length));
  let sinkW = $derived(withSink ? probsAll[words.length] : 0);
  let sumW = $derived(w.reduce((a, b) => a + b, 0));
  // Gate: illustrative; the less there is to retrieve, the smaller the gate. In a real model the gate is computed from the current token's vector, one per dimension.
  let gate = $derived(mode === 'gate' ? 1 / (1 + Math.exp(-(r - 2.5))) : 1);
  let o = $derived(w.reduce((a, p, i) => a + p * vv[i], 0) * gate);
  const o0 = (() => { const e = base.map((x) => Math.exp(x)); const t = e.reduce((a, b) => a + b, 0); return e.reduce((a, x, i) => a + (x / t) * vv[i], 0); })();
  const pct = (x: number) => (x * 100).toFixed(1);
  let top = $derived(w.indexOf(Math.max(...w)));
  const modes: { id: Mode; label: string }[] = [
    { id: 'plain', label: '普通 softmax' },
    { id: 'sink', label: '加一个 sink' },
    { id: 'gate', label: '输出门' },
  ];
  function setMode(m: Mode) { if (m !== mode) note = 'mode'; mode = m; }
</script>

<figure class="figure se" class:dragging>
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label="多出来的权重怎么处理">
      {#each modes as m}
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === m.id} onclick={() => setMode(m.id)}>{m.label}</button>
      {/each}
    </div>

    <div class="slider">
      <label class="lab" for="se-r">“书店”和当前词的相关度</label>
      <div class="track-wrap">
        <input id="se-r" type="range" min="0" max="8" step="0.5" bind:value={r} aria-valuetext="分数加 {r}"
          oninput={() => (note = 'r')}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true"><span style="left: 0%">没有相关的词</span><span style="left: 100%">非常相关</span></div>
      </div>
      <output class="num" for="se-r">+{r.toFixed(1)}</output>
    </div>

    <div class="chart" role="img" aria-label="当前词对 6 个词{withSink ? '和 sink' : ''}的注意力权重">
      {#each words as wd, i}
        <div class="col">
          <div class="track">
            <span class="pct num" class:peak={i === top} style="bottom: calc({Math.max(w[i] * 100, 0.8)}% + 6px)">{pct(w[i])}%</span>
            <div class="bar" class:peak={i === top} style="height: {Math.max(w[i] * 100, 0.8)}%"></div>
          </div>
          <span class="word">{wd}</span>
          <span class="vtag num">v = {vv[i]}</span>
        </div>
      {/each}
      <div class="col sinkcol" class:off={!withSink} aria-hidden={!withSink}>
        <div class="track">
          <span class="pct num" style="bottom: calc({Math.max(sinkW * 100, 0.8)}% + 6px)">{pct(sinkW)}%</span>
          <div class="bar sinkbar" style="height: {Math.max(sinkW * 100, 0.8)}%"></div>
        </div>
        <span class="word">sink</span>
        <span class="vtag">没有 v</span>
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{pct(sumW)}<small>%</small></span>
        <span class="k">6 个真实词上的权重合计</span>
        <span class="k2">{withSink ? `其余 ${pct(sinkW)}% 给了 sink` : '普通 softmax 和输出门：一定是 100%'}</span>
      </div>
      <div class="stat">
        <span class="v num">{o.toFixed(1)}</span>
        <span class="k">输出（Σ 权重 × <i>v</i>{mode === 'gate' ? ' × 门' : ''}）</span>
        <span class="k2">{mode === 'gate' ? `门 = ${gate.toFixed(2)}` : '没有任何词相关时，普通 softmax 的输出是 ' + o0.toFixed(1)}</span>
      </div>
      <p class="state">
        {#if mode === 'plain'}
          {r === 0 ? '没有词特别相关，全部权重仍必须分给这 6 个真实词，输出是它们 v 的加权平均，哪怕其中没有当前词要找的东西。' : `“书店”的分数加了 ${r.toFixed(1)}，权重集中到“${words[top]}”，输出向它的 v 靠拢。`}
        {:else if mode === 'sink'}
          {r === 0 ? `没有词特别相关，权重大部分去了 sink（${pct(sinkW)}%）。sink 没有 v，所以输出从普通 softmax 的 ${o0.toFixed(1)} 降到 ${o.toFixed(1)}：让给 sink 的那份什么都不取。` : `“书店”的分数加了 ${r.toFixed(1)}，它的权重从 sink 那里抢了回来，sink 剩 ${pct(sinkW)}%。权重变了，是因为分母里多了一项。`}
        {:else}
          {r === 0 ? `门不进 softmax：同样的分数下，6 个词的权重和普通 softmax 一样。输出被门压小了（门 = ${gate.toFixed(2)}）：门管的是取回来的东西用多少，不管权重怎么分。` : `权重仍和普通 softmax 一样，只有输出被门乘了 ${gate.toFixed(2)}。相关度越大，门越开。`}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    示意：6 个词的分数、<i>v</i>、sink 的数（固定为 {SINK}）和门的形式（门 = sigmoid(相关度 − 2.5)）都是手工设定的，不是从模型里取的；<i>v</i> 用一个数代替一个向量。真实模型里的门由当前词的向量算出，每个头的每个维度各一个；有了门以后，训练出来的打分也会和没有门时不同（见下文 Qwen 的实测），这里为了对比，三种做法用同一组分数。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }
  .slider { max-width: 38rem; margin: 0.8rem auto 0; display: grid; grid-template-columns: auto 1fr 3.2rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.86rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.1rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; font-size: 0.7rem; color: var(--soft); white-space: nowrap; }
  .ticks span:first-child { transform: none; }
  .ticks span:last-child { transform: translateX(-100%); }

  .chart { display: grid; grid-template-columns: repeat(7, 1fr); gap: 0.9rem; max-width: 44rem; margin: 0.4rem auto 0; }
  .col { display: flex; flex-direction: column; align-items: center; min-width: 0; }
  .track { position: relative; width: 100%; height: 10rem; display: flex; align-items: flex-end; margin-top: 1.3rem; }
  .pct { position: absolute; left: 0; right: 0; text-align: center; font-size: 0.78rem; color: var(--soft); transition: bottom var(--dur-3) var(--ease-move), color var(--dur-2) var(--ease-out); }
  .pct.peak { color: var(--ink); }
  .bar { width: 100%; background: color-mix(in srgb, var(--fig-ink) 22%, var(--surface)); border-radius: 6px 6px 2px 2px; transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .bar.peak { background: var(--fig-ink); }
  :global([data-theme='dark']) .bar.peak { background: color-mix(in srgb, var(--fig-ink) 78%, var(--surface)); }
  .se.dragging .bar, .se.dragging .pct { transition-duration: 0ms; }
  .bar.sinkbar { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--fig-ink) 40%, var(--surface)) 0 3px, var(--surface) 3px 6px); box-shadow: inset 0 0 0 1px var(--fig-soft); }
  .sinkcol { transition: opacity var(--dur-2) var(--ease-out); }
  .sinkcol.off { opacity: 0; pointer-events: none; }
  .word { font-family: var(--font-serif); font-size: 1rem; color: var(--ink); margin-top: 0.7rem; white-space: nowrap; }
  .vtag { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
