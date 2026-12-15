<script lang="ts">
  import DiagramWindow from '../common/DiagramWindow.svelte';
  import { experimentReset } from '../../lib/experiment-reset';
  // PD disaggregation: 8 GPUs fixed; drag "how many do prefill, how many do decode" and see how many requests the system can take overall (while meeting the latency targets).
  // Only one variable changes: the number of prefill GPUs a; decode GPUs = 8 − a.
  // Source: Zhong et al. 2024 (DistServe, arXiv 2401.09670) §1 and Fig. 1: a 13B model, input 512, output 64, A100 80GB,
  //   90% SLO attainment; a single GPU does 5.6 rps prefill-only, 10 rps decode-only, and 1.6 rps with prefill and decode colocated on the same GPU (vLLM).
  // Illustrative assumptions: each phase's throughput scales linearly with GPU count; the link between the two phases is fast enough. These three numbers hold only for the model, lengths and latency targets of Fig. 1; change any of them and they differ.
  // KV size: Kwon et al. 2023 (arXiv 2309.06180) §3: OPT-13B's KV per token is 2 × 5120 × 40 × 2 bytes = 819,200 bytes.
  // The computation matches scripts/pd-disaggregation/pd_model.py.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { pdSplitText } from '../../i18n/widgets/PdSplit';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/PdSplit.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = pdSplitText(locale);
  const N = 8, PRE = 5.6, DEC = 10, COLO = 1.6;
  const KV_REQ = 819200 * 512;          // KV of one 512-token request, in bytes
  let a = $state(5);
  let prevA = $state(5);
  let dragging = $state(false);
  let d = $derived(N - a);
  const calc = (aa: number) => { const cp = aa * PRE, cd = (N - aa) * DEC; const g = Math.min(cp, cd); return { cp, cd, g, gbps: (g * KV_REQ * 8) / 1e9 }; };
  let cur = $derived(calc(a));
  let prev = $derived(calc(prevA));
  const colo = N * COLO;
  function setA(v: number) { if (v === a) return; prevA = a; a = v; }
  const f1 = (x: number) => x.toFixed(1);
  const best = (() => { let b = 1; for (let k = 1; k < N; k++) if (calc(k).g > calc(b).g) b = k; return b; })();

  const SC = 6.2, BX = 96, BY = [76, 110, 144];
  let bottleneck = $derived(cur.cp < cur.cd ? 'pre' : cur.cp > cur.cd ? 'dec' : 'both');

  function restoreDefaults() {
    a = 5;
    prevA = 5;
    dragging = false;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure pd" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab" for="pd-a">{s.prefillGpus}</label>
        <div class="track-wrap">
          <input id="pd-a" type="range" min="1" max={N - 1} step="1" value={a} aria-valuetext={s.splitValue(a, d)}
            oninput={(e) => setA(+e.currentTarget.value)}
            onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
          <div class="ticks" aria-hidden="true">
            {#each Array(N - 1) as _, k}<span class:on={k + 1 === a} style="left: {(k / (N - 2)) * 100}%">{k + 1}</span>{/each}
          </div>
        </div>
        <output class="num" for="pd-a">{a} : {d}</output>
      </div>
    </div>

    <DiagramWindow label={s.windowLabel}>
      <svg viewBox="0 0 640 186" class="bars" role="img" aria-label={s.barsLabel(N, a, d, f1(cur.cp), f1(cur.cd), f1(cur.g), f1(colo))}>
        {#each Array(N) as _, k}
          <rect x={BX + k * 62} y="8" width="54" height="34" rx="4" class="gpu" class:pre={k < a} class:dec={k >= a} />
          <text x={BX + k * 62 + 27} y="30" class="gl" class:pre={k < a}>{k < a ? s.role.pre : s.role.dec}</text>
        {/each}
        <text x="4" y="30" class="head">{s.gpus(N)}</text>

        <text x="4" y={BY[0] + 15} class="head">{s.rows.pre}</text>
        <text x="4" y={BY[1] + 15} class="head">{s.rows.dec}</text>
        <text x="4" y={BY[2] + 15} class="head ink">{s.rows.total}</text>
        <rect x={BX} y={BY[0]} height="22" rx="3" class="bar" class:lim={bottleneck !== 'dec'} style="width: {cur.cp * SC}px" />
        <rect x={BX} y={BY[1]} height="22" rx="3" class="bar" class:lim={bottleneck !== 'pre'} style="width: {cur.cd * SC}px" />
        <rect x={BX} y={BY[2]} height="22" rx="3" class="bar total" style="width: {cur.g * SC}px" />
        <text y={BY[0] + 15} class="val" style="transform: translateX({BX + cur.cp * SC + 6}px)">{f1(cur.cp)} rps</text>
        <text y={BY[1] + 15} class="val" style="transform: translateX({BX + cur.cd * SC + 6}px)">{f1(cur.cd)} rps</text>
        <text y={BY[2] + 15} class="val ink" style="transform: translateX({BX + cur.g * SC + 6}px)">{f1(cur.g)} rps</text>
        <!-- reference line for colocated deployment -->
        <line x1={BX + colo * SC} y1={BY[0] - 6} x2={BX + colo * SC} y2={BY[2] + 28} class="ref" />
        <text x={BX + colo * SC + 5} y={BY[2] + 40} class="head">{s.colo(N, f1(colo))}</text>
      </svg>
    </DiagramWindow>

    <div class="readout">
      <div class="stat">
        <span class="v num">{f1(cur.g)}<small>rps</small></span>
        <span class="k">{s.stats.rps.k}</span>
        <span class="k2">{s.stats.rps.k2(prevA === a ? null : f1(prev.g), f1(colo), (cur.g / colo).toFixed(2))}</span>
      </div>
      <div class="stat">
        <span class="v num">{(cur.g / N).toFixed(2)}<small>{s.stats.perGpu.unit}</small></span>
        <span class="k">{s.stats.perGpu.k}</span>
        <span class="k2">{s.stats.perGpu.k2(COLO)}</span>
      </div>
      <div class="stat">
        <span class="v num">{cur.gbps.toFixed(0)}<small>Gbps</small></span>
        <span class="k">{s.stats.link.k}</span>
        <span class="k2">{s.stats.link.k2}</span>
      </div>
      <p class="state">
        {#if bottleneck === 'pre'}
          {s.states.pre(a, f1(cur.cp), d, f1(cur.cd), f1(cur.cd - cur.g), a < best)}
        {:else if bottleneck === 'dec'}
          {s.states.dec(d, f1(cur.cd), a, f1(cur.cp), f1(cur.cp - cur.g), a > best)}
        {:else}
          {s.states.even}
        {/if}
        {a === best ? s.states.best(a, d) : cur.g < colo ? s.states.worse(f1(colo)) : ''}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .controls { max-width: 34rem; margin: 0 auto; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 4.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .track-wrap { position: relative; padding-bottom: 1.6rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; transition: color var(--dur-1) var(--ease-out); }
  .ticks span.on { color: var(--ink); }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; white-space: nowrap; }

  .bars { display: block; width: 100%; max-width: 44rem; margin: 0.4rem auto 0; height: auto; overflow: visible; }
  .head { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); }
  .head.ink { fill: var(--ink); }
  .gpu { stroke-width: 1.2; transition: fill var(--dur-2) var(--ease-out), fill-opacity var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out); }
  .gpu.pre { fill: var(--fig-ink); fill-opacity: 0.78; stroke: var(--fig-ink); }
  .gpu.dec { fill: var(--surface); stroke: var(--fig-soft); stroke-dasharray: 3 2; }
  .gl { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); text-anchor: middle; transition: fill var(--dur-2) var(--ease-out); }
  .gl.pre { fill: var(--surface); }
  .bar { fill: var(--fig-ink); fill-opacity: 0.2; stroke: none; transition: width var(--dur-3) var(--ease-move), fill-opacity var(--dur-2) var(--ease-out); }
  .bar.lim { fill-opacity: 0.55; }
  .bar.total { fill-opacity: 0.85; }
  .val { font-family: var(--font-ui); font-size: 12px; fill: var(--fig-text); transition: transform var(--dur-3) var(--ease-move); font-variant-numeric: tabular-nums; }
  .val.ink { fill: var(--ink); }
  .ref { stroke: var(--fig-ink); stroke-width: 1.2; stroke-dasharray: 3 3; }
  .pd.dragging .bar, .pd.dragging .val { transition-duration: 0ms; }

  .readout { max-width: 46rem; margin: 1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 3); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
