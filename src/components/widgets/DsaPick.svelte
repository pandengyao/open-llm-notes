<script lang="ts">
  // DSA: a query token faces 4096 preceding tokens; the indexer scores every one and only the top k get full attention.
  // Only one variable changes: k. Scores are illustrative (higher nearby, plus a few relevant stretches far away), not measured from a model.
  // Compute follows the measurement basis of scripts/dsa/dsa_cost.py (DeepSeek-V3.2, one layer, one generation step): main attention costs 139,264 multiply-adds per attended token,
  // and the indexer spends 8,256 per token to score it (64 heads × 128 dims + 64 head weights).
  const N = 4096, COLS = 128, ROWS = N / COLS;
  const ks = [256, 512, 1024, 2048, 4096];
  let ki = $state(3);
  let K = $derived(ks[ki]);
  let dragging = $state(false);
  // FIXED: the fixed part from absorption (128 heads × 128 × 512 × 2), paid with or without selection; counted on both sides, as in the script
  const MAIN = 139264, IDX = 8256, FIXED = 128 * 128 * 512 * 2;

  // Illustrative scores with a fixed seed: higher the closer to the current token, plus 4 distant stretches of "relevant content" with high scores
  function rng(s0: number) { let s = s0; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  const r = rng(20251229);
  const spans = [[310, 360], [1180, 1215], [2050, 2140], [3300, 3330]];
  const score = Array.from({ length: N }, (_, i) => {
    const near = Math.exp(-(N - 1 - i) / 300) * 2.2;
    const rel = spans.some(([a, b]) => i >= a && i < b) ? 1.6 : 0;
    return near + rel + r() * 1.1;
  });
  const order = score.map((_, i) => i).sort((a, b) => score[b] - score[a]);
  const rank = new Array<number>(N);
  order.forEach((i, j) => (rank[i] = j));

  let picked = $derived(Math.min(K, N));
  let inSpans = $derived(spans.reduce((a, [s, e]) => a + Array.from({ length: e - s }, (_, j) => s + j).filter((i) => rank[i] < K).length, 0));
  const spanTotal = spans.reduce((a, [s, e]) => a + e - s, 0);
  let farPicked = $derived(order.slice(0, K).filter((i) => i < N - 512).length);
  let cost = $derived((FIXED + K * MAIN + N * IDX) / (FIXED + N * MAIN));
  let idxShare = $derived((N * IDX) / (FIXED + K * MAIN + N * IDX));
  const CX = 5, CY = 7;
</script>

<figure class="figure dsa" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="dsa-k">挑几个 <i>k</i></label>
      <div class="track-wrap">
        <input id="dsa-k" type="range" min="0" max={ks.length - 1} step="1" bind:value={ki} aria-valuetext="挑 {K} 个"
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each ks as v, i}<span class:on={i === ki} style="left: {(i / (ks.length - 1)) * 100}%">{v}{#if v === 2048}<span class="note">（V3.2）</span>{:else if v === 4096}<span class="note">（全看）</span>{/if}</span>{/each}
        </div>
      </div>
      <output class="num" for="dsa-k">{K}</output>
    </div>

    <!-- The two end labels are HTML so they keep their size when the map shrinks to a phone's width (in the drawing they were about 3 px there) -->
    <div class="mapw">
      <span class="end">最早</span>
      <svg viewBox="0 0 {COLS * CX} {ROWS * CY}" class="map" role="img" aria-label="4096 个前文 token 里挑出分数最高的 {K} 个">
      {#each score as s, i}
        <rect x={(i % COLS) * CX + 0.5} y={Math.floor(i / COLS) * CY + 0.75} width={CX - 1} height={CY - 1.5}
          class="c" class:on={rank[i] < K} style="--s: {Math.min(1, s / 4)}" />
      {/each}
      </svg>
      <span class="end now">当前词 →</span>
    </div>
    <ul class="legend" aria-hidden="true">
      <li><span class="sw on"></span>选中：做完整注意力</li>
      <li><span class="sw"></span>跳过：只被索引器打过分（颜色浓淡 = 分数高低）</li>
      <li><span class="sw store"></span>不管选没选中，K、V 都在缓存里</li>
    </ul>

    <div class="readout">
      <div class="stat">
        <span class="v num">{picked}<small>/ 4096</small></span>
        <span class="k">做完整注意力的 token</span>
        <span class="k2">其中离当前词 512 个以外的 {farPicked} 个；远处 4 段相关内容挑中 {inSpans} / {spanTotal}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={cost > 1}>{Math.round(cost * 100)}<small>%</small></span>
        <span class="k">这一步的注意力计算，占不做选择时的</span>
        <span class="k2">索引器给 4096 个都打分，约占不做选择时的 6%，k 再小也省不掉</span>
      </div>
      <div class="stat">
        <span class="v num">4096</span>
        <span class="k">缓存里存着的 token</span>
        <span class="k2">下一个词要挑的可能是别的，所以一个也不能丢；还要另存索引用的 key</span>
      </div>
      <p class="state" class:bad={cost > 1}>
        {#if K === N}
          k 等于前文长度：全部 token 都选中，主注意力一点没少，还多了一遍索引器打分，计算是不做选择时的 {Math.round(cost * 100)}%。前文比 k 短时，DSA 只有开销。
        {:else if K <= 512}
          只挑 {K} 个：计算降到不做选择时的 {Math.round(cost * 100)}%，其中索引器占 {Math.round(idxShare * 100)}%，这部分不随 k 下降。挑得太少，远处相关的 {spanTotal} 个 token 只挑中 {inSpans} 个，打分稍有误差就会漏掉要找的内容。
        {:else}
          挑 {K} 个：主注意力只算这 {K} 个，计算是不做选择时的 {Math.round(cost * 100)}%。被跳过的 {N - K} 个 token 还在缓存里，下一个词可能就要挑它们。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    示意：4096 个格子是一个查询词的前文，从左上（最早）到右下（紧挨当前词）。分数是虚构的：近处偏高，远处放了 4 段相关内容，再加随机起伏；真实索引器的分数由训练学出。计算比例按 DeepSeek-V3.2 一层、生成一步的乘加次数（scripts/dsa/dsa_cost.py）：吸收后的主注意力每个 token 139,264 次，索引器每个 token 8,256 次，另加挑不挑都要算的吸收固定部分 16,777,216 次；没有折算索引器用 FP8 更便宜这一点。
  </figcaption>
</figure>

<style>
  .slider { max-width: 42rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 4rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  i { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }
  .ticks .note { position: static; transform: none; font-size: inherit; color: inherit; }
  /* Narrow figures: 2048 and 4096 sit about 60 px apart and both carry a note, so each note moves onto a
     second line under its number. */
  @container (max-width: 34rem) {
    .track-wrap { padding-bottom: 2.3rem; }
    .ticks span:not(.note) { text-align: center; }
    .ticks .note { display: block; }
  }

  .mapw { max-width: 40rem; margin: 1rem auto 0; }
  .map { display: block; width: 100%; height: auto; margin: 0.25rem 0; }
  .end { display: block; font-family: var(--font-ui); font-size: 0.72rem; line-height: 1.2; color: var(--fig-text); }
  .end.now { text-align: right; }
  .c { fill: color-mix(in srgb, var(--fig-ink) calc(6% + var(--s) * 22%), var(--surface)); transition: fill var(--dur-2) var(--ease-out); }
  .c.on { fill: color-mix(in srgb, var(--fig-ink) calc(55% + var(--s) * 40%), var(--surface)); }
  .dsa.dragging .c { transition-duration: 0ms; }

  .legend { list-style: none; margin: 0.6rem auto 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem 1.3rem; font-size: 0.76rem; color: var(--soft); }
  .legend li { display: inline-flex; align-items: center; gap: 0.4rem; }
  .sw { width: 11px; height: 11px; border-radius: 2px; background: color-mix(in srgb, var(--fig-ink) 15%, var(--surface)); }
  .sw.on { background: color-mix(in srgb, var(--fig-ink) 80%, var(--surface)); }
  .sw.store { background: none; border: 1.2px solid var(--fig-ink); background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--fig-ink) 55%, transparent) 0 1px, transparent 1px 3.5px); }

  .readout { max-width: 46rem; margin: 1.1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 3); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
</style>
