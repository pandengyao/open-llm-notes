<script lang="ts">
  // Continuous batching: the same queue of requests and the same 4 slots, comparing static batching (the whole batch must finish before the next starts) with continuous batching (requests can be swapped in at every step).
  // Only one variable changes: the scheduling policy. Request lengths are fixed examples; switching examples swaps in a different set of objects.
  // Assumptions (illustrative): all requests are queued at time 0; each request generates 1 token per step; step time does not depend on how many requests are in the batch; prefill is not counted as separate steps.
  // The computation matches scripts/continuous-batching/schedule_sim.py.
  const B = 4, COLS = 16;
  const sets = [
    { id: 'wide', label: '长短悬殊', lens: [9, 2, 5, 3, 2, 7, 3, 4] },
    { id: 'same', label: '长度一样', lens: [4, 4, 4, 4, 4, 4, 4, 4] },
    { id: 'one', label: '一条特别长', lens: [12, 2, 2, 2, 2, 2, 2, 2] },
  ];
  type Cell = number | null;
  function schedule(lens: number[], mode: 'static' | 'cont') {
    const rows: Cell[][] = Array.from({ length: B }, () => []);
    const fin: number[] = [];
    let t = 0;
    if (mode === 'static') {
      for (let i = 0; i < lens.length; i += B) {
        const batch = lens.slice(i, i + B);
        const span = Math.max(...batch);
        for (let s = 0; s < B; s++) {
          if (s < batch.length) {
            for (let k = 0; k < span; k++) rows[s].push(k < batch[s] ? i + s : null);
            fin[i + s] = t + batch[s];
          } else for (let k = 0; k < span; k++) rows[s].push(null);
        }
        t += span;
      }
    } else {
      const queue = lens.map((L, i) => ({ L, i }));
      const left = Array(B).fill(0), who: number[] = Array(B).fill(-1);
      while (queue.length || left.some((l) => l > 0)) {
        for (let s = 0; s < B; s++) if (left[s] === 0 && queue.length) { const q = queue.shift()!; who[s] = q.i; left[s] = q.L; }
        for (let s = 0; s < B; s++) {
          if (left[s] > 0) { rows[s].push(who[s]); left[s]--; if (left[s] === 0) fin[who[s]] = t + 1; }
          else rows[s].push(null);
        }
        t++;
      }
    }
    // The column where each request first appears; an empty cell while some request has not started yet counts as "idle waiting"
    const start: number[] = [];
    rows.forEach((r) => r.forEach((c, k) => { if (c !== null && start[c] === undefined) start[c] = k; }));
    const kind = rows.map((r) => r.map((c, k) => (c !== null ? 'run' : start.some((st) => st > k) ? 'wait' : 'none')));
    const waitN = kind.flat().filter((x) => x === 'wait').length;
    const mean = fin.reduce((a, b) => a + b, 0) / fin.length;
    return { T: t, rows, kind, waitN, mean, start };
  }

  let mode: 'static' | 'cont' = $state('static');
  let si = $state(0);
  let lens = $derived(sets[si].lens);
  let cur = $derived(schedule(lens, mode));
  let other = $derived(schedule(lens, mode === 'static' ? 'cont' : 'static'));
  let stat = $derived(schedule(lens, 'static'));
  let cont = $derived(schedule(lens, 'cont'));

  // Two drawings. Wide: 616 units, shown at about 1×. Narrow, for phones: 300 units (shown at about 0.88×), narrower
  // cells, step numbers on odd steps only, and the caption on two lines; in the wide drawing the labels shrank to
  // about 5 px there.
  type Geo = { cls: string; narrow: boolean; X0: number; CW: number; Y0: number; RH: number; PITCH: number; W: number; H: number };
  const geo = (cls: string, narrow: boolean, X0: number, CW: number, Y0: number, RH: number, PITCH: number, foot: number): Geo =>
    ({ cls, narrow, X0, CW, Y0, RH, PITCH, W: X0 + COLS * CW + 8, H: Y0 + B * PITCH + foot });
  const WIDE = geo('wide', false, 64, 34, 28, 30, 34, 26);
  const NARROW = geo('narrow', true, 44, 15.5, 26, 24, 28, 42);
  const cx = (g: Geo, k: number) => g.X0 + k * g.CW;
  const cy = (g: Geo, s: number) => g.Y0 + s * g.PITCH;
  const f1 = (x: number) => x.toFixed(1);
</script>

