<script lang="ts">
  // Chunked prefill: a long 8192-token prompt arrives while 16 requests are decoding token by token. Drag "the most prefill tokens packed into one step".
  // Only one variable changes: the chunk size c. Everything else is fixed: D = 16 decode requests, P = 8192, knee N* = 512 tokens, time unit t0 = one pure-decode step.
  // Illustrative model (not measured): step time = t0 × max(1, n / N*), n = D + c. Chunking overhead is not modeled (later chunks re-read the KV of earlier chunks).
  // Reference: Sarathi-Serve (Agrawal et al. 2024, arXiv 2403.02310), Figs. 4 and 6: prefill saturates an A100 at about 512 tokens; the strict TBT target = 5 × a pure-decode step (§5.1).
  // The computation matches scripts/chunked-prefill/chunk_model.py.
  const D = 16, P = 8192, NSTAR = 512, SLO = 5;
  const stops = [128, 256, 512, 1024, 2048, 4096, 8192];
  let i = $state(6);
  let prevI = $state(6);
  let dragging = $state(false);
  let c = $derived(stops[i]);
  const info = (cc: number) => { const steps = Math.ceil(P / cc); const st = Math.max(1, (D + cc) / NSTAR); return { steps, st, total: steps * st }; };
  let cur = $derived(info(c));
  let prev = $derived(info(stops[prevI]));
  let whole = info(P);
  function setI(v: number) { if (v === i) return; prevI = i; i = v; }
  const f1 = (x: number) => x.toFixed(1);
  let over = $derived(cur.st > SLO);

  // Timeline: 0 to 66 t0 (at c = 128, prefill takes 64 t0)
  // Two drawings. Wide: lane names in a left column (640 units, shown at 0.95–1×). Narrow, for phones (300 units,
  // shown at about 0.88×): each lane's name goes on a line above it and the two scale bars get a line each; in the
  // wide drawing the labels shrank to about 5 px there. VY: the wide axis title sits at y = 6, so the box starts above 0.
  const AX = 66;
  type Geo = { cls: string; narrow: boolean; VW: number; VY: number; X0: number; XW: number; LANE1: number; LANE2: number; H: number };
  const WIDE: Geo = { cls: 'wide', narrow: false, VW: 640, VY: -8, X0: 78, XW: 540, LANE1: 34, LANE2: 92, H: 168 };
  const NARROW: Geo = { cls: 'narrow', narrow: true, VW: 300, VY: 0, X0: 8, XW: 284, LANE1: 62, LANE2: 150, H: 244 };
  const sx = (g: Geo, t: number) => g.X0 + (t / AX) * g.XW;
  // Narrow drawing: the first-token note is centered under its line but kept inside the drawing (it is about 170 units long)
  const flagX = (g: Geo, t: number) => Math.min(Math.max(sx(g, t), g.X0 + 86), g.X0 + g.XW - 86);
  let blocks = $derived(Array.from({ length: cur.steps }, (_, k) => ({ x0: k * cur.st, x1: (k + 1) * cur.st })));
  // After prefill finishes, the others keep emitting one token every t0 (light color)
  let after = $derived(Array.from({ length: Math.max(0, Math.floor(AX - cur.total)) }, (_, k) => cur.total + k + 1));
  const fmtTotal = (x: number) => (Math.abs(x - Math.round(x)) < 0.005 ? String(Math.round(x)) : x.toFixed(1));
  // The status sentence opens with what this action changed: compared with the previous setting, which way and by how much the others' longest wait and the long prompt's first token moved
  const lab = (v: number) => (v === P ? '不切' : `${v}`);
  const f2 = (x: number) => String(Number(x.toFixed(2)));
  const dir = (d: number, up: string, down: string) => (Math.abs(d) < 0.005 ? '不变' : `${d > 0 ? up : down}了 ${f2(Math.abs(d))} t0`);
  let delta = $derived(prevI === i ? '' : `从 ${lab(stops[prevI])} 换到 ${lab(c)}：别人的最长等待${dir(cur.st - prev.st, '增长', '缩短')}，长 prompt 的首 token ${dir(cur.total - prev.total, '推迟', '提前')}。`);
