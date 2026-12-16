<script lang="ts">
  // Compare TRL group baselines on a fixed four-response trace. Vary only D.
  import type { Locale } from '../../i18n';
  import { groupScaleText } from '../../i18n/widgets/GroupScale';
  import { groupScale, lastScores } from '../../lib/group-scale';
  import { experimentReset } from '../../lib/experiment-reset';

  interface Props { locale?: Locale; caption?: string }
  let { locale = 'zh', caption }: Props = $props();
  const s = groupScaleText(locale);
  let selected = $state(0);
  const versions = ['v0.23.1', 'v1.20.0'];
  const groups = $derived(versions.map((_, i) => groupScale(lastScores[selected], i === 1)));
  const format = (v: number) => v.toFixed(4).replace('-', '−');
  function reset() { selected = 0; }
</script>

<figure class="figure group-scale" use:experimentReset={reset}>
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label={s.choose}>
      <span>{s.choose}</span>
      {#each lastScores as score, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={selected === i} tabindex={selected === i ? 0 : -1} onclick={() => selected = i}>{s.option(score)}</button>
      {/each}
    </div>
    <div class="output" aria-live="polite" aria-atomic="true">
      <div class="panels">
        {#each groups as group, j}
          <section data-version={versions[j]}>
            <strong>TRL {versions[j]}</strong>
            <span class="stats">{s.stats(group.n, (+group.mean.toFixed(3)).toString())}</span>
            {#each group.advantages as v, i}
              <div class="line" class:focus={i===1}>
                <span aria-hidden="true">{'ABCD'[i]}</span>
                <svg viewBox="0 0 150 14" preserveAspectRatio="none" aria-hidden="true">
                  <rect x={75+Math.min(v,0)*50} width={Math.abs(v)*50} y="2" height="10" rx="1" fill={v<0?'var(--c-negative)':'var(--c-positive)'} />
                  <path d="M75 0V14" stroke="var(--fig-soft)" vector-effect="non-scaling-stroke" />
                </svg>
                <span class="num" aria-hidden="true">{format(v)}</span>
                <span class="sr-only">{s.readout(i, format(v))}</span>
              </div>
            {/each}
          </section>
        {/each}
      </div>
      <p>{s.explains[selected]}</p>
    </div>
  </div>
  {#if caption}<figcaption class="caption">{caption}</figcaption>{/if}
</figure>

<style>
  .pick, .panels { display: flex; gap: var(--space-2); flex-wrap: wrap; }
  .pick { align-items: center; font-size: var(--t-ui); }
  /* Do not paint an intermediate sign or selection while the numbers are already final. */
  .pick button, .line rect { transition: none !important; }
  .pick span { margin-right: .5em; }
  .panels { margin-block: var(--space-5); gap: var(--space-5) var(--space-8); }
  section { flex: 1 1 15rem; min-width: 0; }
  .stats { display: block; font-size: var(--t-caption); margin: .25rem 0 .7rem; color: var(--soft); }
  .line { display: grid; grid-template-columns: 1rem minmax(0,1fr) 4.4rem; align-items: center; gap: .4rem; padding: .25rem; font: 500 var(--t-ui)/1.5 var(--font-code); }
  .focus { background: var(--accent-wash); color: var(--ink); }
  svg { width: 100%; height: 1rem; }
  .num { text-align: right; }
  p { font-size: var(--t-ui); line-height: 1.7; margin: 0; color: var(--text); }
  @container (max-width: 24rem) { .pick span { width: 100%; } }
</style>