{#snippet grid(g: Geo)}
  <svg viewBox="0 0 {g.W} {g.H}" class="grid {g.cls}" role="img" aria-label="{mode === 'static' ? '静态批处理' : '连续批处理'}：4 个槽位共用 {cur.T} 步做完 8 个请求，其中 {cur.waitN} 个格子在有请求排队时空着">
    {#each Array(COLS) as _, k}
      {#if !g.narrow || k % 2 === 0}
        <text x={cx(g, k) + (g.CW - 3) / 2} y="16" class="tick" class:off={k >= cur.T}>{k + 1}</text>
      {/if}
    {/each}
    <text x="4" y="16" class="head">第几步</text>
    {#each Array(B) as _, s}
      <text x="4" y={cy(g, s) + g.RH / 2 + 4} class="head">槽 {s + 1}</text>
      {#each Array(COLS) as __, k}
        {@const c = cur.rows[s][k]}
        {@const kd = k >= cur.T ? 'off' : cur.kind[s][k]}
        <rect x={cx(g, k)} y={cy(g, s)} width={g.CW - 3} height={g.RH} rx="3" class="cell {kd}" class:a={c !== null && c % 2 === 0} class:b={c !== null && c % 2 === 1} />
        {#if c !== null && cur.start[c] === k}
          <text x={g.narrow ? cx(g, k) + (g.CW - 3) / 2 : cx(g, k) + 8} y={cy(g, s) + g.RH / 2 + 4} class="rid" class:mid={g.narrow}>{c + 1}</text>
        {/if}
      {/each}
    {/each}
    <g class="endmark" style="transform: translateX({cx(g, cur.T) - 2}px)">
      <line x1="0" y1="20" x2="0" y2={cy(g, B - 1) + g.RH + 4} class="endline" />
    </g>
    {#if g.narrow}
      <text x="4" y={g.H - 22} class="head">时间 →（每格一步，每步每个请求生成 1 个词）</text>
      <text x="4" y={g.H - 6} class="head">竖线是最后一个请求做完的时刻</text>
    {:else}
      <text x={g.X0} y={g.H - 6} class="head">时间（每格一步，每步每个请求生成 1 个词）→ 竖线是最后一个请求做完的时刻</text>
    {/if}
  </svg>
{/snippet}

<figure class="figure batch">
  <div class="figure-body">
    <div class="controls">
      <div class="modes" role="radiogroup" aria-label="调度方式">
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'static'} onclick={() => (mode = 'static')}>静态批处理</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'cont'} onclick={() => (mode = 'cont')}>连续批处理</button>
      </div>
      <div class="sets" role="radiogroup" aria-label="一组请求">
        <span class="lab">换一组请求</span>
        {#each sets as s, i}
          <button type="button" class="tab" role="radio" aria-checked={si === i} onclick={() => (si = i)}>{s.label}</button>
        {/each}
      </div>
    </div>
    <p class="lens">8 个请求，各要生成：{#each lens as L, i}<span class="ln"><i>{i + 1}</i> 号 {L} 个词</span>{/each}</p>

    {@render grid(WIDE)}
    {@render grid(NARROW)}

    <ul class="legend" aria-hidden="true">
      <li><span class="sw sw-run"></span>实心：这个槽这一步在生成（格子里的数字是请求号）</li>
      <li><span class="sw sw-wait"></span>红框：槽位空着，可是还有请求在排队</li>
      <li><span class="sw sw-none"></span>虚线框：槽位空着，因为已经没有请求可补</li>
    </ul>

    <div class="readout">
      <div class="stat">
        <span class="v num">{cur.T}</span>
        <span class="k">全部做完共用几步</span>
        <span class="k2">{mode === 'static' ? '连续批处理' : '静态批处理'}：{other.T} 步</span>
      </div>
      <div class="stat">
        <span class="v num">{cur.waitN}<small>格</small></span>
        <span class="k">有请求排队，槽位却空着</span>
        <span class="k2">{mode === 'static' ? '连续批处理' : '静态批处理'}：{other.waitN} 格；共 {B} × {cur.T} = {B * cur.T} 格</span>
      </div>
      <div class="stat">
        <span class="v num">{f1(cur.mean)}</span>
        <span class="k">请求平均在第几步出完最后一个词</span>
        <span class="k2">{mode === 'static' ? '连续批处理' : '静态批处理'}：{f1(other.mean)}（从 0 时刻开始排队算）</span>
      </div>
      <p class="state">
        {#if mode === 'static'}
          静态批处理：每 4 个请求编成一组，整组做完才换下一组。组里先做完的请求，槽位只能空着（红框）等最长的那个。
          {#if si === 1}这组请求一样长、又同时到达，没有谁需要等，所以和连续批处理完全一样。{:else if si === 2}1 号请求要 12 步，同组的另外 3 个 2 步就做完，其余 10 步槽位全空着。{:else}第一组里 1 号要 9 步，另外三个 2、5、3 步就做完了，后面的请求一个也进不来。{/if}
        {:else}
          连续批处理：每一步结束，做完的请求立刻让出槽位，排队的下一个请求补进去。{stat.waitN} 个红框变成 {cont.waitN} 个，总步数 {stat.T} → {cont.T}。
          {#if si === 1}这组请求一样长、又同时到达，没有谁提前做完，所以和静态批处理完全一样。{:else if si === 2}总步数仍由 1 号这条长请求决定（12 步）。后面的虚线框是因为只剩它一个请求在跑，没有更多请求可补：能用满多少，还取决于请求够不够多。{:else}空着的格子只剩队尾没有请求可补的几格（虚线框）。{/if}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    示意：8 个请求在 0 时刻同时排队，4 个槽位，请求长度是手工选的。假设一步的耗时和批里有几个请求无关（解码受显存带宽限制，token 少时近似成立，见 Sarathi-Serve 图 6），预填充不单独计步（下一页讲它怎么插进来）。静态批处理对应论文里的 request-level batching（FasterTransformer），连续批处理对应 iteration-level scheduling（Orca，Yu 等 2022，OSDI；Kwon 等 2023，arXiv 2309.06180，§2.3 的描述）。计算脚本：scripts/continuous-batching/schedule_sim.py。
  </figcaption>
</figure>

<style>
  .controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.6rem 1.5rem; }
  .modes { display: flex; gap: 0.35rem; }
  .sets { display: flex; align-items: center; gap: 0.35rem; padding-left: 1.25rem; border-left: 1px solid var(--line); }
  .sets .lab { font-size: 0.8rem; color: var(--soft); margin-right: 0.2rem; white-space: nowrap; }
  @container (max-width: 34rem) {
    .sets { flex-wrap: wrap; justify-content: center; border-left: 0; padding-left: 0; }
  }
  .tab { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.6rem; border: 1px solid var(--line); border-radius: 8px; background: none; color: var(--text); cursor: pointer; white-space: nowrap; transition: background-color var(--dur-2) var(--ease-out), color var(--dur-2) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab[aria-checked='true'] { color: var(--ink); background: var(--wash); box-shadow: inset 0 0 0 1px var(--line); }
  .lens { margin: 0.9rem 0 0; text-align: center; font-size: 0.78rem; color: var(--soft); min-height: 1.5em; }
  .lens .ln { margin: 0 0.5rem; white-space: nowrap; }
  .lens i { font-style: normal; color: var(--ink); }

  .grid { display: block; width: 100%; max-width: 44rem; margin: 0.6rem auto 0; height: auto; overflow: visible; }
  .grid.narrow { display: none; }
  @container (max-width: 40rem) {
    .grid.wide { display: none; }
    .grid.narrow { display: block; max-width: 19rem; }
    .narrow .head, .narrow .tick { font-size: 12px; }
  }
  .rid.mid { text-anchor: middle; }
  .head { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); }
  .tick { font-family: var(--font-ui); font-size: 11px; fill: var(--fig-text); text-anchor: middle; transition: opacity var(--dur-2) var(--ease-out); }
  .tick.off { opacity: 0.25; }
  .rid { font-family: var(--font-ui); font-size: 12px; font-weight: 600; fill: var(--surface); pointer-events: none; }
  .cell { transition: fill var(--dur-2) var(--ease-out), fill-opacity var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out), stroke-opacity var(--dur-2) var(--ease-out), opacity var(--dur-2) var(--ease-out); stroke-width: 1.2; fill: var(--fig-fill); fill-opacity: 0; stroke-opacity: 0; }
  .cell.run { fill: var(--fig-ink); fill-opacity: 0.78; }
  .cell.run.b { fill-opacity: 0.5; }
  .cell.wait { fill: var(--c-bad); fill-opacity: 0.18; stroke: var(--c-bad); stroke-opacity: 1; stroke-width: 1.5; }
  .cell.none { fill: var(--fig-fill); fill-opacity: 0; stroke: var(--fig-soft); stroke-opacity: 0.9; stroke-width: 1; stroke-dasharray: 3 3; }
  .cell.off { opacity: 0; }
  .endmark { transition: transform var(--dur-3) var(--ease-move); }
  .endline { stroke: var(--fig-ink); stroke-width: 1.3; stroke-dasharray: 3 3; }

  .legend { list-style: none; margin: 0.8rem auto 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem 1.2rem; font-size: 0.76rem; color: var(--soft); }
  .legend li { display: inline-flex; align-items: center; gap: 0.4rem; }
  .sw { width: 12px; height: 12px; border-radius: 3px; box-sizing: border-box; flex: none; }
  .sw-run { background: color-mix(in srgb, var(--fig-ink) 78%, var(--surface)); }
  .sw-wait { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); border: 1.5px solid var(--c-bad); }
  .sw-none { border: 1px dashed var(--fig-soft); }

  .readout { max-width: 44rem; margin: 1.1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 4); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
