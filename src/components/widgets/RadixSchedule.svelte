<script lang="ts">
  // The same request queue in a different execution order: how much the cache hit rate differs. Values match scripts/radix-attention/schedule_demo.py (illustrative).
  // 8 requests: 4 ask about document A and 4 about document B, arriving alternately; each = 3000 document tokens + 50 question tokens.
  // The cache holds 4000 tokens, room for only one document; LRU evicts the least recently used leaf first.
  const DOC = 3000, Q = 50;
  const arrive = ['A1', 'B1', 'A2', 'B2', 'A3', 'B3', 'A4', 'B4'];
  const plans = {
    fcfs: { label: '先来先服务', order: arrive, hits: [0, 0, 0, 0, 0, 0, 0, 0] },
    prefix: { label: '命中前缀最长的先做', order: ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'], hits: [0, DOC, DOC, DOC, 0, DOC, DOC, DOC] },
  } as const;
  type K = keyof typeof plans;
  let mode: K = $state('fcfs');
  let plan = $derived(plans[mode]);
  const total = arrive.length * (DOC + Q);
  let hit = $derived(plan.hits.reduce((a, b) => a + b, 0));
  const fmt = (x: number) => x.toLocaleString('en-US');
  // Each request's position in the execution order: when the order changes, the same request slides to its new position
  let slot = $derived(Object.fromEntries(plan.order.map((r, i) => [r, i])));
</script>

<figure class="figure rs">
  <div class="figure-body">
    <div class="controls" role="radiogroup" aria-label="排队的请求按什么顺序执行">
      {#each Object.entries(plans) as [k, p]}
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === k} onclick={() => (mode = k as K)}>{p.label}</button>
      {/each}
    </div>

    <div class="lane-label">到达顺序</div>
    <div class="lane arrive">
      {#each arrive as r}<span class="req" class:b={r[0] === 'B'}>{r}</span>{/each}
    </div>

    <div class="lane-label">执行顺序（每格下面是这条请求命中的 token）</div>
    <div class="lane run" role="img" aria-label="执行顺序 {plan.order.join('、')}，命中 {fmt(hit)} 个 token">
      {#each arrive as r}
        {@const i = slot[r]}
        {@const h = plan.hits[i]}
        <div class="cell" style="transform: translateX(calc({i} * (100% + 6px)))">
          <span class="req" class:b={r[0] === 'B'} class:hit={h > 0}>{r}</span>
          <span class="h num">{h ? fmt(h) : '0'}</span>
        </div>
      {/each}
    </div>
    <div class="legend" aria-hidden="true">
      <span><i class="sw sw-a"></i>问文档 A</span>
      <span><i class="sw sw-b"></i>问文档 B</span>
      <span><i class="sw sw-hit"></i>文档的缓存还在，直接用</span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={hit === 0}>{(hit / total * 100).toFixed(1)}%</span>
        <span class="k">缓存命中率</span>
        <span class="k2">命中的提示 token ÷ 全部提示 token（SGLang 论文 §3 的定义）</span>
      </div>
      <div class="stat">
        <span class="v num">{fmt(total - hit)}</span>
        <span class="k">要预填充的 token</span>
        <span class="k2">8 条请求一共 {fmt(total)} 个；每份文档至少要算一次</span>
      </div>
      <p class="state">
        {#if mode === 'fcfs'}
          A、B 交替执行，缓存只放得下一份文档：每来一条，上一份文档刚被淘汰，一次也没命中。树和淘汰规则都没问题，问题出在顺序上。
        {:else}
          同一队请求，先把问 A 的 4 条做完再做 B：每份文档只算一次，后面 3 条都命中。这就是 SGLang 的排序规则，按树的深度优先顺序走。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    示意数据：文档 3000 个 token、问题 50 个、缓存空间 4000 个 token 都是示意值，一次只跑一条请求。真实调度按批次进行，规则相同：每次从队列里挑命中前缀最长的请求（SGLang 论文 §3 与附录算法 1）。计算见 <code>scripts/radix-attention/schedule_demo.py</code>。
  </figcaption>
</figure>

<style>
  .controls { display: flex; justify-content: center; gap: 0.4rem; margin-bottom: 1.2rem; flex-wrap: wrap; }
  .lane-label { max-width: 40rem; margin: 0 auto 0.35rem; font-size: 0.76rem; color: var(--soft); }
  .lane { max-width: 40rem; margin: 0 auto 0.9rem; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px; }
  .run { position: relative; grid-template-columns: 1fr; height: 3.4rem; }
  /* Every request in the execution row sits in the first cell and is moved to its position via translateX; it slides there when the order changes */
  .cell { position: absolute; left: 0; top: 0; width: calc((100% - 7 * 6px) / 8); display: flex; flex-direction: column; align-items: stretch; gap: 0.25rem; transition: transform var(--dur-3) var(--ease-move); }
  .req { display: flex; align-items: center; justify-content: center; height: 1.9rem; border-radius: 4px; font-size: 0.8rem; font-variant-numeric: tabular-nums; border: 1.25px solid var(--fig-ink); color: var(--ink); background: var(--surface); transition: background var(--dur-2) var(--ease-out); }
  .req.b { border-style: dashed; }
  .req.hit { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--fig-ink) 22%, var(--surface)) 0 1.5px, var(--surface) 1.5px 5px); }
  .h { text-align: center; font-size: 0.72rem; color: var(--soft); }
  .legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.1rem; font-size: 0.74rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { width: 0.9rem; height: 0.7rem; border-radius: 2px; display: inline-block; border: 1.25px solid var(--fig-ink); }
  .sw-b { border-style: dashed; }
  .sw-hit { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--fig-ink) 25%, var(--surface)) 0 1.5px, var(--surface) 1.5px 4px); }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