</script>

{#snippet timeline(g: Geo)}
  {@const { X0, XW, LANE1, LANE2, H } = g}
  {@const u = XW / AX}
  {@const AY = g.narrow ? 36 : LANE1 - 8}
  {@const s2x = g.narrow ? X0 : X0 + 90}
  {@const s2y = g.narrow ? H - 2 : H - 12}
  <svg viewBox="0 {g.VY} {g.VW} {H - g.VY}" class="tl {g.cls}" role="img" aria-label="块大小 {c}：长 prompt 的预填充分成 {cur.steps} 步，每步 {f1(cur.st)} 个 t0，共 {f1(cur.total)} 个 t0；其他请求最长等 {f1(cur.st)} 个 t0 才出一个词">
    {#if g.narrow}
      <text x={X0} y="12" class="head">时间，单位 t0（纯解码一步）</text>
      <text x={X0} y={LANE1 - 10} class="head">长 prompt 的预填充</text>
      <text x={X0} y={LANE2 - 8} class="head">其他请求出词的时刻</text>
    {:else}
      <text x="4" y={LANE1 + 20} class="head">长 prompt</text>
      <text x="4" y={LANE1 + 35} class="head">的预填充</text>
      <text x="4" y={LANE2 + 6} class="head">其他请求</text>
      <text x="4" y={LANE2 + 21} class="head">出词的时刻</text>
    {/if}
    <!-- timeline -->
    <line x1={X0} y1={AY} x2={X0 + XW} y2={AY} class="axis" />
    {#each [0, 16, 32, 48, 64] as t}
      <line x1={sx(g, t)} y1={AY - 3} x2={sx(g, t)} y2={AY + 3} class="axis" />
      <text x={sx(g, t)} y={AY - 8} class="tick">{t}</text>
    {/each}
    {#if !g.narrow}<text x={X0 + XW} y={LANE1 - 28} class="head end">时间，单位 t0（纯解码一步）</text>{/if}

    <!-- Lane 1: each prefill chunk; width = that step's duration -->
    {#each blocks as b}
      <rect x={sx(g, b.x0) + 0.5} y={LANE1} width={Math.max(sx(g, b.x1) - sx(g, b.x0) - 1, 1)} height="30" rx="2" class="blk" class:bad={over} />
    {/each}
    <!-- first token -->
    <line x1={sx(g, cur.total)} y1={LANE1 - 6} x2={sx(g, cur.total)} y2={LANE1 + 38} class="first" />
    {#if g.narrow}
      <text x={flagX(g, cur.total)} y={LANE1 + 52} class="flag" text-anchor="middle">长 prompt 的首 token：{fmtTotal(cur.total)} t0</text>
    {:else}
      <text x={sx(g, cur.total) + (cur.total > 36 ? -5 : 5)} y={LANE1 + 52} class="flag" text-anchor={cur.total > 36 ? 'end' : 'start'}>长 prompt 的首 token：{fmtTotal(cur.total)} t0</text>
    {/if}

    <!-- Lane 2: the others emit one token at the end of every step -->
    <line x1={X0} y1={LANE2 + 14} x2={X0 + XW} y2={LANE2 + 14} class="base" />
    {#each blocks as b}
      <line x1={sx(g, b.x1)} y1={LANE2 + 4} x2={sx(g, b.x1)} y2={LANE2 + 24} class="dec" />
    {/each}
    {#each after as t}
      <line x1={sx(g, t)} y1={LANE2 + 6} x2={sx(g, t)} y2={LANE2 + 22} class="dec soft" />
    {/each}
    <!-- the longest single wait -->
    <path d="M {sx(g, 0)} {LANE2 + 32} v 5 H {sx(g, cur.st)} v -5" class="gap" class:bad={over} style="d: path('M {sx(g, 0)} {LANE2 + 32} v 5 H {sx(g, cur.st)} v -5')" />
    <text x={sx(g, cur.st) + 6} y={LANE2 + 40} class="flag" class:bad={over}>别人最长等 {f1(cur.st)} t0</text>

    <!-- scale bars -->
    <path d="M {X0} {s2y - (g.narrow ? 26 : 0) - 8} v 5 H {X0 + u} v -5" class="scale" />
    <text x={X0 + u + 6} y={s2y - (g.narrow ? 26 : 0)} class="head">= 1 t0</text>
    <path d="M {s2x} {s2y - 8} v 5 H {s2x + u * SLO} v -5" class="scale dash" />
    <text x={s2x + u * SLO + 6} y={s2y} class="head">= 5 t0，Sarathi-Serve 的严格 TBT 目标</text>
  </svg>
{/snippet}

<figure class="figure chunk" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab" for="cp-c">块大小 <i>c</i></label>
        <div class="track-wrap">
          <input id="cp-c" type="range" min="0" max={stops.length - 1} step="1" value={i} aria-valuetext={c === P ? '不切，8192 token' : `${c} token`}
            oninput={(e) => setI(+e.currentTarget.value)}
            onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
          <div class="ticks" aria-hidden="true">
            {#each stops as v, k}<span class:on={k === i} style="left: {(k / (stops.length - 1)) * 100}%">{v === P ? '不切' : v}</span>{/each}
          </div>
        </div>
        <output class="num" for="cp-c">{c === P ? '不切' : c}</output>
      </div>
      <p class="setup">一个 {P.toLocaleString('en-US')} token 的长 prompt 到达，同一批里有 {D} 个请求正在逐词生成。每一步先放这 {D} 个解码 token，再放 <i>c</i> 个预填充 token，这一步共 {D} + <i>c</i> 个。</p>
    </div>

    {@render timeline(WIDE)}
    {@render timeline(NARROW)}

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={over}>{f1(cur.st)}<small>t0</small></span>
        <span class="k">别人最长要等多久才出一个词</span>
        <span class="k2">{c === P ? '' : `不切是 ${f1(whole.st)}；`}{over ? '超过了 5 t0 的目标' : '在 5 t0 的目标内'}。上一档：{f1(prev.st)}</span>
      </div>
      <div class="stat">
        <span class="v num">{fmtTotal(cur.total)}<small>t0</small></span>
        <span class="k">长 prompt 多久出第一个词</span>
        <span class="k2">不切是 {fmtTotal(whole.total)}，现在是它的 {(cur.total / whole.total).toFixed(2)} 倍。上一档：{fmtTotal(prev.total)}</span>
      </div>
      <div class="stat">
        <span class="v num">{cur.steps}<small>个词</small></span>
        <span class="k">这期间每个解码请求出了几个词</span>
        <span class="k2">共 {cur.steps} 步，每步每个请求 1 个。上一档：{prev.steps}</span>
      </div>
      <p class="state">
        {delta}
        {#if c === P}
          不切：{P.toLocaleString('en-US')} 个预填充 token 一次放进一步，这一步要 {f1(whole.st)} 个 t0。{D} 个正在生成的请求得等到这一步结束，才拿到下一个词。
        {:else if (D + c) / NSTAR <= 1}
          每步 {D} + {c} = {D + c} 个 token，还没到 {NSTAR} 的拐点，一步仍是 1 个 t0，别人完全不受影响。代价在另一边：预填充要分 {cur.steps} 步，长 prompt 的首 token 是不切时的 {(cur.total / whole.total).toFixed(1)} 倍。
        {:else if c === 512}
          每步 {D + c} 个 token，刚过 {NSTAR} 的拐点，一步 {f1(cur.st)} 个 t0。别人几乎不受影响，长 prompt 比不切只晚 {((cur.total / whole.total - 1) * 100).toFixed(0)}%。块大小在这附近最划算。
        {:else}
          每步 {D + c} 个 token，已经超过拐点，一步要 {f1(cur.st)} 个 t0。在拐点以上，块每大一倍，别人的等待也大约翻倍，长 prompt 的首 token 却几乎不再提前：块再大，也只能到不切时的 {fmtTotal(whole.total)} t0。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    示意模型，不是实测。滑块调的是每步的预填充块大小 <i>c</i>，不是总 token 预算：图里只有一个预填充请求，这一步的总 token 数是 16 + <i>c</i>，相当于总预算 <i>B</i> 时取 <i>c</i> = <i>B</i> − 16。一步耗时取 <i>t</i><sub>0</sub> × max(1, <i>n</i> / 512)，<i>n</i> 是这一步的 token 数。<i>t</i><sub>0</sub> 是只含解码的一步。拐点 512 取自 Sarathi-Serve（Agrawal 等 2024，arXiv 2403.02310）图 4、图 6：A100 上预填充约在 512 token 吃满算力，token 更少时一步的耗时几乎不变（受读权重限制）。5 <i>t</i><sub>0</sub> 是论文 §5.1 的严格 TBT 目标（5 倍无干扰的解码步）。没有计入分块的额外开销：后面的块要重读前面块的 KV cache，论文在 Yi-34B 上测得块为 512 时预填充最多慢约 25%，块为 2048 时几乎没有（§5.4.1）。计算脚本：scripts/chunked-prefill/chunk_model.py。
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 0.5rem; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 3.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .track-wrap { position: relative; padding-bottom: 1.6rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; white-space: nowrap; transition: color var(--dur-1) var(--ease-out); }
  .ticks span.on { color: var(--ink); }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }
  .setup { margin: 0; text-align: center; font-size: 0.8rem; color: var(--soft); min-height: calc(1.6em * 2); line-height: 1.6; }

  .tl { display: block; width: 100%; max-width: 44rem; margin: 0.6rem auto 0; height: auto; overflow: visible; }
  .tl.narrow { display: none; }
  @container (max-width: 40rem) {
    .tl.wide { display: none; }
    .tl.narrow { display: block; max-width: 19rem; }
    .narrow .head, .narrow .tick, .narrow .flag { font-size: 12px; }
  }
  .head { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); }
  .head.end { text-anchor: end; }
  .tick { font-family: var(--font-ui); font-size: 11px; fill: var(--fig-text); text-anchor: middle; }
  .axis { stroke: var(--fig-soft); stroke-width: 1; }
  .blk { fill: var(--fig-ink); fill-opacity: 0.55; stroke: none; transition: fill var(--dur-2) var(--ease-out), fill-opacity var(--dur-2) var(--ease-out); }
  .blk.bad { fill: var(--c-bad); fill-opacity: 0.18; stroke: var(--c-bad); stroke-width: 1.5; }
  .first { stroke: var(--fig-ink); stroke-width: 1.3; stroke-dasharray: 3 3; }
  .flag { font-family: var(--font-ui); font-size: 11.5px; fill: var(--ink); }
  .flag.bad { fill: var(--c-bad-ink); }
  .base { stroke: var(--fig-line); stroke-width: 1; }
  .dec { stroke: var(--fig-ink); stroke-width: 1.6; }
  .dec.soft { stroke: var(--fig-soft); stroke-width: 1.2; stroke-opacity: 0.6; }
  .gap { fill: none; stroke: var(--fig-ink); stroke-width: 1.3; transition: d var(--dur-3) var(--ease-move), stroke var(--dur-2) var(--ease-out); }
  .gap.bad { stroke: var(--c-bad); }
  .scale { fill: none; stroke: var(--fig-soft); stroke-width: 1.3; }
  .scale.dash { stroke-dasharray: 3 2; }
  .chunk.dragging .gap { transition-duration: 0ms; }

  .readout { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 3); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 4); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
