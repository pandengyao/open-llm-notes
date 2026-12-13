<script lang="ts">
  // MQA: the more sequences generated at once, the thinner the weights are amortized; MHA's KV cache is one copy per sequence and can't be amortized.
  // The reader changes one variable: how many sequences are generated at once (b). MHA and MQA are shown in two rows, one above the other; everything else is fixed.
  // Sources and formulas: see scripts/mqa/mqa_batch.py:
  //   Llama-2-7B shapes (config.json: 32 layers, 32 heads × 128 dims, num_key_value_heads 32; weights 13,476,839,424 bytes, FP16), context 4096;
  //   the MQA variant only reduces K and V to 1 group, with weights treated as unchanged (Shazeer 2019 §4.1 adds the saved parameters to the FFN, keeping the total constant).
  //   H100 SXM: 3.35 TB/s, 989 TFLOPS dense BF16, 80 GB. Per-step time is estimated as max(bytes read / bandwidth, FLOPs / compute), an upper-bound estimate.
  const L = 32, H = 32, D = 128, N = 4096;
  const W = 13_476_839_424, P = W / 2;
  const BW = 3.35e12, PEAK = 989e12, MEM = 80e9;
  const bs = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512];
  const kv = (g: number) => 2 * L * g * D * N * 2;
  function run(b: number, g: number) {
    const bytes = W + b * kv(g);
    const t = Math.max(bytes / BW, (b * (2 * P + 4 * N * L * H * D)) / PEAK);
    return { bytes, per: bytes / b, tps: b / t, fits: bytes <= MEM };
  }
  const capMha = Math.floor((MEM - W) / kv(H));
  const bestMha = run(capMha, H);
  let bi = $state(3);
  let dragging = $state(false);
  let b = $derived(bs[bi]);
  let rows = $derived([
    { id: 'mha', name: 'MHA', sub: '32 个头各一组 K、V', g: H, ...run(b, H) },
    { id: 'mqa', name: 'MQA', sub: '32 个头共用一组', g: 1, ...run(b, 1) },
  ]);
  let mha = $derived(rows[0]);
  let mqa = $derived(rows[1]);

  // x-axis: 0 to 100 GB, linear; values beyond it are drawn at the edge with their real size written out
  const MAX = 100e9;
  const x = (v: number) => Math.min(v / MAX, 1) * 100;
  const gb = (v: number) => (v >= 100e9 ? Math.round(v / 1e9).toLocaleString('en-US') : (v / 1e9).toFixed(1));
  const gb2 = (v: number) => (v < 0.995e9 ? (v / 1e9).toFixed(3) : (v / 1e9).toFixed(2));
  const tps = (v: number) => Math.round(v).toLocaleString('en-US');
  // while dragging, the bars follow the pointer directly; clicking a tick or using the arrow keys slides to the new value (dur-3)
  function commit() { dragging = false; }
  function down() { dragging = true; }
</script>

