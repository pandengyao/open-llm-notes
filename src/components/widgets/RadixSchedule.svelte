<script lang="ts">
  // The same request queue in a different execution order: how much the cache hit rate differs. Values match scripts/radix-attention/schedule_demo.py (illustrative).
  // 8 requests: 4 ask about document A and 4 about document B, arriving alternately; each = 3000 document tokens + 50 question tokens.
  // The cache holds 4000 tokens, room for only one document; LRU evicts the least recently used leaf first.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { radixScheduleText } from '../../i18n/widgets/RadixSchedule';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/RadixSchedule.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = radixScheduleText(locale);
  const DOC = 3000, Q = 50;
  const arrive = ['A1', 'B1', 'A2', 'B2', 'A3', 'B3', 'A4', 'B4'];
  const plans = {
    fcfs: { label: s.plans.fcfs, order: arrive, hits: [0, 0, 0, 0, 0, 0, 0, 0] },
    prefix: { label: s.plans.prefix, order: ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'], hits: [0, DOC, DOC, DOC, 0, DOC, DOC, DOC] },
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
    <div class="controls" role="radiogroup" aria-label={s.plansLabel}>
      {#each Object.entries(plans) as [k, p]}
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === k} onclick={() => (mode = k as K)}>{p.label}</button>
      {/each}
    </div>

    <div class="lane-label">{s.arrive}</div>
    <div class="lane arrive">
      {#each arrive as r}<span class="req" class:b={r[0] === 'B'}>{r}</span>{/each}
    </div>

    <div class="lane-label">{s.run}</div>
    <div class="lane run" role="img" aria-label={s.runLabel([...plan.order], fmt(hit))}>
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
      <span><i class="sw sw-a"></i>{s.legend.a}</span>
      <span><i class="sw sw-b"></i>{s.legend.b}</span>
      <span><i class="sw sw-hit"></i>{s.legend.hit}</span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={hit === 0}>{(hit / total * 100).toFixed(1)}%</span>
        <span class="k">{s.stats.rate.k}</span>
        <span class="k2">{s.stats.rate.k2}</span>
      </div>
      <div class="stat">
        <span class="v num">{fmt(total - hit)}</span>
        <span class="k">{s.stats.prefill.k}</span>
        <span class="k2">{s.stats.prefill.k2(fmt(total))}</span>
      </div>
      <p class="state">
        {#if mode === 'fcfs'}
          {s.states.fcfs}
        {:else}
          {s.states.prefix}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption[0]}<code>scripts/radix-attention/schedule_demo.py</code>{s.caption[1]}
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
