<script lang="ts">
  // Sampling: how temperature, top-k, top-p and min-p each reshape the next-token distribution.
  // The distributions are real: Qwen3-0.6B-Base's next-token logits after two openings (exported by scripts/sampling/real_dist.py, float32).
  // All 151,936 vocabulary positions take part in the computation: the top 300 are stored individually, the rest as counts in logit bins (bin width 0.02), each bin treated as count tokens sharing the same logit.
  // The figure shows three groups: the top 10, ranks 11–300 combined, and everything after rank 300 combined.
  // Each tab changes only one variable: the temperature tab changes T; the three truncation tabs fix T = 1 and change only k, p or min-p. Switching the opening loads a different data set, cross-faded as a whole.
  import { fade } from 'svelte/transition';
  import { t as tr } from '../../lib/motion';
  import data from './sampling-knobs.json';

  type Item = { l: number; c: number; w?: string; i: number }; // logit, count, token text (top 300 only), rank (0-indexed)
  const ctxs = data.ctx.map((c) => {
    const items: Item[] = c.topTokens.map(([w, l], i) => ({ w: w as string, l: l as number, c: 1, i }));
    let r = c.topTokens.length;
    for (const [b, n] of c.hist) { items.push({ l: (b + 0.5) * data.bin, c: n, i: r }); r += n; }
    return { id: c.id, text: c.text, items };
  });
  const V = data.vocab, TOPN = data.top, SHOW = 10;
  const show = (w: string) => w.replace(/\n/g, '↵').replace(/^ /, '␣');

  type Mode = 'temp' | 'topk' | 'topp' | 'minp';
  const modes: { id: Mode; label: string }[] = [
    { id: 'temp', label: '温度' }, { id: 'topk', label: 'top-k' }, { id: 'topp', label: 'top-p' }, { id: 'minp', label: 'min-p' },
  ];
  const stops: Record<Mode, number[]> = {
    temp: [0, 0.3, 0.6, 0.8, 1, 1.3, 1.6, 2],
    topk: [1, 3, 10, 20, 50, 300, 5000, V],
    topp: [0.3, 0.5, 0.7, 0.8, 0.9, 0.95, 0.99, 1],
    minp: [0, 0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5],
  };
  const fmtStop = (m: Mode, v: number) => (m === 'topk' && v === V ? '不截' : m === 'topk' && v >= 1000 ? `${v / 1000}k` : String(v));
  let ci = $state(0);
  let ctx = $derived(ctxs[ci]);
  let mode: Mode = $state('temp');
  let idx: Record<Mode, number> = $state({ temp: 4, topk: 7, topp: 7, minp: 0 });
  let val = $derived(stops[mode][idx[mode]]);
  let dragging = $state(false);

  // Probability of a single token within each item. T = 0 is greedy: all probability goes to the top token
  function probs(items: Item[], T: number) {
    if (T === 0) return items.map((_, k) => (k === 0 ? 1 : 0));
    const m = items[0].l / T;
    const e = items.map((it) => Math.exp(it.l / T - m));
    const z = e.reduce((a, x, k) => a + x * items[k].c, 0);
    return e.map((x) => x / z);
  }
  // Truncation: return how many tokens each item keeps (i.e. tokens that still have nonzero probability and can be sampled). items are already sorted by logit, high to low
  function keepCounts(items: Item[], p: number[], m: Mode, v: number) {
    if (m === 'temp') return items.map((it, k) => (p[k] > 0 ? it.c : 0)); // temperature 0 is greedy: only the top token remains
    if (m === 'topk') { let left = v; return items.map((it) => { const k = Math.min(it.c, Math.max(0, left)); left -= k; return k; }); }
    if (m === 'topp') {
      // Accumulate from high to low until the cumulative probability first reaches p: the smallest set whose probability sum is at least p (Holtzman et al. 2019, Eq. 2)
      let cum = 0;
      return items.map((it, k) => {
        if (cum >= v - 1e-12) return 0;
        const need = Math.min(it.c, Math.max(1, Math.ceil((v - cum) / p[k] - 1e-9)));
        cum += need * p[k]; return need;
      });
    }
    const th = v * p[0]; // min-p: threshold = top probability × min-p (Nguyen et al. 2024, Eq. 1)
    return items.map((it, k) => (p[k] >= th ? it.c : 0));
  }
  let base = $derived(probs(ctx.items, 1));
  let out = $derived.by(() => {
    const items = ctx.items;
    const p = probs(items, mode === 'temp' ? val : 1);
    const keep = keepCounts(items, p, mode, val);
    const z = keep.reduce((a, k, j) => a + k * p[j], 0);
    const after = p.map((x) => x / z);
    const grp = (lo: number, hi: number, arr: number[], kp: number[] | null) =>
      items.reduce((a, it, j) => (it.i >= lo && it.i < hi ? a + arr[j] * (kp ? kp[j] : it.c) : a), 0);
    const kept = keep.reduce((a, b) => a + b, 0);
    return {
      p, keep, after, kept,
      top: items.slice(0, SHOW).map((_, j) => ({ before: base[j], now: keep[j] ? after[j] : 0, keep: keep[j] > 0 })),
      mid: { before: grp(SHOW, TOPN, base, null), now: grp(SHOW, TOPN, after, keep), keep: keep.slice(SHOW, TOPN).reduce((a, b) => a + b, 0) },
      tail: { before: grp(TOPN, Infinity, base, null), now: grp(TOPN, Infinity, after, keep), keep: keep.slice(TOPN).reduce((a, b) => a + b, 0) },
      mass: z, // total probability of the tokens kept before truncation (1 on the temperature tab)
    };
  });

  // Draw 20 samples: fixed seed, a new batch of random numbers on every click
  let draws: number[] = $state([]);
  let seed = $state(1);
  function rng(s0: number) { let s = s0 >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  function draw() {
    const r = rng(seed * 7919 + 13); seed++;
    const { after, keep } = out, items = ctx.items;
    const res: number[] = [];
    for (let n = 0; n < 20; n++) {
      let u = r(), j = 0;
      for (; j < items.length - 1; j++) { u -= after[j] * keep[j]; if (u <= 0) break; }
      res.push(items[j].i);
    }
    draws = res;
  }
  // Clear old samples when the opening or settings change, so results from the previous settings aren't taken for the current ones
  $effect(() => { void ci; void mode; void val; draws = []; });
  let tailHits = $derived(draws.filter((d) => d >= TOPN).length);

  const pct = (x: number) => (x === 0 ? '0' : x < 0.001 ? '<0.1' : x > 0.9995 && x < 1 ? '>99.9' : (x * 100).toFixed(1));
  const n = (x: number) => x.toLocaleString('en-US');
  let topW = $derived(show(ctx.items[0].w!));
  let note = $derived.by(() => {
    const o = out, b0 = base[0], tb = o.tail.before;
    if (mode === 'temp') {
      if (val === 0) return `温度 0 就是贪心：永远选第一名“${topW}”。每一步都这样选，同一个开头永远接出同一段话。`;
      if (val === 1) return `温度 1：按模型原样的分布抽。300 名以后的 ${n(V - TOPN)} 个 token 单个都几乎不可能，合起来却有 ${pct(tb)}%。`;
      const dir = val < 1 ? '差距被放大：高的更高' : '差距被压平：低的变高';
      return `logit 除以 ${val}，${dir}。“${topW}”从 ${pct(b0)}% 变成 ${pct(o.after[0])}%，300 名以后合计从 ${pct(tb)}% 变成 ${pct(o.tail.now)}%。`;
    }
    if (o.kept >= V) return '不截断：所有 token 都留着。';
    if (mode === 'topk') return `只留概率最高的 ${n(val)} 个，它们原来合计 ${pct(o.mass)}%；其余清零，留下的重新归一化成 100%。`;
    if (mode === 'topp') return `从高到低累加，加到 ${pct(val)}% 为止：这个开头要 ${n(o.kept)} 个 token 才够。分布越平，留下的越多。`;
    return `门槛 = 第一名的概率 ${pct(o.p[0])}% × ${val} = ${pct(val * o.p[0])}%，低于它的都清零：留下 ${n(o.kept)} 个。第一名越有把握，门槛越高。`;
  });
  const H = 9.5; // rem, height of the bar area
  let cols = $derived([
    ...out.top.map((c, j) => ({ ...c, label: show(ctx.items[j].w!), ui: false })),
    { before: out.mid.before, now: out.mid.now, keep: out.mid.keep > 0, label: `第 11–${TOPN} 名\n合计`, ui: true },
    { before: out.tail.before, now: out.tail.now, keep: out.tail.keep > 0, label: `${TOPN} 名以后\n合计`, ui: true, tail: true },
  ]);
</script>

<figure class="figure smp" class:dragging>
  <div class="figure-body">
    <div class="ctx" role="radiogroup" aria-label="开头">
      <span class="ctx-k">开头</span>
      {#each ctxs as c, i}<button type="button" class="tab" role="radio" aria-checked={ci === i} onclick={() => (ci = i)}>{c.text}……</button>{/each}
    </div>
    <div class="modes" role="radiogroup" aria-label="调节哪个参数">
      {#each modes as m}<button type="button" class="chip-btn" role="radio" aria-checked={mode === m.id} onclick={() => (mode = m.id)}>{m.label}</button>{/each}
    </div>

    <div class="slider">
      <label class="lab" for="smp-s">{mode === 'temp' ? '温度 T' : mode === 'topk' ? '保留个数 k' : mode === 'topp' ? '累计到 p' : '门槛比例'}</label>
      <div class="track-wrap">
        <input id="smp-s" type="range" min="0" max={stops[mode].length - 1} step="1" bind:value={idx[mode]} aria-valuetext={fmtStop(mode, val)}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each stops[mode] as v, i}<span class:on={i === idx[mode]} style="left: {(i / (stops[mode].length - 1)) * 100}%">{fmtStop(mode, v)}</span>{/each}
        </div>
      </div>
      <output class="num" for="smp-s">{fmtStop(mode, val)}</output>
    </div>
    <p class="fixed">{mode === 'temp' ? '不截断，只改温度' : '温度固定为 1，只改截断'}</p>

    {#key ci}
    <div class="chart" in:fade={tr(2)} role="img" aria-label="下一个 token 的概率：第一名“{topW}”{pct(out.top[0].now)}%，{TOPN} 名以后合计 {pct(out.tail.now)}%">
      {#each cols as c}
        <!-- The temperature tab has no truncation: at temperature 0 the other tokens have probability 0, so write “0%” rather than drawing “×” -->
        <div class="col" class:cut={!c.keep && mode !== 'temp'} class:zero={!c.keep && mode === 'temp'}>
          <div class="track" style="--track-h: {H}rem">
            <span class="ghost" style="--before: {c.before}"></span>
            <span class="bar" class:grp={c.ui} style="--now: {Math.max(c.now * 100, c.keep ? 0.6 : 0)}"></span>
            <span class="pct num" style="--top: {Math.max(c.now, c.before)}">{c.keep ? pct(c.now) + '%' : mode === 'temp' ? '0%' : '×'}</span>
          </div>
          <span class="w" class:ui={c.ui}>{c.label}</span>
        </div>
      {/each}
    </div>
    {/key}

    <div class="draw-row">
      <button type="button" class="step-btn" onclick={draw}>按这个分布抽 20 次</button>
      <span class="draws" aria-live="polite">
        {#if draws.length}
          {#key seed}<span in:fade={tr(2)}>{#each draws as d}<span class="tok" class:odd={d >= TOPN} class:mid={d >= SHOW && d < TOPN}>{d < TOPN ? show(ctx.items[d].w!) : '？'}</span>{/each}</span>{/key}
        {:else}<span class="hint">点击按钮，查看同一个开头每次接出什么（一次可能的结果）</span>{/if}
      </span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{pct(out.top[0].now)}<small>%</small></span>
        <span class="k">第一名“{topW}”</span>
        <span class="k2">温度 1、不截断时是 {pct(base[0])}%</span>
      </div>
      <div class="stat">
        <span class="v num">{pct(out.tail.now)}<small>%</small></span>
        <span class="k">{TOPN} 名以后合计</span>
        <span class="k2">{draws.length ? `这 20 次里抽到 ${tailHits} 次（画成“？”）` : `温度 1、不截断时是 ${pct(out.tail.before)}%`}</span>
      </div>
      <div class="stat">
        <span class="v num">{n(out.kept)}</span>
        <span class="k">还能抽到的 token（概率不为 0）</span>
        <span class="k2">词表一共 {n(V)} 个</span>
      </div>
      {#key ci + mode + val}<p class="state" in:fade={tr(2)}>{note}</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    Qwen3-0.6B-Base 实测的下一个 token 分布（float32），不是示意。淡灰虚线框是温度 1、截断前的分布，实色柱是调整并重新归一化以后的分布；“×”表示被截掉，温度 0 时第一名以外的概率都是 0。300 名以后的 token 按 logit 分箱计算，合计概率和逐个计算相差不到 0.01 个百分点。抽样用固定种子，每点一次换一批随机数；黑字是前 10 名，灰字是第 11–300 名，“？”是 300 名以后的某个 token（数据里没有存它的文字）。按名次分组只是统计，排名低不等于不能作为续写。↵ 是换行。
  </figcaption>
</figure>

<style>
  .ctx { display: flex; justify-content: center; align-items: center; gap: 0.2rem; margin-bottom: 0.8rem; flex-wrap: wrap; }
  .ctx-k { font-size: 0.78rem; color: var(--soft); margin-right: 0.3rem; }
  .tab { font: inherit; font-family: var(--font-serif); font-size: 0.86rem; min-height: 32px; padding: 0 0.8rem; border: 1px solid transparent; border-radius: var(--r-sm); background: none; color: var(--soft); cursor: pointer; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--line); }
  .modes { display: flex; justify-content: center; gap: 0.4rem; }
  .slider { max-width: 36rem; margin: 1rem auto 0; display: grid; grid-template-columns: 5.5rem 1fr 3.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .ticks span.on { color: var(--ink); }
  .fixed { text-align: center; font-size: 0.76rem; color: var(--soft); margin: 0.1rem 0 0; }

  .chart { max-width: 46rem; margin: 1.6rem auto 0; display: grid; grid-template-columns: repeat(10, 1fr) 1.25fr 1.25fr; gap: 0.5rem; }
  .col { display: flex; flex-direction: column; align-items: center; min-width: 0; }
  /* Geometry comes from custom properties set per column (--before, --now in percent, --top), so the narrow layout can turn the same values into widths */
  .track { position: relative; width: 100%; height: var(--track-h); border-bottom: 1px solid var(--fig-line); }
  .ghost { position: absolute; left: 0; right: 0; bottom: 0; height: calc(var(--before) * 100%); border: 1px dashed var(--fig-soft); border-bottom: none; border-radius: 4px 4px 0 0; opacity: 0.7; }
  .bar { position: absolute; left: 12%; right: 12%; bottom: 0; height: calc(var(--now) * 1%); background: var(--fig-ink); border-radius: 4px 4px 1px 1px; transition: height var(--dur-3) var(--ease-move); }
  .bar.grp { background: color-mix(in srgb, var(--fig-ink) 35%, var(--surface)); }
  .pct { position: absolute; left: -0.3rem; right: -0.3rem; bottom: calc(var(--top) * 100% + 4px); text-align: center; font-size: 0.7rem; color: var(--soft); transition: bottom var(--dur-3) var(--ease-move); white-space: nowrap; }
  .smp.dragging .bar, .smp.dragging .pct { transition-duration: 0ms; }
  .col.cut .pct { color: var(--c-bad-ink); }
  .w { margin-top: 0.45rem; font-family: var(--font-serif); font-size: 0.92rem; color: var(--ink); white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; transition: opacity var(--dur-2) var(--ease-out); }
  .w.ui { font-family: var(--font-ui); font-size: 0.66rem; color: var(--soft); text-align: center; line-height: 1.3; white-space: pre-line; }
  .col.cut .w, .col.zero .w { opacity: 0.4; }
  /* Narrow figures: twelve columns leave about 15 px each on a phone, so the percentages pile up and the token labels
     are cut; even at tablet width (about 42 px a column) three-character tokens such as “华盛顿” are cut. Below 44rem each
     column becomes a row: label, a horizontal bar on the same scale, and the percentage in a column of its own. */
  @container (max-width: 44rem) {
    .chart { grid-template-columns: minmax(0, 1fr); gap: 0.35rem; margin-top: 1.2rem; }
    .col { display: grid; grid-template-columns: 4.6rem minmax(0, 1fr) 3.2rem; column-gap: 0.5rem; align-items: center; }
    .w { grid-column: 1; grid-row: 1; margin-top: 0; justify-self: end; text-align: right; }
    .w.ui { text-align: right; }
    .track { grid-column: 2; grid-row: 1; height: 1.15rem; border-bottom: none; border-left: 1px solid var(--fig-line); }
    .ghost { top: 0; right: auto; height: auto; width: calc(var(--before) * 100%); border: 1px dashed var(--fig-soft); border-left: none; border-radius: 0 4px 4px 0; }
    .bar { top: 14%; bottom: 14%; left: 0; right: auto; height: auto; width: calc(var(--now) * 1%); border-radius: 1px 4px 4px 1px; transition: width var(--dur-3) var(--ease-move); }
    .pct { left: calc(100% + 0.5rem); right: auto; bottom: auto; top: 50%; width: 3.2rem; transform: translateY(-50%); text-align: right; transition: none; }
  }
  /* Phones: the four mode buttons keep their words on one line; the sampled tokens go under the button, where they
     have the full width */
  @container (max-width: 34rem) {
    .modes { flex-wrap: wrap; }
    .modes .chip-btn { white-space: nowrap; padding: 0 0.7rem; }
    .draw-row { flex-direction: column; }
  }

  .draw-row { max-width: 46rem; margin: 1.1rem auto 0; display: flex; align-items: flex-start; gap: 0.8rem; min-height: 3.2rem; }
  .step-btn { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.7rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; white-space: nowrap; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  .step-btn:active { transform: scale(0.97); }
  .draws { font-family: var(--font-serif); font-size: 0.9rem; color: var(--ink); line-height: 1.6; padding-top: 0.25rem; }
  /* inline-block: a sampled token such as “小说” never breaks across two lines */
  .tok { display: inline-block; margin-right: 0.45rem; }
  .tok.mid { color: var(--soft); }
  .tok.odd { color: var(--soft); border-bottom: 1px dashed var(--fig-soft); }
  .hint { font-family: var(--font-ui); font-size: 0.78rem; color: var(--soft); }

  .readout { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
