<script lang="ts">
  // What k and v each control in attention: 4 words, with the current word's q held fixed.
  // Each slider changes one thing: rotate the k of “书店” (bookstore; how it gets found), or change its v (what it hands back when selected).
  // What the reader sees: rotating k changes the weights (and, through them, the output); changing v changes only the output and leaves the weights untouched.
  // All data is illustrative: d = 2, q = (2, 0), every k has length 2; v is a scalar. Score = q·k / √d.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { experimentReset } from '../../lib/experiment-reset';
  import { attnRolesText } from '../../i18n/widgets/AttnRoles';
  import Rich from '../common/Rich.svelte';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/AttnRoles.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = attnRolesText(locale);
  const D = 2;
  const Q = [2, 0];
  const words = s.words;
  const kDeg0 = [100, -150, 30, -50];      // Direction of each word's k (degrees). The first word starts far from q
  const vVal0 = [2, 9, 5, 7];              // each word's v
  const J = 0;                             // the word being controlled: the first one
  let deg = $state(kDeg0[J]);
  let vJ = $state(vVal0[J]);
  let dragging = $state(false);
  let last: 'k' | 'v' | '' = $state('');

  const rad = (a: number) => (a * Math.PI) / 180;
  let kdeg = $derived(kDeg0.map((a, i) => (i === J ? deg : a)));
  let vv = $derived(vVal0.map((a, i) => (i === J ? vJ : a)));
  let scores = $derived(kdeg.map((a) => (Q[0] * 2 * Math.cos(rad(a)) + Q[1] * 2 * Math.sin(rad(a))) / Math.sqrt(D)));
  function softmax(s: number[]) { const m = Math.max(...s); const e = s.map((x) => Math.exp(x - m)); const t = e.reduce((a, b) => a + b, 0); return e.map((x) => x / t); }
  let w = $derived(softmax(scores));
  let out = $derived(w.reduce((a, p, i) => a + p * vv[i], 0));
  // initial state (baseline for showing "what changed")
  const s0 = kDeg0.map((a) => (Q[0] * 2 * Math.cos(rad(a)) + Q[1] * 2 * Math.sin(rad(a))) / Math.sqrt(D));
  const w0 = softmax(s0);
  const out0 = w0.reduce((a, p, i) => a + p * vVal0[i], 0);
  // Ratios among the other three words: unaffected by the k of “书店” (in softmax, the ratio of two words' weights depends only on their own scores)
  let othersRatio = $derived(w[2] / w[3]);

  const pct = (x: number) => (x * 100).toFixed(1);
  const f1 = (x: number) => x.toFixed(1);
  const dir = (a: number) => ({ x: 90 + 62 * Math.cos(rad(a)), y: 90 - 62 * Math.sin(rad(a)) });
  // The movable label has its own outer orbit. Even coincident directions
  // must leave two distinct labels, without moving the vectors themselves.
  const lab = (a: number, radius: number) => ({ x: 90 + radius * Math.cos(rad(a)), y: 90 - radius * Math.sin(rad(a)) });
  const degLabel = (a: number) => `${Math.round(a)}°`;
  function reset() { deg = kDeg0[J]; vJ = vVal0[J]; last = ''; }
  let changed = $derived(deg !== kDeg0[J] || vJ !== vVal0[J]);
</script>

