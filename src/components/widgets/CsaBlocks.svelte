<script lang="ts">
  // CSA compression and selection: what a query token at position p can see. Only one variable changes: the current position p.
  // Illustrative: 40 tokens, one compressed entry per 4 tokens (entry i combines the 4 tokens of block i with the 4 of the previous block, 8 in total, overlapping by half,
  // following Eqs. 11–12 of the V4 technical report); only completed blocks have an entry (s < ⌊t/m⌋ in Eq. 16 of the report; the inference code's Compressor does the same);
  // the indexer picks the top 3 entries (V4-Pro picks 1024); the window is the last 8 tokens (128 in V4). Index scores are made up.
  const N = 40, M = 4, WIN = 8, K = 3;
  const NB = N / M;
  const scores = [0.5, 0.22, 0.78, 0.3, 0.42, 0.92, 0.26, 0.64, 0.36, 0.55];
  let p = $state(29);
  let dragging = $state(false);

  let made = $derived(Math.floor((p + 1) / M));                  // number of entries already compressed
  let pending = $derived((p + 1) % M);                            // tokens in the current block not yet compressed
  let picked = $derived(
    Array.from({ length: made }, (_, i) => i).sort((a, b) => scores[b] - scores[a]).slice(0, K)
  );
  let justMade = $derived(pending === 0);
  let winL = $derived(Math.max(0, p - WIN + 1));

  // Two drawings of the same state. Wide: row labels in a left margin. Narrow (phones, shown at about 0.9×): 40 tokens in
  // 288 units; row labels get lines of their own (the entries' label under its row, clear of the trapezoids) and the
  // window label a second line above the tokens, so no two labels meet.
  type Geo = { cls: string; narrow: boolean; CX: number; X0: number; TY: number; EY: number; SY: number; H: number };
  const WIDE: Geo = { cls: 'wide', narrow: false, CX: 14, X0: 66, TY: 34, EY: 112, SY: 160, H: 196 };
  const NARROW: Geo = { cls: 'narrow', narrow: true, CX: 7.2, X0: 4, TY: 34, EY: 96, SY: 168, H: 188 };
  const TH = 18, EH = 16;
  const px = (g: Geo, i: number) => g.X0 + i * g.CX;
  const ex = (g: Geo, b: number) => px(g, b * M) + 3;                     // each entry is drawn under its own block
  const ew = (g: Geo) => M * g.CX - 6;
  const src = (b: number) => [Math.max(0, (b - 1) * M), b * M + M - 1];
  const vw = (g: Geo) => g.X0 + N * g.CX + (g.narrow ? 4 : 16);
  const trap = (g: Geo, b: number) => {
    const [a, z] = src(b);
    return `M ${px(g, a) + 1} ${g.TY + TH + 3} L ${px(g, z) + g.CX - 1} ${g.TY + TH + 3} L ${ex(g, b) + ew(g)} ${g.EY - 3} L ${ex(g, b)} ${g.EY - 3} Z`;
  };
</script>

