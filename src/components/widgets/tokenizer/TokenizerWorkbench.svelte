<script lang="ts">
  import { mapLayout } from './map-layout';
  import { onMount, tick } from 'svelte';
  import { bytes, formatBytes, lesson, pieceTone, showResult, presets, presetResult, type Result } from './tutorial';
  import type { Locale } from '../../../i18n';
  import { tokenizerText } from '../../../i18n/tokenizer';
  import { t } from '../../../i18n';
  import { overflow } from '../../../lib/scroll-state';
  import ScrollHint from '../../common/ScrollHint.svelte';

  let { locale = 'zh' }: { locale?: Locale } = $props();
  const s = tokenizerText(locale).workbench;

  let text = $state($lesson.result.input);
  let ready = $state(false);
  let composing = false;
  let revision = 0;
  let worker: Worker | undefined;
  let status = $state('');
  let pending = $state(false);
  let detail: HTMLDetailsElement;
  let ruler: HTMLDivElement;
  let chart: HTMLDivElement;
  let chartWidth = $state(0);
  let hovered = $state(-1);
  const encoder = new TextEncoder();
  const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(locale, { granularity: 'grapheme' }) : null;
  // Token text with the space marker split out, so ␣ can be drawn lighter than the letters
  const segs = (text: string) => text.split(/(␣)/).filter(Boolean);
  // A token whose bytes are not complete UTF-8 is shown as hex; it gets the monospace byte style
  const strict = new TextDecoder('utf-8', { fatal: true });
  const isRaw = (hex: string) => {
    try { strict.decode(Uint8Array.from(hex.match(/../g) ?? [], b => parseInt(b, 16))); return false; }
    catch { return true; }
  };
  const result = $derived($lesson.result);
  const token = $derived(result.tokens[$lesson.selected]);
  const highlighted = $derived(result.tokens[hovered] ?? token);
  const octets = $derived(Array.from(encoder.encode(result.sample.text), b => b.toString(16).toUpperCase().padStart(2, '0')));
  const extent = $derived(octets.length);
  let units = $derived.by(() => {
    let start = 0;
    const text = result.sample.text;
    const segments = graphemes ? Array.from(graphemes.segment(text), item => item.segment) : Array.from(text);
    return segments.map(char => {
      const end = start + encoder.encode(char).length;
      const unit = { text: char, start, end };
      start = end;
      return unit;
    });
  });

  const map = $derived(mapLayout(units, result.tokens, Math.max(0, chartWidth - 6)));

  onMount(() => {
    ready = true;
    let appliedRevision = $lesson.revision;
    const unsubscribe = lesson.subscribe(state => {
      if (state.revision === appliedRevision) return;
      appliedRevision = state.revision;
      revision++;
      text = state.result.input;
      pending = false;
      status = '';
      hovered = -1;
      if (chart) chart.scrollLeft = 0;
      if (detail) detail.open = false;
    });
    return () => { unsubscribe(); worker?.terminate(); };
  });

  function inputChanged() {
    revision++;
    pending = false;
    status = s.editing;
  }
  function run(input: string) {
    revision++;
    text = input;
    if (bytes(input) > 128) {
      pending = false;
      status = s.tooLong;
      return;
    }
    const preset = presetResult(input);
    if (preset) { showResult(preset); return; }

    pending = true;
    status = s.running;
    try {
      if (!worker) {
        worker = new Worker(new URL('./tokenizer.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({data}) => {
          if (data.revision !== revision) return;
          if (data.result) showResult(data.result);
          else failed();
        };
        worker.onerror = failed;
      }
      worker.postMessage({ input, revision });
    } catch { failed(); }
  }
  function failed() {
    worker?.terminate();
    worker = undefined;
    if (pending) status = s.failed;
    pending = false;
  }
  async function pick(index: number) {
    lesson.update(old => ({ ...old, selected: index }));
    detail.open = true;
    await tick();
    const first = ruler?.querySelector<HTMLElement>('.byte.active');
    if (first) ruler.scrollLeft = first.offsetLeft;
  }

  function display(char: string) {
    return char === ' ' ? '␣' : char === '\n' ? '↵\n' : char === '\t' ? '⇥' : char;
  }
</script>

<section id="tokenizer-workbench" aria-label={s.region}>
  <form onsubmit={event => { event.preventDefault(); if (!composing) run(text); }}>
    <div class="form-meta">
      <label for="tokenizer-input">{s.input}</label>
      <small class="feedback" class:quiet={!status} role="status">{status || ($lesson.revision ? s.tokens(result.tokens.length) : '')}</small>
    </div>
    <div class="input-row">
      <input id="tokenizer-input" type="text" bind:value={text} spellcheck="false" autocomplete="off"
        disabled={!ready} oninput={inputChanged} oncompositionstart={() => composing=true}
        oncompositionend={() => composing=false} onkeydown={event => {
          if (event.key === 'Enter' && (event.isComposing || composing)) event.preventDefault();
        }} />
      <button class="submit" type="submit" disabled={!ready}>{s.submit} <span aria-hidden="true">→</span></button>
    </div>
  </form>
  <div class="presets scroll-fade" role="group" aria-label={s.presets} use:overflow>
    {#each presets as preset, i}
      <button type="button" aria-pressed={result.input===preset.input} aria-label={s.presetLabels[i]+' · '+preset.input}
        disabled={!ready} onclick={() => run(preset.input)}>{s.presetLabels[i]}</button>
    {/each}
  </div>
  <ScrollHint text={t(locale).article.presetHint} />
  <div class="readout" aria-busy={pending}>
    <div class="result-heading">
      <h2><strong>{units.length}</strong> {s.charsUnit(units.length)} <span aria-hidden="true">→</span> <strong>{result.tokens.length}</strong> {s.tokensUnit(result.tokens.length)}</h2>
      <small>{s.model}</small>
    </div>
    {#if extent}
      <div class="map-scroll" bind:this={chart} bind:clientWidth={chartWidth} role="region" aria-label={s.mapRegion} use:overflow={{ focusable: true }}>
        <div class="map" class:dense={units.length>18} style:--columns={map.columns} style:min-width={map.minimum+'px'}>
          <div class="original" aria-label={s.original}>
            {#each units as u}<span style:grid-column={'span '+(u.end-u.start)} class:active={highlighted && u.start < highlighted.end && u.end > highlighted.start}>{display(u.text)}</span>{/each}
          </div>
          <svg class="threads" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
            {#each map.links as link}<path d={link.d} class:lit={highlighted===result.tokens[link.index]} />{/each}
          </svg>
          <div class="token-result" role="group" aria-label={s.pick}>
            {#each result.tokens as part,i}
              {@const boundary = i>0 && part.segment!==result.tokens[i-1].segment}
              <button type="button" aria-pressed={i===$lesson.selected} disabled={!ready} onclick={() => pick(i)}
                onpointerenter={e => { if (e.pointerType==='mouse') hovered=i; }} onpointerleave={() => hovered=-1}
                class:cut={boundary} class:raw={isRaw(part.hex)} aria-label={s.tokenLabel(part.text, part.id, boundary)}
                style:grid-column={'span '+(part.end-part.start)} style:--tone={pieceTone(result.tokens,i)}>
                <b>{#each segs(part.text) as piece}{#if piece === '␣'}<span class="ws">␣</span>{:else}{piece}{/if}{/each}</b><code>{part.id}</code>
              </button>
            {/each}
          </div>
        </div>
      </div>
      <div class="legend"><span>{s.legendTokens}</span>{#if chartWidth && map.minimum>chartWidth-6}<span>{s.legendScroll}</span>{/if}<span>{result.sample.segments.length>1 ? s.legendBoundary : s.legendPick}</span></div>
    {:else}<p class="intro">{s.empty}</p>{/if}
    {#if result.input!==result.sample.text}<small class="normalized">{s.normalized}</small>{/if}
    {#if result.input==='Hello, 世界! 👋'}
      <button class="related" type="button" disabled={!ready} onclick={() => run('👋')}>{s.related}</button>
    {/if}
    <details class="inspect" bind:this={detail} data-instant>
      <summary>{s.details}</summary>
      <p class="unit-note">{graphemes ? s.unitGraphemes : s.unitCodePoints}{s.unitAlign}</p>
      {#if token}
        <dl>
          <div><dt>{s.tokenId}</dt><dd>{token.id}</dd></div>
          <div><dt>{s.byteRange}</dt><dd>[{token.start}, {token.end})</dd></div>
          <div><dt>{s.byteList}</dt><dd>{formatBytes(token.hex)}</dd></div>
        </dl>
        <div class="byte-ruler" bind:this={ruler} role="region" aria-label={s.ruler} use:overflow={{ focusable: true }}>
          {#each octets as octet, i}
            <span class="byte" class:active={i>=token.start && i<token.end}>{octet}</span>
          {/each}
        </div>
      {:else}<p class="intro">{s.pickHint}</p>{/if}
    </details>
  </div>
  <noscript>
    <p>{s.noscript}</p>
    <dl>
      {#each presets as preset}
        <div><dt>{preset.input}</dt><dd>{presetResult(preset.input)?.tokens.map(t => t.text).join(' ｜ ')}</dd></div>
      {/each}
    </dl>
  </noscript>
</section>

<style>
  /* Padding: originally defined in widgets/bpe/bpe.css (deleted on 12-03); after that, the input box and readout sat flush against the card's left and right edges */
  /* Same outer spacing as the static figures: it is a figure that happens to take input */
  section { --tk-pad: clamp(1rem, 2.7vw, 2rem); margin-block:var(--space-6) var(--space-12); background:var(--surface); min-width:0; color:var(--ink); font:.9rem/1.5 var(--font-ui);
    border:1px solid var(--line); border-radius:var(--r-lg); overflow:hidden; position:relative; }
  form,.presets,.readout { padding-inline:var(--tk-pad); }
  form { padding-top:var(--tk-pad); }
  label,.legend,small,dt { font:.8125rem/1.5 var(--font-ui); color:var(--text); }
  .form-meta { display:flex; justify-content:space-between; align-items:baseline; gap:.75rem; margin-bottom:.38rem; }
  label { flex:none; }
  .input-row { display:flex; gap:.5rem; align-items:center; border-bottom:1px solid var(--rule); padding-bottom:.6rem; }
  .input-row:focus-within { border-color:var(--accent); }
  input { min-width:0; flex:1; border:0; background:transparent; color:inherit; min-height:44px;
    font:550 clamp(1.15rem,2.4vw,1.65rem)/1.4 var(--font-ui); }
  button { color:var(--ink); min-height:44px; min-width:44px; cursor:pointer; border:0; background:transparent; font:inherit; }
  button:disabled { cursor:default; }
  .submit { border-radius:var(--r-sm); padding:0 1rem; color:var(--on-accent); background:var(--accent); font-weight:600; }
  .submit span { margin-inline-start:.4rem; }
  .presets { display:flex; align-items:center; gap:.2rem; overflow-x:auto; overscroll-behavior-inline:contain; scrollbar-width:thin; padding-block:.35rem; }
  /* On narrow screens the row scrolls; the shared hint under it (and the right-edge fade) says there are more presets */
  .presets + :global(.scroll-hint) { margin:-.15rem 0 .45rem; padding-inline:var(--tk-pad); }
  .presets button { flex:none; padding:0 .66rem; position:relative; isolation:isolate; color:var(--soft); font-size:.8rem; }
  .presets button::before { content:''; position:absolute; inset:7px 0; border-radius:5rem; z-index:-1; }
  .presets button[aria-pressed=true] { color:var(--accent); }
  .presets button[aria-pressed=true]::before { background:var(--accent-wash); }
  .readout { background:var(--diagram-bg); border-top:1px solid var(--line); padding-block:clamp(1rem,2.4vw,1.7rem) clamp(.9rem,2vw,1.4rem); }
  .result-heading,.legend { display:flex; align-items:baseline; justify-content:space-between; gap:.5rem; }
  h2 { margin:0; font:500 clamp(.86rem,1.5vw,1.05rem)/1.4 var(--font-ui); }
  h2 strong { font:600 clamp(1.7rem,3vw,2.4rem)/1 var(--font-display); font-variant-numeric:tabular-nums; }
  h2 span { color:var(--fig-soft); padding-inline:.2rem; }
  .result-heading small { white-space:nowrap; font-family:var(--font-code); }
  .map-scroll { overflow:auto; scrollbar-width:thin; overscroll-behavior-inline:contain; padding:4px 3px 5px; margin-block:.85rem .4rem; }
  .map { width:100%; }
  .original,.token-result { display:grid; grid-template-columns:var(--columns); }
  .original span { text-align:center; white-space:pre-wrap; overflow-wrap:anywhere; margin-inline:2px; padding:.4rem 0;
    border-bottom:1px solid var(--fig-line); font:550 clamp(1.3rem,2.4vw,1.85rem)/1.35 var(--font-serif); }
  .dense .original span { font-size:1.13rem; }
  .original .active { border-color:var(--ink); background:var(--fig-fill); }
  .threads { display:block; width:100%; height:26px; overflow:visible; }
  .threads path { fill:none; stroke:color-mix(in srgb,var(--fig-soft) 62%,var(--surface)); stroke-width:1.35; vector-effect:non-scaling-stroke; }
  .threads .lit { stroke:var(--fig-ink); stroke-width:2; }
  .token-result button { position:relative; margin-inline:3px; padding:.55rem .15rem; display:grid; align-content:center; justify-items:center;
    background:color-mix(in srgb,var(--tone) 11%,var(--surface)); border:1px solid color-mix(in srgb,var(--tone) 43%,var(--surface)); border-radius:var(--r-sm); }
  .token-result b { font:600 clamp(1.05rem,2vw,1.5rem)/1.3 var(--font-ui); overflow-wrap:anywhere; white-space:pre-wrap; }
  .token-result code { margin-top:.22rem; padding:0; background:none; font:.75rem/1.35 var(--font-code); color:var(--fig-text); font-variant-numeric:tabular-nums; }
  /* Same conventions as the figures above: ␣ lighter than the letters, incomplete UTF-8 as monospace hex */
  .ws { color:var(--fig-soft); font-weight:400; }
  .raw b { font-family:var(--font-code); font-size:clamp(.85rem,1.5vw,1.05rem); font-weight:500; color:var(--fig-text); }
  .token-result button[aria-pressed=true] { outline:2px solid var(--fig-ink); outline-offset:-2px; }
  .cut::before { content:''; position:absolute; inset-block:-4px; left:-5px; border-left:1.5px dashed var(--fig-ink); }
  .legend { flex-wrap:wrap; gap:0 .75rem; }
  .inspect { margin-top:.55rem; border-top:1px solid var(--line); }
  summary { display:list-item; min-height:44px; line-height:44px; width:fit-content; color:var(--accent); font-size:.81rem; cursor:pointer; }
  .unit-note { margin:0 0 .55rem; font-size:.8125rem; line-height:1.6; color:var(--soft); }
  .related { padding:0 .6rem; color:var(--accent); text-decoration:underline; text-underline-offset:.17rem; }
  .byte-ruler { position:relative; display:flex; gap:.15rem; overflow-x:auto; overscroll-behavior-inline:contain; scrollbar-width:thin; padding:2px 2px .7rem; }
  .byte { flex:none; white-space:nowrap; border-bottom:2px solid var(--line); padding:.22rem .3rem; font:.82rem var(--font-code); color:var(--soft); }
  .byte.active { border-color:var(--fig-ink); color:var(--ink); background:var(--fig-fill); }
  dl { display:flex; gap:.45rem 1.25rem; flex-wrap:wrap; margin:0 0 .5rem; }
  dd { margin:.2rem 0; font:.85rem var(--font-code); overflow-wrap:anywhere; }
  dl > div { max-width:100%; }
  .feedback:not(.quiet) { text-align:right; color:var(--text); }
  .quiet { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
  noscript { display:block; padding-inline:var(--tk-pad); }
  @media(hover:hover) {
    .presets button:hover::before { background:var(--fig-fill); }
    .token-result button:hover { border-color:var(--fig-soft); }
  }
</style>
