<script lang="ts">
  // Softmax weights must sum to 1: when nothing is relevant, where does the leftover weight go? Three approaches side by side:
  //   plain softmax: weight can only go to real tokens;
  //   add a sink (gpt-oss style: one learnable scalar per head that enters the softmax denominator and has no value): weight can go to the sink, so the weights on real tokens sum to less than 1;
  //   output gate (Qwen3-Next style: softmax unchanged, output then multiplied by a gate between 0 and 1): the weight allocation is unchanged, the output is scaled down.
  // The reader changes one variable: "is any token relevant to the current one" (the score of the most relevant token). The other scores, v, the sink value, and the gate's form are all illustrative, not numbers from a model.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { sinkExitText } from '../../i18n/widgets/SinkExit';
  import Rich from '../common/Rich.svelte';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/SinkExit.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = sinkExitText(locale);
  const words = s.words;
  const base = [0.3, -0.2, 0.1, 0, -0.3, 0.2];          // scores of the other tokens (illustrative)
  const JR = 3;                                         // the most relevant token (the fourth word)
  const vv = [3, 5, 4, 6, 2, 5];                        // each token's v (illustrative; one number stands in for a vector)
  const SINK = 3;                                       // learnable sink score (illustrative)
  type Mode = 'plain' | 'sink' | 'gate';
  let mode: Mode = $state('plain');
  let r = $state(0);
  let dragging = $state(false);
  let note = $state('');

  let scores = $derived(base.map((x, i) => (i === JR ? x + r : x)));
  let withSink = $derived(mode === 'sink');
  let probsAll = $derived.by(() => {
    const s = withSink ? [...scores, SINK] : scores;
    const m = Math.max(...s);
    const e = s.map((x) => Math.exp(x - m));
    const t = e.reduce((a, b) => a + b, 0);
    return e.map((x) => x / t);
  });
  let w = $derived(probsAll.slice(0, words.length));
  let sinkW = $derived(withSink ? probsAll[words.length] : 0);
  let sumW = $derived(w.reduce((a, b) => a + b, 0));
  // Gate: illustrative; the less there is to retrieve, the smaller the gate. In a real model the gate is computed from the current token's vector, one per dimension.
  let gate = $derived(mode === 'gate' ? 1 / (1 + Math.exp(-(r - 2.5))) : 1);
  let o = $derived(w.reduce((a, p, i) => a + p * vv[i], 0) * gate);
  const o0 = (() => { const e = base.map((x) => Math.exp(x)); const t = e.reduce((a, b) => a + b, 0); return e.reduce((a, x, i) => a + (x / t) * vv[i], 0); })();
  const pct = (x: number) => (x * 100).toFixed(1);
  let top = $derived(w.indexOf(Math.max(...w)));
  const modes: { id: Mode; label: string }[] = [
    { id: 'plain', label: s.modes.plain },
    { id: 'sink', label: s.modes.sink },
    { id: 'gate', label: s.modes.gate },
  ];
  function setMode(m: Mode) { if (m !== mode) note = 'mode'; mode = m; }
</script>

<figure class="figure se" class:dragging>
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label={s.modesLabel}>
      {#each modes as m}
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === m.id} onclick={() => setMode(m.id)}>{m.label}</button>
      {/each}
    </div>

    <div class="slider">
      <label class="lab" for="se-r">{s.relevance}</label>
      <div class="track-wrap">
        <input id="se-r" type="range" min="0" max="8" step="0.5" bind:value={r} aria-valuetext={s.relevanceValue(r)}
          oninput={() => (note = 'r')}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true"><span style="left: 0%">{s.relevanceEnds[0]}</span><span style="left: 100%">{s.relevanceEnds[1]}</span></div>
      </div>
      <output class="num" for="se-r">+{r.toFixed(1)}</output>
    </div>

    <div class="chart" role="img" aria-label={s.aria(withSink)}>
      {#each words as wd, i}
        <div class="col">
          <div class="track">
            <span class="pct num" class:peak={i === top} style="bottom: calc({Math.max(w[i] * 100, 0.8)}% + 6px)">{pct(w[i])}%</span>
            <div class="bar" class:peak={i === top} style="height: {Math.max(w[i] * 100, 0.8)}%"></div>
          </div>
          <span class="word">{wd}</span>
          <span class="vtag num">v = {vv[i]}</span>
        </div>
      {/each}
      <div class="col sinkcol" class:off={!withSink} aria-hidden={!withSink}>
        <div class="track">
          <span class="pct num" style="bottom: calc({Math.max(sinkW * 100, 0.8)}% + 6px)">{pct(sinkW)}%</span>
          <div class="bar sinkbar" style="height: {Math.max(sinkW * 100, 0.8)}%"></div>
        </div>
        <span class="word">sink</span>
        <span class="vtag">{s.noV}</span>
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{pct(sumW)}<small>%</small></span>
        <span class="k">{s.stats.sum.k}</span>
        <span class="k2">{s.stats.sum.k2(withSink, pct(sinkW))}</span>
      </div>
      <div class="stat">
        <span class="v num">{o.toFixed(1)}</span>
        <span class="k"><Rich parts={s.stats.output.k(mode === 'gate')} /></span>
        <span class="k2">{s.stats.output.k2(mode === 'gate', gate.toFixed(2), o0.toFixed(1))}</span>
      </div>
      <p class="state">
        {#if mode === 'plain'}
          {s.states.plain(r, words[top])}
        {:else if mode === 'sink'}
          {s.states.sink(r, pct(sinkW), o0.toFixed(1), o.toFixed(1))}
        {:else}
          {s.states.gate(r, gate.toFixed(2))}
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    <Rich parts={s.caption(SINK)} />
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  figure :global(i) { font-family: 'KaTeX_Math', serif; font-size: 1.08em; }
  .slider { max-width: 38rem; margin: 0.8rem auto 0; display: grid; grid-template-columns: auto 1fr 3.2rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.86rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.1rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; font-size: 0.7rem; color: var(--soft); white-space: nowrap; }
  .ticks span:first-child { transform: none; }
  .ticks span:last-child { transform: translateX(-100%); }

  .chart { display: grid; grid-template-columns: repeat(7, 1fr); gap: 0.9rem; max-width: 44rem; margin: 0.4rem auto 0; }
  .col { display: flex; flex-direction: column; align-items: center; min-width: 0; }
  .track { position: relative; width: 100%; height: 10rem; display: flex; align-items: flex-end; margin-top: 1.3rem; }
  .pct { position: absolute; left: 0; right: 0; text-align: center; font-size: 0.78rem; color: var(--soft); transition: bottom var(--dur-3) var(--ease-move), color var(--dur-2) var(--ease-out); }
  .pct.peak { color: var(--ink); }
  .bar { width: 100%; background: color-mix(in srgb, var(--fig-ink) 22%, var(--surface)); border-radius: 6px 6px 2px 2px; transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .bar.peak { background: var(--fig-ink); }
  :global([data-theme='dark']) .bar.peak { background: color-mix(in srgb, var(--fig-ink) 78%, var(--surface)); }
  .se.dragging .bar, .se.dragging .pct { transition-duration: 0ms; }
  .bar.sinkbar { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--fig-ink) 40%, var(--surface)) 0 3px, var(--surface) 3px 6px); box-shadow: inset 0 0 0 1px var(--fig-soft); }
  .sinkcol { transition: opacity var(--dur-2) var(--ease-out); }
  .sinkcol.off { opacity: 0; pointer-events: none; }
  .word { font-family: var(--font-serif); font-size: 1rem; color: var(--ink); margin-top: 0.7rem; white-space: nowrap; }
  .vtag { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