<figure use:experimentReset={reset} class="figure roles" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab lk" for="ar-k"><Rich parts={s.kSlider} /></label>
        <input id="ar-k" type="range" min="-180" max="180" step="1" bind:value={deg} aria-valuetext="{degLabel(deg)}"
          oninput={() => (last = 'k')}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <output class="num" for="ar-k">{degLabel(deg)}</output>
      </div>
      <div class="slider">
        <label class="lab lv" for="ar-v"><Rich parts={s.vSlider} /></label>
        <input id="ar-v" type="range" min="0" max="10" step="0.5" bind:value={vJ} aria-valuetext="{vJ}"
          oninput={() => (last = 'v')}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <output class="num" for="ar-v">{f1(vJ)}</output>
      </div>
    </div>

    <div class="board">
      <svg viewBox="-44 -44 268 268" class="circle" role="img" aria-label={s.aria(degLabel(deg))}>
        <defs>
          <marker id="ar-head-q" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 z" class="mq" /></marker>
          <marker id="ar-head-k" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 z" class="mk" /></marker>
        </defs>
        <circle cx="90" cy="90" r="62" class="ring" />
        <line x1="90" y1="90" x2="152" y2="90" class="qline" marker-end="url(#ar-head-q)" />
        <text x="157" y="94" class="qtxt">q</text>
        {#each words as _, i}
          {@const p = dir(kdeg[i])}
          {@const l = lab(kdeg[i], i === J ? 114 : 80)}
          <line x1="90" y1="90" x2={p.x} y2={p.y} class="kline" class:ctl={i === J} style="--op: {i === J ? 1 : 0.55}" marker-end="url(#ar-head-k)" />
          <text x={l.x} y={l.y + 4} class="ktxt" class:ctl={i === J} text-anchor="middle">{words[i]}</text>
        {/each}
      </svg>

      <div class="table" role="table" aria-label={s.tableLabel}>
        <div class="row head" role="row"><span></span><span class="h">{s.weightHead}</span><span class="h">v</span></div>
        {#each words as wd, i}
          <div class="row" class:ctl={i === J} role="row">
            <span class="wd">{wd}</span>
            <span class="cell"><span class="trk"><span class="bar" style="width: {w[i] * 100}%"></span></span><span class="num pc">{pct(w[i])}%</span></span>
            <span class="cell"><span class="trk"><span class="bar vb" style="width: {(vv[i] / 10) * 100}%"></span></span><span class="num pc">{f1(vv[i])}</span></span>
          </div>
        {/each}
        <div class="row sum" role="row">
          <span class="wd"><Rich parts={s.output} /></span>
          <span class="cell eq"><Rich parts={s.outputSum} /></span>
          <span class="cell"><span class="num big">{f1(out)}</span></span>
        </div>
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{pct(w[J])}<small>%</small></span>
        <span class="k">{s.stats.weight.k}</span>
        <span class="k2">{s.stats.weight.k2(pct(w0[J]))}</span>
      </div>
      <div class="stat">
        <span class="v num">{f1(out)}</span>
        <span class="k"><Rich parts={s.stats.output.k} /></span>
        <span class="k2">{s.stats.output.k2(f1(out0))}</span>
      </div>
      <p class="state" aria-live="polite" aria-atomic="true">
        {#if !changed}
          <Rich parts={s.states.start} />
        {:else if last === 'k'}
          <Rich parts={s.states.k(pct(w[J]), othersRatio.toFixed(2))} />
        {:else}
          <Rich parts={s.states.v} />
        {/if}
      </p>
      <button type="button" class="chip-btn reset" class:off={!changed} tabindex={changed ? 0 : -1} aria-hidden={!changed} onclick={reset}>{s.reset}</button>
    </div>
  </div>

  <figcaption class="caption">
    <Rich parts={s.caption} />
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto; display: flex; flex-direction: column; gap: 0.2rem; }
  .slider { display: grid; grid-template-columns: 15rem 1fr 3.2rem; align-items: center; gap: 1rem; }
  .lab { font-size: 0.86rem; color: var(--soft); line-height: 1.4; }
  #ar-k { --slider-color: var(--c-key); }
  #ar-v { --slider-color: var(--c-value); }
  .lab.lk { color: var(--c-key-ink); }
  .lab.lv { color: var(--c-value-ink); }
  .slider output { font-size: 1.05rem; font-weight: 650; color: var(--ink); text-align: right; }
  figure :global(i) { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }

  .board { display: grid; grid-template-columns: 15rem minmax(0, 1fr); gap: 1rem; align-items: center; max-width: 44rem; margin: 1.25rem auto 0; }
  .circle { width: 100%; height: auto; display: block; overflow: visible; }
  .ring { fill: none; stroke: var(--fig-line); stroke-width: 1; stroke-dasharray: 2 3; }
  .qline { stroke: var(--c-query); stroke-width: 2.2; }
  .mq { fill: var(--c-query); }
  .mk { fill: var(--c-key); }
  .qtxt { fill: var(--c-query); font-family: 'KaTeX_Math', serif; font-style: italic; font-size: 15px; }
  .kline { stroke: var(--c-key); stroke-width: 1.6; opacity: var(--op); transition: opacity var(--dur-2) var(--ease-out); }
  .kline.ctl { stroke-width: 2.4; }
  .ktxt { font-family: var(--font-serif); font-size: 14px; fill: var(--fig-text); }
  .ktxt.ctl { fill: var(--c-key-ink); }

  .table { display: flex; flex-direction: column; gap: 0.35rem; }
  .row { display: grid; grid-template-columns: 3.6rem 1fr 7.5rem; gap: 0.9rem; align-items: center; min-height: 1.9rem; }
  .row.head { min-height: 0; }
  .row .h { font-size: 0.72rem; color: var(--soft); }
  .wd { font-family: var(--font-serif); font-size: 1rem; color: var(--ink); }
  .cell { display: flex; align-items: center; gap: 0.5rem; min-width: 0; }
  .trk { flex: 1; height: 0.8rem; background: var(--fig-fill); border-radius: 3px; overflow: hidden; }
  .bar { display: block; height: 100%; background: var(--c-attention); border-radius: 3px; transition: width var(--dur-3) var(--ease-move); }
  .bar.vb { background: var(--c-value); opacity: 0.8; }
  .roles.dragging .bar { transition-duration: 0ms; }
  .pc { font-size: 0.8rem; color: var(--text); min-width: 2.9rem; text-align: right; }
  .row.ctl .wd { color: var(--c-key-ink); }
  .row.sum { margin-top: 0.3rem; padding-top: 0.5rem; border-top: 1px solid var(--line); }
  .row.sum .eq { color: var(--soft); font-size: 0.82rem; }
  .big { font-size: 1.3rem; font-weight: 700; color: var(--ink); }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: 1fr 1fr auto; column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: 1.1em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .reset { align-self: start; justify-self: end; grid-column: 3; grid-row: 1; transition: opacity var(--dur-1) var(--ease-out); }
  .reset.off { opacity: 0; pointer-events: none; }
  /* The standalone widget gallery does not supply a header reset. */
  :global([data-experiment]) .reset { display: none; }
  :global([data-experiment]) .readout { grid-template-columns: repeat(2, minmax(0,1fr)); }
  @container (max-width: 39rem) {
    .board { grid-template-columns: minmax(0, 1fr); gap: 0.75rem; }
    .circle { max-width: 15rem; margin-inline: auto; }
    .row { grid-template-columns: 3rem minmax(0, 1fr) minmax(0, 1fr); gap: 0.55rem; }
    .pc { min-width: 2.35rem; }
  }
</style>
