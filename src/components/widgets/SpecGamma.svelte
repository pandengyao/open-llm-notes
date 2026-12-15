<script lang="ts">
  // How many tokens the draft guesses at once (γ): the more it guesses, the more a round can yield, but later guesses are more likely to be rejected and the draft time is wasted.
  // Formulas: Leviathan et al. 2022 (arXiv 2211.17192), Eq. (1) and Theorem 3.8, assuming per-position acceptance is independent with the same mean α.
  //   tokens per round E = (1 − α^(γ+1)) / (1 − α)
  //   speedup = E / (γc + 1), where c = time of one draft run / time of one target-model run
  // c is fixed at 0.05 for illustration. The main text of §3.3 says c was always below 0.05 in the experiments, but Table 4 in Appendix A.3, estimated with a profiler, gives c as
  // 0.02 for T5-small, 0.04 for T5-base, 0.11 for T5-large; the two places use inconsistent measurement bases. α takes the three measured values from the paper's Table 3. Values match accept_demo.py.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { specGammaText } from '../../i18n/widgets/SpecGamma';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/SpecGamma.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = specGammaText(locale);
  const C = 0.05;
  const alphas = [
    { a: 0.53, label: '0.53', src: s.sources[0] },
    { a: 0.75, label: '0.75', src: s.sources[1] },
    { a: 0.88, label: '0.88', src: s.sources[2] },
  ];
  let ai = $state(1);
  let g = $state(4);
  let dragging = $state(false);
  let alpha = $derived(alphas[ai].a);
  const E = (a: number, gg: number) => (1 - a ** (gg + 1)) / (1 - a);
  const S = (a: number, gg: number) => E(a, gg) / (gg * C + 1);
  const gs = Array.from({ length: 12 }, (_, i) => i + 1);
  let speeds = $derived(gs.map((gg) => S(alpha, gg)));
  let best = $derived(speeds.indexOf(Math.max(...speeds)) + 1);
  let e = $derived(E(alpha, g));
  let wasted = $derived(g - (e - 1)); // average wasted draft tokens per round: γ guessed, E − 1 accepted on average
  const YMAX = 5;
</script>

<figure class="figure sg">
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab" for="sg-g">{s.gamma}</label>
        <input id="sg-g" type="range" min="1" max="12" step="1" bind:value={g}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)}
          onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)}
          onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <output class="num" for="sg-g">{g}</output>
      </div>
      <div class="sub">
        <span class="sub-label">{s.alpha}</span>
        {#each alphas as x, i}
          <button type="button" class="size-btn" aria-pressed={ai === i} onclick={() => (ai = i)}>{x.label}</button>
        {/each}
      </div>
      <p class="src">{s.measured(alphas[ai].src)}</p>
    </div>

    <div class="bars" class:dragging role="img" aria-label={s.barsLabel(g, speeds[g - 1].toFixed(2))}>
      {#each gs as gg, i}
        <div class="bcol">
          <div class="btrack">
            <div class="bar" class:on={gg === g} style="height: {(speeds[i] / YMAX) * 100}%"></div>
            <span class="bv num" class:on={gg === g} style="bottom: calc({(speeds[i] / YMAX) * 100}% + 2px)">{speeds[i].toFixed(1)}</span>
          </div>
          <span class="bx num" class:on={gg === g}>{gg}</span>
        </div>
      {/each}
    </div>
    <p class="axis-note">{s.axisNote}</p>

    <div class="readout">
      <div class="stat">
        <span class="v num">{s.stats.tokens.v(e.toFixed(2))}</span>
        <span class="k">{s.stats.tokens.k}</span>
        <span class="k2">{s.stats.tokens.k2(g + 1)}</span>
      </div>
      <div class="stat">
        <span class="v num">{s.stats.speed.v(speeds[g - 1].toFixed(2))}</span>
        <span class="k">{s.stats.speed.k}</span>
        <span class="k2">{s.stats.speed.k2(wasted.toFixed(1), best)}</span>
      </div>
      <p class="state">
        {#if g < best}
          {s.states.more(C)}
        {:else if g === best}
          {s.states.best(g + 1, g, (alpha ** g * 100).toFixed(0))}
        {:else}
          {s.states.over(g, g - 1, (alpha ** (g - 1) * 100).toFixed(0))}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption}
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto 1rem; display: flex; flex-direction: column; align-items: stretch; gap: 0.6rem; }
  .slider { display: grid; grid-template-columns: auto 1fr 2.5rem; align-items: center; gap: 1rem; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider input { width: 100%; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .sub { display: flex; align-items: center; justify-content: center; gap: 0.3rem; }
  .sub-label { font-size: 0.8rem; color: var(--soft); margin-right: 0.2rem; }
  .size-btn { font: inherit; font-size: 0.8rem; min-height: 30px; padding: 0 0.55rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; font-variant-numeric: tabular-nums; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .size-btn:active { transform: scale(0.97); }
  .size-btn:hover { color: var(--ink); background: var(--wash); }
  .size-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }
  .src { margin: 0; text-align: center; font-size: 0.74rem; color: var(--soft); min-height: 1.4em; }

  .bars { max-width: 36rem; margin: 0 auto; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 0.4rem; }
  .bcol { display: flex; flex-direction: column; align-items: center; gap: 0.2rem; }
  .btrack { position: relative; width: 70%; height: 9rem; border-bottom: 1px solid var(--line); }
  .bar { position: absolute; left: 0; right: 0; bottom: 0; border-radius: 3px 3px 0 0; background: color-mix(in srgb, var(--fig-ink) 28%, var(--surface)); transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .bar.on { background: var(--fig-ink); }
  .sg .dragging .bar { transition-duration: 0ms; }
  .bv { position: absolute; left: 50%; transform: translateX(-50%); white-space: nowrap; transition: bottom var(--dur-3) var(--ease-move), color var(--dur-1) var(--ease-out); }
  .sg .dragging .bv { transition-duration: 0ms; }
  .bv, .bx { font-size: 0.7rem; color: var(--soft); transition: color var(--dur-1) var(--ease-out); }
  .bv.on, .bx.on { color: var(--ink); }
  .axis-note { margin: 0.4rem 0 0; text-align: center; font-size: 0.72rem; color: var(--soft); }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
