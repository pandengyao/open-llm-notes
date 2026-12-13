<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  // Why attention divides by √d:
  // q·k is a sum of d products with variance d, so its typical size is √d. Without scaling, the larger the dimension, the wider the gaps between scores,
  // the closer softmax gets to picking a single token, and the closer the gradient gets to 0.
  //
  // Two sources of scores:
  // - Examples A/B/C: a fixed set of relative score sizes z; the unscaled score is z·√d. The ranking and shape stay the same and only the gaps change,
  //   which is good for first seeing clearly that "softmax collapses once the dimension gets large".
  // - Random vectors: for each dimension, actually generate a set of q and k (each component mean 0, variance 1); the scores are real dot products.
  //   The reader can see for themselves that dot products grow like √d, and that after dividing by √d the spread is roughly stable but never exactly the same.

  const stops = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024];
  let step = $state(2);             // default d = 4
  let d = $derived(stops[step]);
  let mode: 'none' | 'sqrt' | 'd' = $state('none');
  let dragging = $state(false); // while the slider is dragged, the bars follow the pointer directly instead of animating to catch up
  let seed = $state(0);
  const N = 8;
  // “我昨天在书店买了一本小说” splits into exactly 8 tokens under Qwen3's tokenizer; the last one, “小说” (novel), is the current token itself
  const words = ['我', '昨天', '在', '书店', '买', '了一', '本', '小说'];

  // Each set has scores with mean ≈ 0 and std ≈ 1 (equivalent to q·k/√d), with the top score on a different token. Example A is the set used in the article's walkthrough.
  const sets = [
    [0.35, 0.95, -0.4, 0.55, 0.1, -1.15, -0.75, 1.35],
    [-0.6, 0.2, 1.3, -1.0, 0.75, 0.4, -0.25, -0.8],
    [0.9, -0.3, -1.2, 1.45, 0.05, -0.55, 0.6, -0.95],
  ];
  let z = $derived(sets[Math.min(seed, 2)]);
  let random = $derived(seed === 3);

  // Fixed-seed random numbers: the same dimension always shows the same vectors; a different dimension gets a different set
  function rng(s0: number) { let s = s0; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  function gauss(r: () => number) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  // Generate one set of 1024-dim q and 8 k's up front; at dimension d take only the first d components.
  // Increasing d just adds terms, so the bars change continuously and the top token doesn't jump around. “换一组” (new draw) swaps in a fresh set of random numbers.
  // Default is draw 19: a hand-picked typical sample (saturated at 64 dims and above without scaling, normal at every dimension after dividing by √d)
  let draw = $state(19);
  let vecs = $derived.by(() => {
    const r = rng(7919 * draw + 17);
    const q = Array.from({ length: 1024 }, () => gauss(r));
    const ks = Array.from({ length: N }, () => Array.from({ length: 1024 }, () => gauss(r)));
    return { q, ks };
  });
  let randomRaw = $derived(vecs.ks.map((k) => { let t = 0; for (let i = 0; i < d; i++) t += vecs.q[i] * k[i]; return t; }));
  // Separately fix a batch of 200 vector sets (also using the first d dims) and count how many have a readout below 10%. “换一组” only swaps the main chart's set; this batch stays the same.
  let batchVecs = (() => {
    const r = rng(104729);
    return Array.from({ length: 200 }, () => ({ q: Array.from({ length: 1024 }, () => gauss(r)), ks: Array.from({ length: N }, () => Array.from({ length: 1024 }, () => gauss(r))) }));
  })();
  let batch = $derived.by(() => {
    let bad = 0, badScaled = 0;
    for (const { q, ks } of batchVecs) {
      const sc = ks.map((k) => { let x = 0; for (let i = 0; i < d; i++) x += q[i] * k[i]; return x; });
      const sens = (v: number[]) => { const m = Math.max(...v), e = v.map((x) => Math.exp(x - m)), z = e.reduce((a, b) => a + b, 0); return Math.max(...e.map((x) => (x / z) * (1 - x / z))) / 0.25; };
      if (sens(sc) < 0.1) bad++;
      if (sens(sc.map((x) => x / Math.sqrt(d))) < 0.1) badScaled++;
    }
    return { bad, badScaled };
  });

  let raw = $derived(random ? randomRaw : z.map((x) => x * Math.sqrt(d)));  // unscaled q·k
  let spread = $derived(Math.sqrt(raw.reduce((a, x) => a + x * x, 0) / N));  // typical size of the raw dot products
  let divisor = $derived(mode === 'sqrt' ? Math.sqrt(d) : mode === 'd' ? d : 1);
  let scores = $derived(raw.map((x) => x / divisor));
  function softmax(values: number[]) {
    const m = Math.max(...values);
    const e = values.map((x) => Math.exp(x - m));
    const t = e.reduce((a, b) => a + b, 0);
    return e.map((x) => x / t);
  }
  let probs = $derived(softmax(scores));
  let unscaled = $derived(mode === 'none' ? probs : softmax(raw));
  let top = $derived(probs.indexOf(Math.max(...probs)));
  let maxP = $derived(probs[top]);
  let minP = $derived(Math.min(...probs));
  // Sensitivity of the weights to their own scores: the max of the softmax Jacobian's diagonal p(1−p),
  // which peaks at 0.25 (when some token's weight is exactly 50%), shown as a percentage of that ceiling.
  // It is not the full training gradient (which also has cross terms); it only indicates how saturated softmax is.
  const sensitivity = (weights: number[]) => Math.max(...weights.map((p) => p * (1 - p))) / 0.25;
  let sensPct = $derived(sensitivity(probs));
  let unscaledSens = $derived(sensitivity(unscaled));
  const sensText = (value: number) => `${(value * 100).toFixed(value < 0.1 ? 1 : 0)}%`;
  // Bands: weights barely respond → can't learn; max weight close to the uniform 1/8 → too uniform; in between → starting to go numb
  // "Too uniform" looks at how large the scores fed into softmax are: RMS below 0.3 means the scores are all bunched near 0
  let scoreRms = $derived(Math.sqrt(scores.reduce((a, x) => a + x * x, 0) / N));
  let state = $derived(sensPct < 0.1 ? 'collapse' : scoreRms < 0.3 ? 'flat' : sensPct < 0.3 ? 'dull' : 'ok');
  let atEnd = $derived(step === stops.length - 1);
  const pct = (x: number) => (x * 100 < 0.1 && x > 0 ? '<0.1' : (x * 100).toFixed(1));
  // keep more digits when scores are tiny, to avoid showing 0.0 and -0.0
  const num = (x: number) => { const a = Math.abs(x); const t = a >= 10 ? x.toFixed(0) : a >= 1 ? x.toFixed(1) : a >= 0.1 ? x.toFixed(2) : x.toFixed(3); return t.replace(/^-0(\.0+)?$/, '0'); };
  let captionMode = $derived({
    none: random ? '这里固定同一组向量，每往右一格，参与点积的分量多一倍，新加的分量可能换掉得分最高的词。单个样本可能变尖，也可能变平；√d 描述的是很多样本的平均尺度。' : '不缩放时，原始点积随维度按 √d 变大。',
    sqrt: random ? '除以 √d 抵消了这份变大，拖动滑块时权重的起伏大致稳定。' : '示例里分数正好按 √d 变大，除以 √d 后完全抵消，所以拖动时不变；切到“随机向量”看真实点积。',
    d: '除以 d 缩过了头，维度越大，分数越挤在 0 附近。',
  });

  const modes = [
    { id: 'none', label: '不缩放', sqrt: false },
    { id: 'sqrt', label: '除以 √d', sqrt: true },
    { id: 'd', label: '除以 d', sqrt: false },
  ] as const;
  const formula = { none: 'q·k', sqrt: 'q·k / √d', d: 'q·k / d' } as const;
  const sq = '<span class="sqrt"><span class="sqrt-sign">√</span><span class="sqrt-arg">d</span></span>';

  function restoreDefaults() {
    step = 2;
    mode = 'none';
    seed = 0;
    draw = 19;
    dragging = false;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure sm" class:dragging>
  <div class="controls">
    <div class="slider">
      <label class="lab" for="sd-d">每头维度 <i>d</i></label>
      <div class="track-wrap">
        <input id="sd-d" type="range" min="0" max={stops.length - 1} step="1" bind:value={step} aria-valuetext="{d} 维"
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each stops as v, i}<span class:on={i === step} style="left: {(i / (stops.length - 1)) * 100}%">{v}</span>{/each}
        </div>
        <div class="real-band" aria-hidden="true" style="--from: {6 / (stops.length - 1)}; --to: {8 / (stops.length - 1)}"><span>每头常见维度</span></div>
      </div>
      <output class="num" for="sd-d">{d}<small> 维</small></output>
    </div>

    <div class="settings">
      <div class="control-group">
        <p class="control-title" id="sd-mode">缩放方式</p>
        <div class="options" role="radiogroup" aria-labelledby="sd-mode">
          {#each modes as m}
            <button type="button" class="chip-btn" role="radio" aria-label={m.label} aria-checked={mode === m.id} onclick={() => (mode = m.id)}>{#if m.sqrt}除以 {@html sq}{:else}{m.label}{/if}</button>
          {/each}
        </div>
      </div>
      <div class="control-group">
        <p class="control-title" id="sd-source">分数来源</p>
        <div class="options" role="group" aria-labelledby="sd-source">
          {#each sets as _, i}<button type="button" class="chip-btn ex-btn" aria-pressed={seed === i} onclick={() => (seed = i)}>示例 {'ABC'[i]}</button>{/each}
          <button type="button" class="chip-btn ex-btn" aria-pressed={seed === 3} onclick={() => (seed = 3)}
            title={draw === 19 ? '第一组是预选的典型样本' : undefined}>随机向量</button>
        </div>
        <button type="button" class="swap" class:on={random} tabindex={random ? 0 : -1} aria-hidden={!random}
          aria-label="换一组随机样本" onclick={() => draw++}>换一组</button>
      </div>
    </div>
  </div>

  <div class="figure-body">
  <div class="plot-title">
    <strong>Softmax 权重<span class="plot-unit">（%）</span></strong>
    <span class="plot-key">均分基线 12.5%</span>
  </div>
  <div class="chart" role="img" aria-label="当前词对含自身的 8 个 token 的注意力权重，最大的是“{words[top]}”，占 {pct(maxP)}%">
    {#each probs as p, i}
      <div class="col">
        <div class="track">
          <span class="pct num" class:peak={i === top} style="bottom: calc({Math.max(p * 100, 0.8)}% + 6px)">{pct(p)}<span class="percent-sign">%</span></span>
          <div class="bar" class:peak={i === top} class:bad={state === 'collapse' && i === top} style="height: {Math.max(p * 100, 0.8)}%"></div>
        </div>
        <span class="word">{words[i]}</span>
        <span class="score num">{num(scores[i])}</span>
      </div>
    {/each}
  </div>

  <p class="score-key">词下方是送进 softmax 的分数 <span class="formula">{@html formula[mode].replaceAll('√d', sq)}</span></p>

  <div class="readout">
    <div class="stat">
      <span class="v num" class:bad={state === 'collapse'}>{pct(maxP)}%</span>
      <span class="k">最大的权重</span>
      <span class="k2">8 个词平分是 12.5%</span>
    </div>
    <div class="stat">
      <span class="v num" class:bad={sensPct < 0.1}>{sensText(sensPct)}</span>
      <span class="k">权重对分数的敏感度</span>
      <span class="k2">不必到 100%；本演示把 10% 以下算作饱和</span>
    </div>
    <p class="comparison">
      {#if mode === 'none'}
        保持维度和样本不变，切换缩放方式可对照这两个读数。
      {:else}
        同一组分数不缩放时，最高权重 <b class="num">{pct(Math.max(...unscaled))}%</b>，敏感度 <b class="num">{sensText(unscaledSens)}</b>。
      {/if}
    </p>
    <p class="state" class:bad={state === 'collapse'}>
      {#if state === 'collapse'}
        几乎全部注意力都给了“{words[top]}”，softmax 已经饱和：分数变一点，权重几乎不动。
      {:else if state === 'flat'}
        权重在 {pct(minP)}% 到 {pct(maxP)}% 之间，几乎一样平均，初始化时分不出哪个词更重要；softmax 没有饱和，模型可以把 q、k 学大。
      {:else if state === 'dull'}
        权重开始集中到“{words[top]}”上，分数变一点，权重已经不太跟着动了。
      {:else if mode === 'none' && !atEnd && !random}
        权重有高有低，分数变一点，权重也会跟着变。维度变大时分数差距也会变大，继续往右拖试试。
      {:else}
        权重有高有低，分数变一点，权重也会跟着变。
      {/if}
    </p>
    <p class="mode-note">{@html captionMode[mode].replaceAll('√d', sq)}</p>
    {#if random}<p class="batch">这一组 8 个原始点积的均方根约 <b class="num">{spread.toFixed(1)}</b>，{@html sq} = <b class="num">{Math.sqrt(d).toFixed(1)}</b>。另一批固定的 200 组里，不缩放时有 <b class="num">{batch.bad}</b> 组低于 10%，除以 {@html sq} 后有 <b class="num">{batch.badScaled}</b> 组。</p>{/if}
  </div>
  </div>

  <figcaption class="caption">
    当前词是“小说”，最后一根柱子是它自己。每个词下方的小数字是送进 softmax 的分数。示例 A、B、C 只换各个词的分数；“随机向量”用真的随机向量算点积：第一组是为了便于观察预选的典型样本，“换一组随机样本”换一套新的随机数；下面 200 组的统计用的是另一批固定样本。
  </figcaption>
</figure>

<style>
  .controls { padding: var(--figure-pad); background: var(--side-bg); border-bottom: 1px solid var(--line); }
  .slider { display: grid; grid-template-columns: auto minmax(0, 1fr) 5.25rem; align-items: start; gap: var(--space-3); }
  .slider .lab, .slider output { line-height: 36px; }
  .track-wrap { position: relative; padding-bottom: 1.95rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; margin: 0; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 33px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.71rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--brand); font-weight: 650; }
  .real-band { position: absolute; top: 3.05rem; left: calc(9px + (100% - 18px) * var(--from)); width: calc((100% - 18px) * (var(--to) - var(--from))); border-top: 1px solid var(--rule); }
  .real-band span { position: absolute; left: 50%; top: 0.15rem; transform: translateX(-50%); white-space: nowrap; font-size: 0.7rem; color: var(--soft); }
  .lab { font-size: 0.88rem; color: var(--text); white-space: nowrap; }
  .slider output { font-size: 1.17rem; font-weight: 650; color: var(--ink); text-align: right; white-space: nowrap; }
  .slider output small { margin-inline-start: 0.18em; font-size: 0.78rem; font-weight: 500; color: var(--soft); }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }
  .settings { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); align-items: end; gap: var(--space-3) var(--space-6); margin-top: var(--space-3); }
  .control-group { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
  .control-title { grid-area: 1 / 1; margin: 0; font-size: 0.82rem; font-weight: 600; color: var(--text); line-height: 1.65rem; }
  .options { grid-area: 2 / 1 / 3 / -1; display: flex; flex-wrap: wrap; gap: 0.32rem; margin-top: var(--space-1); }
  .ex-btn { padding-inline: 0.58rem; white-space: nowrap; }
  .swap { grid-area: 1 / 2; justify-self: end; visibility: hidden; opacity: 0; color: var(--brand); border: 0; padding: 0 0.3rem; background: none; font: inherit; font-size: 0.8rem; line-height: 1.65rem; cursor: pointer; transition: opacity var(--dur-1) var(--ease-out); }
  .swap.on { visibility: visible; opacity: 1; }
  .swap:hover { text-decoration: underline; text-underline-offset: 0.2em; }

  .plot-title { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--space-2); margin-bottom: var(--space-2); font-size: 0.9rem; color: var(--ink); }
  .plot-unit { display: none; }
  .plot-key { display: inline-flex; align-items: center; gap: 0.4rem; color: var(--soft); font-size: 0.77rem; }
  .plot-key::before { content: ''; width: 1.1rem; border-top: 1px dashed var(--fig-soft); }
  .chart { --plot-top: 1.25rem; --plot-height: clamp(8.4rem, 21cqi, 10.5rem); position: relative; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: clamp(0.26rem, 1.6cqi, 0.9rem); }
  .chart::before, .chart::after { content: ''; position: absolute; inset-inline: 0; pointer-events: none; }
  .chart::before { top: calc(var(--plot-top) + 0.875 * var(--plot-height)); border-top: 1px dashed var(--fig-soft); }
  .chart::after { z-index: 1; top: calc(var(--plot-top) + var(--plot-height)); border-top: 1px solid var(--fig-line); }
  .col { display: flex; flex-direction: column; align-items: center; min-width: 0; }
  /* Each bar and the percentage above it share one clock, following the pointer while dragging. */
  .pct { position: absolute; left: 50%; translate: -50% 0; padding-inline: 0.12em; background: var(--surface); white-space: nowrap; font-size: 0.78rem; color: var(--soft); transition: color var(--dur-2) var(--ease-out), bottom var(--dur-3) var(--ease-move); }
  .pct.peak { color: var(--ink); font-weight: 650; }
  .track { position: relative; width: 100%; height: var(--plot-height); display: flex; align-items: flex-end; margin-top: var(--plot-top); }
  .bar { width: 100%; background: color-mix(in srgb, var(--fig-ink) 24%, var(--surface)); border-radius: var(--r-sm) var(--r-sm) 1px 1px;
    transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .sm.dragging .bar, .sm.dragging .pct { transition-duration: 0ms; }
  .bar.peak { background: var(--fig-ink); }
  :global([data-theme='dark']) .bar.peak { background: color-mix(in srgb, var(--fig-ink) 78%, var(--surface)); }
  /* Saturated bars get an outline so the change isn't signaled by red alone. */
  .bar.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .word { font-family: var(--font-serif); font-size: 1.02rem; color: var(--ink); margin-top: 0.48rem; white-space: nowrap; }
  .score { font-size: 0.75rem; color: var(--soft); margin-top: 0.12rem; }
  .score-key { margin: var(--space-2) 0 0; color: var(--soft); font-size: 0.77rem; }
  .formula { margin-inline-start: var(--space-1); color: var(--ink); font-family: KaTeX_Main, serif; white-space: nowrap; }

  .readout { margin: var(--space-4) 0 0; padding-top: var(--space-4); border-top: 1px solid var(--line); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--space-4); row-gap: 0.45rem; align-items: start; }
  .stat { display: flex; flex-direction: column; min-height: 100%; }
  .stat + .stat { padding-inline-start: var(--space-4); border-inline-start: 1px solid var(--line); }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.025em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.84rem; font-weight: 600; color: var(--text); margin-top: 0.3rem; }
  .k2 { font-size: 0.76rem; color: var(--soft); margin-top: 0.12rem; }
  .state { grid-column: 1 / -1; min-height: 2lh; margin: var(--space-2) 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
  .comparison, .mode-note, .batch { grid-column: 1 / -1; margin: 0; font-size: 0.83rem; line-height: 1.6; color: var(--soft); }
  .comparison { margin-top: var(--space-2); }
  .comparison b { color: var(--ink); font-weight: 650; }
  .mode-note { min-height: 2lh; }
  .batch { padding-top: var(--space-2); border-top: 1px solid var(--line); }
  .batch b { color: var(--ink); font-weight: 650; }
  @container (max-width: 34rem) {
    .settings { grid-template-columns: minmax(0, 1fr); }
  }
  @container (max-width: 26rem) {
    .slider { grid-template-columns: minmax(0, 1fr) auto; gap: 0 var(--space-2); }
    .slider output { grid-column: 2; grid-row: 1; }
    .track-wrap { grid-column: 1 / -1; grid-row: 2; }
    .ticks span:nth-child(even) { display: none; }
    .options .chip-btn { padding-inline: 0.55rem; }
    .pct, .score { font-size: 0.68rem; }
    .word { font-size: 0.86rem; }
    .stat + .stat { padding-inline-start: var(--space-2); }
    .state { min-height: 3lh; }
  }
  @container (max-width: 19rem) {
    .plot-unit { display: inline; }
    .percent-sign { display: none; }
  }
</style>