{#snippet map(g: Geo)}
  {@const EW = ew(g)}
  <svg viewBox="0 0 {vw(g)} {g.H}" class="map {g.cls}" role="img" aria-label="第 {p + 1} 个 token：已压好 {made} 条，挑中 {picked.length} 条，窗口 {p - winL + 1} 个 token">
    {#if g.narrow}
      <text x={g.X0} y="11" class="rl start">原始 token</text>
      <text x={g.X0} y={g.EY + EH + 13} class="rl start">压缩条目</text>
      <text x={g.X0} y={g.SY - 14} class="rl start">索引分数</text>
    {:else}
      <text x={g.X0 - 10} y={g.TY + 13} class="rl">原始 token</text>
      <text x={g.X0 - 10} y={g.EY + 12} class="rl">压缩条目</text>
      <text x={g.X0 - 10} y={g.SY + 4} class="rl">索引分数</text>
    {/if}

    <!-- window: WIN tokens back from the current token -->
    <rect x={px(g, winL) - 1.5} y={g.TY - 4} width={(p - winL + 1) * g.CX + 1} height={TH + 8} rx="4" class="win" />
    <text x={px(g, winL) + ((p - winL + 1) * g.CX) / 2} y={g.TY - 9} class="wl">窗口</text>

    <!-- selected entries and their 8 source tokens -->
    {#each Array(NB) as _, b}
      <path d={trap(g, b)} style="d: path('{trap(g, b)}')" class="trap" class:on={picked.includes(b)} />
    {/each}

    {#each Array(N) as _, i}
      <rect x={px(g, i) + 1} y={g.TY} width={g.CX - 2} height={TH} rx={g.narrow ? 1.2 : 2} class="t"
        class:future={i > p} class:cur={i === p} class:pend={i <= p && i >= p - pending + 1 && pending > 0} />
    {/each}
    {#each Array(NB - 1) as _, b}
      <line x1={px(g, (b + 1) * M) - 0.5} x2={px(g, (b + 1) * M) - 0.5} y1={g.TY + 2} y2={g.TY + TH - 2} class="sep" />
    {/each}

    {#each Array(NB) as _, b}
      {@const ok = b < made}
      {@const on = picked.includes(b)}
      <rect x={ex(g, b)} y={g.EY} width={EW} height={EH} rx="2.5" class="e" class:ok class:on class:fresh={ok && justMade && b === made - 1} />
      <rect x={ex(g, b) + EW / 2 - 4} y={g.SY + 14 - (ok ? scores[b] * 24 : 0)} width="8" height={ok ? scores[b] * 24 : 0} rx="1" class="s" class:on />
    {/each}
    <line x1={g.X0} x2={g.X0 + N * g.CX} y1={g.SY + 14.5} y2={g.SY + 14.5} class="base" />
    {#if pending > 0}
      <text x={px(g, p - pending + 1) + (pending * g.CX) / 2} y={g.TY + TH + (g.narrow ? 17 : 14)} class="pl">还没压</text>
    {/if}
  </svg>
{/snippet}

<figure class="figure csab" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="csab-p">当前词的位置</label>
      <input id="csab-p" type="range" min="7" max={N - 1} step="1" bind:value={p} aria-valuetext="第 {p + 1} 个 token"
        onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
      <output class="num" for="csab-p">第 {p + 1} 个</output>
    </div>

    {@render map(WIDE)}
    {@render map(NARROW)}
    <ul class="legend" aria-hidden="true">
      <li><span class="sw cur"></span>当前词</li>
      <li><span class="sw pend"></span>当前块里还没压的 token：只能从窗口看到</li>
      <li><span class="sw on"></span>挑中的条目和它的 8 个来源</li>
      <li><span class="sw wait"></span>还没攒满的块，没有条目</li>
    </ul>

    <div class="readout">
      <div class="stat">
        <span class="v num">{made}</span>
        <span class="k">已经压好的条目</span>
        <span class="k2">每攒满 4 个 token 出 1 条；每条由这 4 个和前一块的 4 个合成</span>
      </div>
      <div class="stat">
        <span class="v num">{picked.length}<small>/ {made}</small></span>
        <span class="k">挑中的条目</span>
        <span class="k2">示意挑 3 条；V4-Pro 每个词挑 1024 条，V4-Flash 挑 512 条</span>
      </div>
      <div class="stat">
        <span class="v num">{p - winL + 1}</span>
        <span class="k">窗口里原样看的 token</span>
        <span class="k2">示意是最近 8 个；V4 每层都是最近 128 个</span>
      </div>
      <p class="state">
        {#if justMade}
          第 {p + 1} 个 token 让第 {made} 块攒满了：压缩器把第 {src(made - 1)[0] + 1}–{src(made - 1)[1] + 1} 个 token 合成一条新条目，写进缓存，从这一步起索引器也能给它打分。{picked.includes(made - 1) ? '它这次就被挑中了。' : '这次它的分数不够高，没被挑中。'}
        {:else}
          当前块攒了 {pending} 个 token，还不到 4 个，不能压。这 {pending} 个 token 暂存在压缩器的缓冲里，当前词只能从窗口看到它们；远处只用挑中的 {picked.length} 条。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    示意：40 个 token、窗口 8、挑 3 条、索引分数都是虚构的。压缩比 4、每条由相邻 8 个 token 合成、只有攒满的块才有条目，照 DeepSeek-V4 技术报告（arXiv 2606.19348）§2.3.1 式 11–12、16 和官方推理代码的 Compressor；第 1 条没有前一块，代码把缺的 4 个位置的打分设成 −∞，所以只由 4 个 token 合成。挑中的条目和窗口里的 token 在同一次 softmax 里一起参与注意力（§2.3.3）。
  </figcaption>
</figure>

<style>
  .slider { max-width: 34rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 4.5rem; align-items: center; gap: 1rem; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.05rem; font-weight: 650; color: var(--ink); text-align: right; white-space: nowrap; }

  .map { display: block; width: 100%; max-width: 44rem; margin: 1rem auto 0; height: auto; }
  .map.narrow { display: none; }
  /* Drawing units: the wide drawing is shown at 0.95–1×, the narrow one at about 0.9× */
  .rl { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); text-anchor: end; }
  .rl.start { text-anchor: start; }
  .wl, .pl { font-family: var(--font-ui); font-size: 11px; fill: var(--fig-text); text-anchor: middle; }
  .narrow .rl, .narrow .wl, .narrow .pl { font-size: 12px; }
  @container (max-width: 34rem) {
    .map.wide { display: none; }
    .map.narrow { display: block; max-width: 19rem; }
  }
  .win { fill: none; stroke: var(--fig-ink); stroke-width: 1.2; stroke-dasharray: 3 2; transition: x var(--dur-2) var(--ease-move), width var(--dur-2) var(--ease-move); }
  .t { fill: color-mix(in srgb, var(--fig-ink) 22%, var(--surface)); transition: fill var(--dur-2) var(--ease-out), opacity var(--dur-2) var(--ease-out); }
  .t.future { opacity: 0.28; }
  .t.pend { fill: color-mix(in srgb, var(--fig-ink) 45%, var(--surface)); }
  .t.cur { fill: var(--fig-ink); }
  .sep { stroke: var(--surface); stroke-width: 1.5; }
  .trap { fill: color-mix(in srgb, var(--fig-ink) 12%, transparent); stroke: var(--fig-ink); stroke-width: 0.8; opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .trap.on { opacity: 1; }
  .e { fill: none; stroke: var(--fig-line); stroke-width: 1; stroke-dasharray: 3 2; transition: fill var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out); }
  .e.ok { fill: color-mix(in srgb, var(--fig-ink) 18%, var(--surface)); stroke: color-mix(in srgb, var(--fig-ink) 40%, var(--surface)); stroke-dasharray: none; }
  .e.on { fill: var(--fig-ink); stroke: var(--fig-ink); }
  .e.fresh { stroke-width: 2; }
  .s { fill: color-mix(in srgb, var(--fig-ink) 30%, var(--surface)); transition: y var(--dur-2) var(--ease-out), height var(--dur-2) var(--ease-out), fill var(--dur-2) var(--ease-out); }
  .s.on { fill: var(--fig-ink); }
  .base { stroke: var(--fig-line); stroke-width: 1; }
  .csab.dragging .t, .csab.dragging .trap, .csab.dragging .e, .csab.dragging .s, .csab.dragging .win { transition-duration: 0ms; }

  .legend { list-style: none; margin: 0.5rem auto 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem 1.3rem; font-size: 0.76rem; color: var(--soft); }
  .legend li { display: inline-flex; align-items: center; gap: 0.4rem; }
  .sw { width: 11px; height: 11px; border-radius: 2px; background: color-mix(in srgb, var(--fig-ink) 22%, var(--surface)); }
  .sw.cur { background: var(--fig-ink); }
  .sw.pend { background: color-mix(in srgb, var(--fig-ink) 45%, var(--surface)); }
  .sw.on { background: var(--fig-ink); outline: 1px solid var(--fig-ink); outline-offset: 1px; }
  .sw.wait { background: none; border: 1px dashed var(--fig-line); }

  .readout { max-width: 46rem; margin: 1.1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 26rem) {
    .slider { grid-template-columns: minmax(0, 1fr) auto; gap: 0.2rem 0.6rem; }
    .slider input { grid-column: 1 / -1; grid-row: 2; min-width: 0; }
    .slider output { grid-column: 2; grid-row: 1; }
  }
</style>
