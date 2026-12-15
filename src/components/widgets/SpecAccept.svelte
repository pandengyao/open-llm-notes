<script lang="ts">
  // At a single position, three ways to handle a draft token and the output distribution each produces.
  // p (target model) and q (draft) are hand-written illustrative distributions; values match scripts/speculative-decoding/accept_demo.py.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { specAcceptText } from '../../i18n/widgets/SpecAccept';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/SpecAccept.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = specAcceptText(locale);
  const words = s.words;
  const p = [0.45, 0.25, 0.15, 0.1, 0.05];
  const q = [0.7, 0.1, 0.05, 0.1, 0.05];
  const mins = p.map((a, i) => Math.min(a, q[i]));
  const alpha = mins.reduce((a, b) => a + b, 0);
  const resRaw = p.map((a, i) => Math.max(0, a - q[i]));
  const z = resRaw.reduce((a, b) => a + b, 0);
  const res = resRaw.map((r) => r / z);
  const pq = p.reduce((a, x, i) => a + x * q[i], 0);

  type Way = { id: string; label: string; kept: number[]; redraw: number[]; accept: number; note: string };
  const ways: Way[] = [
    { id: 'raw', label: s.ways.raw.label, kept: q, redraw: [0, 0, 0, 0, 0], accept: 1,
      note: s.ways.raw.note },
    { id: 'match', label: s.ways.match.label, kept: p.map((a, i) => a * q[i]), redraw: p.map((a, i) => a * (1 - q[i])), accept: pq,
      note: s.ways.match.note },
    { id: 'spec', label: s.ways.spec.label, kept: mins, redraw: res.map((r) => (1 - alpha) * r), accept: alpha,
      note: s.ways.spec.note },
  ];
  let wi = $state(2);
  let way = $derived(ways[wi]);
  let out = $derived(way.kept.map((k, i) => k + way.redraw[i]));
  let dev = $derived(Math.max(...out.map((o, i) => Math.abs(o - p[i]))));
  const MAX = 0.75;
  const h = (x: number) => (x / MAX) * 100;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
</script>

<figure class="figure sa">
  <div class="figure-body">
    <div class="controls" role="radiogroup" aria-label={s.waysLabel}>
      {#each ways as w, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={wi === i} onclick={() => (wi = i)}>{w.label}</button>
      {/each}
    </div>

    <div class="cols" role="img" aria-label={s.colsLabel(words.map((w, i) => `${w} ${pct(out[i])}`))}>
      {#each words as wd, i}
        <div class="col">
          <div class="plot">
            <div class="stack" class:bad={Math.abs(out[i] - p[i]) > 0.005}>
              <div class="seg redraw" style="height: {h(way.redraw[i])}%"></div>
              <div class="seg kept" style="height: {h(way.kept[i])}%"></div>
            </div>
            <div class="mark p" style="bottom: {h(p[i])}%" title={s.target(pct(p[i]))}></div>
            <div class="mark q" style="bottom: {h(q[i])}%" title={s.draft(pct(q[i]))}></div>
          </div>
          <span class="word">{wd}</span>
          <span class="nums num">{s.pair(pct(p[i]), pct(q[i]))}</span>
          <span class="outv num" class:badt={Math.abs(out[i] - p[i]) > 0.005}>{s.out(pct(out[i]))}</span>
        </div>
      {/each}
    </div>
    <div class="legend" aria-hidden="true">
      <span><i class="sw sw-kept"></i>{s.legend.kept}</span>
      <span><i class="sw sw-redraw"></i>{s.legend.redraw}</span>
      <span><i class="ln ln-p"></i>{s.legend.p}</span>
      <span><i class="ln ln-q"></i>{s.legend.q}</span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{pct(way.accept)}</span>
        <span class="k">{s.stats.accept.k}</span>
        <span class="k2">{s.stats.accept.k2}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={dev > 0.005}>{s.stats.dev.v(dev > 0.005 ? Math.round(dev * 100) : null)}</span>
        <span class="k">{s.stats.dev.k}</span>
        <span class="k2">{s.stats.dev.k2}</span>
      </div>
      <p class="state">{way.note}</p>
    </div>
  </div>
  <figcaption class="caption">
    {s.caption[0]}<code>scripts/speculative-decoding/accept_demo.py</code>{s.caption[1]}
  </figcaption>
</figure>

<style>
  .controls { display: flex; justify-content: center; gap: 0.4rem; flex-wrap: wrap; margin-bottom: 1.3rem; }
  .cols { max-width: 36rem; margin: 0 auto; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 1rem; }
  .col { display: flex; flex-direction: column; align-items: center; gap: 0.15rem; }
  .plot { position: relative; width: 100%; height: 11rem; border-bottom: 1px solid var(--line); }
  .stack { position: absolute; left: 22%; right: 22%; bottom: 0; top: 0; display: flex; flex-direction: column; justify-content: flex-end; }
  .seg { width: 100%; transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .seg.kept { background: var(--fig-ink); border-radius: 0; }
  .seg.redraw { background: color-mix(in srgb, var(--fig-ink) 32%, var(--surface)); border-radius: 3px 3px 0 0; }
  .stack.bad .seg.kept { background: color-mix(in srgb, var(--c-bad) 55%, var(--surface)); }
  .mark { position: absolute; left: 8%; right: 8%; height: 0; transform: translateY(50%); }
  .mark.p { border-top: 2px solid var(--fig-ink); }
  .mark.q { border-top: 1.5px dashed var(--fig-soft); }
  .word { font-size: 0.9rem; color: var(--ink); margin-top: 0.35rem; }
  .nums { font-size: 0.68rem; color: var(--soft); white-space: nowrap; }
  .outv { font-size: 0.74rem; color: var(--ink); transition: color var(--dur-2) var(--ease-out); }
  .outv.badt { color: var(--c-bad-ink); }
  .legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.1rem; margin-top: 0.9rem; font-size: 0.74rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { width: 0.8rem; height: 0.8rem; border-radius: 2px; display: inline-block; }
  .sw-kept { background: var(--fig-ink); }
  .sw-redraw { background: color-mix(in srgb, var(--fig-ink) 32%, var(--surface)); }
  .ln { width: 1rem; height: 0; display: inline-block; }
  .ln-p { border-top: 2px solid var(--fig-ink); }
  .ln-q { border-top: 1.5px dashed var(--fig-soft); }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 28rem) {
    .cols { gap: var(--space-2); }
    .nums { white-space: normal; }
  }
</style>