<figure class="figure mb" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="mb-b">同时生成几条序列</label>
      <div class="track-wrap">
        <input id="mb-b" type="range" min="0" max={bs.length - 1} step="1" bind:value={bi} aria-valuetext="{b} 条"
          onpointerdown={down} onpointerup={commit} onkeydown={() => { if (!dragging) down(); }} onkeyup={commit} onblur={commit} onpointercancel={commit} onlostpointercapture={commit} />
        <div class="ticks" aria-hidden="true">
          {#each bs as v, i}<span class:on={i === bi} style="left: {(i / (bs.length - 1)) * 100}%">{v}</span>{/each}
        </div>
      </div>
      <output class="num" for="mb-b">{b}<small>条</small></output>
    </div>

    <div class="chart" role="img" aria-label="每一步要从显存读的字节：MHA {gb(mha.bytes)} GB，MQA {gb(mqa.bytes)} GB；显存 80 GB">
      <div class="axis-row" aria-hidden="true">
        <span></span>
        <span class="axis">
          {#each [0, 20, 40, 60, 80, 100] as v}<span style="left: {v}%">{v}</span>{/each}
          <span class="unit" style="left: 100%">GB</span>
        </span>
        <span></span>
      </div>
      {#each rows as r (r.id)}
        <div class="row">
          <span class="rl"><span class="rn">{r.name}</span><span class="rs">{r.sub}</span></span>
          <span class="lane">
            <i class="mem" style="left: 80%"></i>
            <span class="seg w" style="width: {x(W)}%"></span>
            <span class="seg c" class:over={!r.fits} style="left: {x(W)}%; width: {x(r.bytes) - x(W)}%"></span>
            {#if r.bytes > MAX}<span class="clip" aria-hidden="true"></span>{/if}
          </span>
          <span class="rv num" class:bad={!r.fits}>{gb(r.bytes)} GB</span>
        </div>
      {/each}
      <div class="legend" aria-hidden="true">
        <span><i class="sw w"></i>权重 13.5 GB，每一步读一次，{b} 条序列共用</span>
        <span><i class="sw c"></i>KV cache，每条序列各一份</span>
        <span><i class="sw m"></i>一张卡 80 GB</span>
      </div>
    </div>

    <div class="readout">
      {#each rows as r (r.id)}
        <div class="stat">
          <span class="v num" class:bad={!r.fits}>{r.fits ? tps(r.tps) : '放不下'}{#if r.fits}<small>token/s</small>{/if}</span>
          <span class="k">{r.name}：一张卡每秒最多生成多少 token</span>
          <span class="k2">{r.fits ? `每个 token 摊到读取 ${gb2(r.per)} GB` : `要 ${gb(r.bytes)} GB，最多放 ${capMha} 条`}；每条序列的缓存 {r.g === H ? '2 GiB' : '64 MiB'}</span>
        </div>
      {/each}
      <p class="state">
        {#if b <= 2}
          只生成 {b} 条时，每一步读的主要是权重，两种做法差不多：MHA 每个 token 摊到 {gb2(mha.per)} GB，MQA {gb2(mqa.per)} GB。往右拖，让更多序列分摊权重。
        {:else if mha.fits}
          {b} 条序列分摊 13.5 GB 的权重，可 MHA 的缓存每条各占 2 GiB，摊不掉：每个 token 摊到 {gb2(mha.per)} GB，条数再多也降不到 2.15 GB 以下。MQA 每条只占 64 MiB，摊到 {gb2(mqa.per)} GB。
        {:else}
          {b} 条序列的 MHA 缓存加上权重要 {gb(mha.bytes)} GB，一张卡放不下（最多 {capMha} 条，每秒约 {tps(bestMha.tps)} 个 token）。MQA 只要 {gb(mqa.bytes)} GB，每秒约 {tps(mqa.tps)} 个，是 MHA 放满时的 {(mqa.tps / bestMha.tps).toFixed(1)} 倍。
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    按形状算的估算，不是实测。模型取 Llama-2-7B 的形状（32 层，32 个头 × 128 维，权重 13.48 GB），每条序列都在 4096 个 token 的位置，缓存按 16 位算；MQA 版只把 K、V 改成 1 组，权重按不变算（Shazeer 2019 把省下的参数加进了 FFN，总参数不变）。每一步要把权重和所有序列的缓存从显存读一遍，时间取“读完的时间”和“算完的时间”中较大的一个，按 H100 SXM 的 3.35 TB/s 和 989 TFLOPS 算，不算激活、通信和内核开销；实际速度会更低。脚本 scripts/mqa/mqa_batch.py。
  </figcaption>
</figure>

<style>
  .slider { max-width: 38rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 4.2rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.88rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .slider output small { font-size: 0.78rem; font-weight: 500; color: var(--soft); margin-left: 0.15rem; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .chart { max-width: 46rem; margin: 1rem auto 0; }
  .axis-row, .row { display: grid; grid-template-columns: 9.5rem 1fr 5.5rem; gap: 0.9rem; }
  .axis-row { height: 1.2rem; }
  .axis { position: relative; }
  .axis span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .axis span.unit { transform: translateX(0.9rem); }
  .row { align-items: center; min-height: 3rem; }
  .rl { display: flex; flex-direction: column; line-height: 1.3; }
  .rn { font-size: 0.95rem; font-weight: 650; color: var(--ink); }
  .rs { font-size: 0.72rem; color: var(--soft); }
  .lane { position: relative; height: 1.6rem; background: var(--fig-fill); border-radius: 3px; overflow: hidden; }
  .mem { position: absolute; top: 0; bottom: 0; border-left: 1.5px dashed var(--fig-soft); z-index: 2; }
  .seg { position: absolute; top: 0; bottom: 0; left: 0; transition: width var(--dur-3) var(--ease-move), left var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .seg.w { background: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); }
  .seg.c { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--c-key) 70%, var(--surface)) 0 3px, color-mix(in srgb, var(--c-value) 45%, var(--surface)) 3px 6px); }
  .seg.c.over { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .mb.dragging .seg { transition-duration: 0ms; }
  .clip { position: absolute; right: 0; top: 0; bottom: 0; width: 10px; background: linear-gradient(90deg, transparent, var(--surface)); z-index: 1; }
  .rv { font-size: 0.86rem; color: var(--text); text-align: right; }
  .rv.bad { color: var(--c-bad-ink); }
  .legend { display: flex; flex-wrap: wrap; gap: 0.4rem 1.2rem; justify-content: center; margin-top: 0.6rem; font-size: 0.72rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { display: inline-block; width: 0.9rem; height: 0.6rem; border-radius: 2px; }
  .sw.w { background: color-mix(in srgb, var(--fig-ink) 55%, var(--surface)); }
  .sw.c { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--c-key) 70%, var(--surface)) 0 3px, color-mix(in srgb, var(--c-value) 45%, var(--surface)) 3px 6px); }
  .sw.m { width: 0; height: 0.8rem; border-left: 1.5px dashed var(--fig-soft); border-radius: 0; }

  .readout { max-width: 46rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.85rem; font-weight: 600; margin-left: 0.3rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  /* Narrow figures: the fixed label and value columns would leave the bars no width, so each row label
     moves above its bar. The slider's narrow layout is the shared rule in global.css. */
  @container (max-width: 34rem) {
    .axis-row, .row { grid-template-columns: minmax(0, 1fr) 4.6rem; column-gap: 0.6rem; row-gap: 0.25rem; }
    .axis-row > span:first-child { display: none; }
    .rl { grid-column: 1 / -1; flex-direction: row; align-items: baseline; gap: 0.5rem; }
    .row { min-height: 0; margin-top: 0.5rem; }
  }
</style>
