<script lang="ts">
  // Expert parallelism: DeepSeek-V3's 256 routed experts (8 chosen per token) spread over G GPUs; drag G.
  // Only one variable changes: the GPU count G. 256 experts, 8 chosen per token, and hidden size 7168 all stay fixed.
  // Sources: DeepSeek-V3's config.json (hidden_size 7168, moe_intermediate_size 2048, n_routed_experts 256,
  //   num_experts_per_tok 8, first_k_dense_replace 3, num_hidden_layers 61, hence 58 MoE layers; weights in FP8);
  //   for the deployment see the DeepSeek-V3 technical report (arXiv 2412.19437) §3.4.2: decoding uses 320 GPUs, one expert per GPU.
  // Illustrative assumptions: the router picks 8 of the 256 experts uniformly at random; experts are split onto GPUs in contiguous ranges of expert index; a token sent to several experts on the same GPU is sent only once;
  //   each target GPU receives one FP8 copy of the token's hidden vector (7168 bytes) and returns one BF16 vector (14336 bytes).
  // The computation matches scripts/expert-parallel/ep_traffic.py.
  import { appear } from '../../lib/motion';
  const E = 256, K = 8, H = 7168, FF = 2048, LAYERS = 58;
  const EXPERT_PARAMS = 3 * H * FF;
  const stops = [1, 2, 4, 8, 16, 32, 64, 128, 256];
  let si = $state(5);
  let prevSi = $state(5);
  let dragging = $state(false);
  let token = $state(0);
  let G = $derived(stops[si]);
  const calc = (g: number) => {
    const m = E / g;
    let q = 1;                                   // probability that a given GPU holds none of the selected experts
    for (let j = 0; j < K; j++) q *= Math.max(0, E - m - j) / (E - j);
    const remote = (g - 1) * (1 - q);
    const kib = (remote * (H * 1 + H * 2)) / 1024; // FP8 out + BF16 back
    const gb = (m * LAYERS * EXPERT_PARAMS) / 1e9; // FP8: 1 byte per parameter
    return { m, remote, kib, gb };
  };
  let cur = $derived(calc(G));
  let prev = $derived(calc(stops[prevSi]));
  function setSi(v: number) { if (v === si) return; prevSi = si; si = v; }

  // The 8 experts chosen by an example token (fixed seed; the “换一个 token” (new token) button draws another set)
  function rng(s0: number) { let s = s0; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  let chosen = $derived.by(() => {
    const r = rng(2024 + 977 * token);
    const set = new Set<number>();
    while (set.size < K) set.add(Math.floor(r() * E));
    return [...set].sort((a, b) => a - b);
  });
  let hitGpus = $derived(new Set(chosen.map((e) => Math.floor(e / cur.m))));
  let exRemote = $derived(hitGpus.size);

  // canvas: 16 × 16 expert cells
  // Two drawings. Wide: notes left and right of the grid (640 units, shown at about 1×). Narrow, for phones: the grid
  // alone across the width with the notes above and below it (264 units, shown at about 1×); in the wide drawing the
  // notes shrank to about 5 px there. Positions below are relative to the grid's top-left corner (GX, GY).
  const CP = 16;
  type Geo = { cls: string; narrow: boolean; VW: number; VH: number; GX: number; GY: number };
  const WIDE: Geo = { cls: 'wide', narrow: false, VW: 640, VH: 8 + CP * CP + 4, GX: 190, GY: 8 };
  const NARROW: Geo = { cls: 'narrow', narrow: true, VW: 264, VH: 384, GX: 4, GY: 40 };
  const ex = (e: number) => (e % CP) * CP;
  const ey = (e: number) => Math.floor(e / CP) * CP;
  let blocks = $derived(Array.from({ length: G }, (_, g) => {
    const m = cur.m, s = g * m;
    if (m >= CP) return { g, x: 0, y: (s / CP) * CP, w: CP * CP, h: (m / CP) * CP };
    return { g, x: (s % CP) * CP, y: Math.floor(s / CP) * CP, w: m * CP, h: CP };
  }));
  const f1 = (x: number) => x.toFixed(1);
  const f2 = (x: number) => x.toFixed(2);
  let tooBig = $derived(cur.gb > 80);
</script>

{#snippet grid(g: Geo)}
  <svg viewBox="0 0 {g.VW} {g.VH}" class="grid {g.cls}" role="img" aria-label="256 个路由专家平均放在 {G} 张卡上，每卡 {cur.m} 个。例子 token 选中的 8 个专家落在 {exRemote} 张卡上">
    {#if g.narrow}
      <text x={g.GX} y="14" class="head">256 个路由专家，每格 1 个</text>
      <text x={g.GX} y="30" class="head">按索引从左到右、从上到下</text>
    {:else}
      <text x="4" y="22" class="head">256 个路由专家</text>
      <text x="4" y="38" class="head">每格 1 个，按索引</text>
      <text x="4" y="54" class="head">从左到右、从上到下</text>
    {/if}
    <!-- expert cells -->
    {#each Array(E) as _, e}
      <rect x={g.GX + ex(e) + 1.5} y={g.GY + ey(e) + 1.5} width={CP - 3} height={CP - 3} rx="2" class="exp" class:sel={chosen.includes(e)} />
    {/each}
    <!-- Each GPU's range: when the GPU count changes, the whole group cross-fades -->
    {#key G}
      <g in:appear={{ d: 2 }}>
        {#each blocks as b}
          <rect x={g.GX + b.x + 0.75} y={g.GY + b.y + 0.75} width={b.w - 1.5} height={b.h - 1.5} rx="3" class="gpu" class:hit={hitGpus.has(b.g)} />
        {/each}
      </g>
    {/key}
    {#if g.narrow}
      {@const ly = g.GY + CP * CP}
      <g class="note">
        <text x={g.GX} y={ly + 22} class="head ink">例子 token 选的 8 个专家，落在 {exRemote} 张卡上</text>
        <rect x={g.GX} y={ly + 32} width="11" height="11" rx="2" class="exp sel" />
        <text x={g.GX + 18} y={ly + 42} class="head">被选中的专家</text>
        <rect x={g.GX} y={ly + 52} width="11" height="11" rx="2" class="gpu hit" />
        <text x={g.GX + 18} y={ly + 62} class="head">要收到这个 token 的卡</text>
        <rect x={g.GX} y={ly + 72} width="11" height="11" rx="2" class="gpu" />
        <text x={g.GX + 18} y={ly + 82} class="head">用不到的卡</text>
      </g>
    {:else}
      <g class="note">
        <text x="468" y="22" class="head ink">例子 token 选的 8 个专家</text>
        <rect x="468" y="30" width="11" height="11" rx="2" class="exp sel" />
        <text x="486" y="40" class="head">被选中的专家</text>
        <rect x="468" y="50" width="11" height="11" rx="2" class="gpu hit" />
        <text x="486" y="60" class="head">要收到这个 token 的卡</text>
        <rect x="468" y="70" width="11" height="11" rx="2" class="gpu" />
        <text x="486" y="80" class="head">用不到的卡</text>
        <text x="468" y="106" class="head ink">这个例子落在 {exRemote} 张卡上</text>
      </g>
    {/if}
  </svg>
{/snippet}

<figure class="figure ep" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab" for="ep-g">卡数 <i>G</i></label>
        <div class="track-wrap">
          <input id="ep-g" type="range" min="0" max={stops.length - 1} step="1" value={si} aria-valuetext="{G} 张卡，每卡 {cur.m} 个专家"
            oninput={(e) => setSi(+e.currentTarget.value)}
            onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
          <div class="ticks" aria-hidden="true">
            {#each stops as v, k}<span class:on={k === si} style="left: {(k / (stops.length - 1)) * 100}%">{v}</span>{/each}
          </div>
        </div>
        <output class="num" for="ep-g">{G} 卡</output>
      </div>
    </div>

    {@render grid(WIDE)}
    {@render grid(NARROW)}
    <div class="swapbar"><button type="button" class="tab" onclick={() => token++}>换一个 token</button></div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{cur.m}<small>个专家/卡</small></span>
        <span class="k">每张卡放几个专家</span>
        <span class="k2">256 ÷ {G}。{prevSi === si ? '' : `上一档：${prev.m}`}</span>
      </div>
      <div class="stat">
        <span class="v num">{f1(cur.remote)}<small>张</small></span>
        <span class="k">每个 token 平均要发给几张别的卡</span>
        <span class="k2">路由均匀随机时的期望；这一层每个 token 共 {f1(cur.kib)} KiB 来回。{prevSi === si ? '' : `上一档：${f1(prev.remote)} 张`}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={tooBig}>{cur.gb < 10 ? f1(cur.gb) : cur.gb.toFixed(0)}<small>GB</small></span>
        <span class="k">每张卡的专家权重（FP8，58 层）</span>
        <span class="k2">{tooBig ? '超过一张 80 GB 的卡；' : ''}不含注意力权重和 KV cache。{prevSi === si ? '' : `上一档：${prev.gb < 10 ? f1(prev.gb) : prev.gb.toFixed(0)} GB`}</span>
      </div>
      <p class="state">
        {#if G === 1}
          256 个专家都在同一张卡上，不用通信。可是 58 层的专家权重共 654 GB（FP8），一张卡放不下。
        {:else if G === 256}
          每卡 1 个专家，每个 token 的 8 个专家落在 8 张不同的卡上。V3 解码还把共享专家当成一个必选的路由专家放在另外的卡上，所以每个 token 去 9 张。每卡的专家权重降到 2.6 GB。
        {:else if prevSi === si}
          现在是 {G} 张卡，每卡 {cur.m} 个专家、{cur.gb.toFixed(0)} GB 专家权重；每个 token 平均要发给 {f1(cur.remote)} 张别的卡。往左拖看卡少时权重放不放得下，往右拖看通信会不会跟着涨。
        {:else if G <= 8}
          卡数从 {stops[prevSi]} 变成 {G}：每卡的专家权重 {prev.gb < 10 ? f1(prev.gb) : prev.gb.toFixed(0)} → {cur.gb.toFixed(0)} GB，要发给的别的卡 {f1(prev.remote)} → {f1(cur.remote)} 张。卡少的时候两个数都在大幅变化。
        {:else}
          卡数从 {stops[prevSi]} 变成 {G}：每卡的专家权重 {prev.gb < 10 ? f1(prev.gb) : prev.gb.toFixed(0)} → {cur.gb < 10 ? f1(cur.gb) : cur.gb.toFixed(0)} GB，而要发给的别的卡只从 {f1(prev.remote)} 变成 {f1(cur.remote)} 张：已经快到上限 8（每个 token 只选 8 个专家），再加卡几乎不增加每个 token 的通信。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    示意：专家数、每个 token 选的专家数、隐藏维度、层数取自 DeepSeek-V3 的 config.json（256 个路由专家，每个 token 选 8 个；hidden_size 7168；61 层里前 3 层是稠密 FFN，58 个 MoE 层；每个专家 3 × 7168 × 2048 = 4404 万参数；权重 FP8，每个参数 1 字节）。假设路由器均匀随机选专家；一个 token 发到同一张卡只发一次，发出用 FP8（7 KiB，不计缩放因子），收回用 BF16（14 KiB），这是 V3 训练时的做法（技术报告 arXiv 2412.19437 §3.3.3）；DeepEP 也支持 FP8 分发。真实路由并不均匀，V3 还先挑 8 组里的 4 组专家（config 的 n_group、topk_group），训练和预填充时限制每个 token 最多去 4 个节点（§3.2.2）；这些都没画。共享专家、冗余专家不在图里。V3 解码实际部署在 320 张卡上：每卡一个专家，其中 64 张放冗余专家和共享专家（§3.4.2）。计算脚本：scripts/expert-parallel/ep_traffic.py。
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 4.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .track-wrap { position: relative; padding-bottom: 1.6rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; transition: color var(--dur-1) var(--ease-out); }
  .ticks span.on { color: var(--ink); }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; white-space: nowrap; }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }

  .grid { display: block; width: 100%; max-width: 44rem; margin: 0.4rem auto 0; height: auto; overflow: visible; }
  .grid.narrow { display: none; }
  @container (max-width: 40rem) {
    .grid.wide { display: none; }
    .grid.narrow { display: block; max-width: 18rem; margin-top: 0.8rem; }
  }
  .head { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); }
  .head.ink { fill: var(--ink); }
  .exp { fill: var(--fig-fill); stroke: none; transition: fill var(--dur-2) var(--ease-out), fill-opacity var(--dur-2) var(--ease-out); }
  .exp.sel { fill: var(--fig-ink); fill-opacity: 0.85; }
  .gpu { fill: none; stroke: var(--fig-soft); stroke-width: 1; stroke-opacity: 0.7; transition: fill var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out); }
  .gpu.hit { fill: var(--fig-ink); fill-opacity: 0.1; stroke: var(--fig-ink); stroke-opacity: 1; stroke-width: 1.5; }
  .swapbar { display: flex; justify-content: center; margin-top: 0.7rem; }
  .tab { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.7rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab:active { transform: scale(0.97); }

  .readout { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.78rem; font-weight: 600; margin-left: 0.3rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 3); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
