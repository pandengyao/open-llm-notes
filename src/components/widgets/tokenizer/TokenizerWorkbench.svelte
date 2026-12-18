<script lang="ts">
  import mates from '../../../assets/notes/mates.svg?raw';
  import { text as checkpoint } from '../../../data/snapshots.json';
  import { mapLayout } from './map-layout';
  import { onMount, tick, untrack } from 'svelte';
  import { bytes, formatBytes, presets, presetResult, type Preview } from './tutorial';
  import { tokenColor } from '../../../lib/tokenizer-story';
  import type { Locale } from '../../../i18n';
  import { tokenizerText } from '../../../i18n/tokenizer';
  import { t } from '../../../i18n';
  import { overflow } from '../../../lib/scroll-state';
  import ScrollHint from '../../common/ScrollHint.svelte';

  interface Props {
    locale?: Locale;
    prompt?: string;
    example?: { original: Preview; choices: { ending: string; row: Preview }[] };
  }
  let { locale = 'zh', example, prompt }: Props = $props();
  const s = $derived(tokenizerText(locale).workbench);

  // The first paint and reset use the same row. Scroll, hash and theme changes
  // never write the reader's draft or reset the other examples on this page.
  const original = untrack(() => example?.original ?? presetResult(presets[0].input)!);
  let result = $state.raw<Preview>(original);
  let text = $state(original.input);
  let guided = $state(untrack(() => !!example));
  let selected = $state(-1);
  let ready = $state(false);
  let composing = false;
  let revision = 0;
  let worker: Worker | undefined;
  let status = $state('');
  let pending = $state(false);
  let detail: HTMLDetailsElement;
  let ruler: HTMLDivElement | undefined = $state();
  let chart: HTMLDivElement | undefined = $state();
  let chartWidth = $state(0);
  let hovered = $state(-1);
  const encoder = new TextEncoder();
  const graphemes = $derived(typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(locale, { granularity: 'grapheme' }) : null);
  // Token text with the space marker split out, so ␣ can be drawn lighter than the letters
  const segs = (text: string) => text.split(/(␣)/).filter(Boolean);
  // A token whose bytes are not complete UTF-8 is shown as hex; it gets the monospace byte style
  const strict = new TextDecoder('utf-8', { fatal: true });
  const isRaw = (hex: string) => {
    try { strict.decode(Uint8Array.from(hex.match(/../g) ?? [], b => parseInt(b, 16))); return false; }
    catch { return true; }
  };
  const token = $derived(result.tokens[selected]);
  const suffix = $derived(guided ? result.input.slice(original.input.length) : '');
  const baseline = $derived(suffix ? original.tokens : undefined);
  const common = $derived.by(() => {
    let i = 0;
    while (baseline?.[i] && baseline[i].id === result.tokens[i]?.id) i++;
    return i;
  });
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
    return () => worker?.terminate();
  });

  function showResult(next: Preview, compare = false) {
    revision++;
    result = next;
    text = next.input;
    guided = compare;
    pending = false;
    status = '';
    hovered = selected = -1;
    if (chart) chart.scrollLeft = 0;
    if (detail) detail.open = false;
  }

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
          if (!data.result) return failed();
          showResult(data.result);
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
  async function showMapping() {
    guided = false;
    await tick();
    const index = selected < 0 ? 0 : selected;
    chart?.querySelectorAll('button')[index]?.focus();
  }
  async function pick(index: number) {
    selected = index;
    detail.open = true;
    await tick();
    const first = ruler?.querySelector<HTMLElement>('.byte.active');
    if (first && ruler) ruler.scrollLeft = first.offsetLeft;
  }

  function display(char: string) {
    return char === ' ' ? '␣' : char === '\n' ? '↵' : char === '\t' ? '⇥' : char;
  }
</script>

{#snippet readout()}
  <div class="readout" aria-busy={pending} class:comparing={guided}>
    {#if guided}
      {#if baseline}
        <div class="result-heading">{s.baseline}<strong>{s.tokens(baseline.length)}</strong></div>
        <div class="before-tokens">
          {#each baseline as part}<span><b>{part.text}</b><code>{part.id}</code></span>{/each}
        </div>
      {/if}
      <div class="result-heading">{suffix ? s.extended(suffix) : s.baseline}<strong>{s.tokens(result.tokens.length)}</strong></div>
    {:else}
      <div class="result-heading">
        <h2><strong>{units.length}</strong> {s.charsUnit(units.length)} <span aria-hidden="true">→</span> <strong>{result.tokens.length}</strong> {s.tokensUnit(result.tokens.length)}</h2>
        <small>{s.model}</small>
      </div>
    {/if}
    {#if extent}
      <div class="map-scroll" bind:this={chart} bind:clientWidth={chartWidth} role="region" aria-label={s.mapRegion} use:overflow={{ focusable: true }}>
        <div class="map" class:dense={units.length>18} style:--columns={map.columns} style:min-width={guided ? undefined : map.minimum+'px'}>
          {#if !guided}
            <div class="original" aria-label={s.original}>
              {#each units as u}<span style:grid-column={'span '+(u.end-u.start)} class:active={highlighted && u.start < highlighted.end && u.end > highlighted.start}>{display(u.text)}</span>{/each}
            </div>
            <svg class="threads" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
              {#each map.links as link}<path d={link.d} class:lit={highlighted===result.tokens[link.index]} />{/each}
            </svg>
          {/if}
          <div class="token-result" class:wrap={result.tokens.length > 5} role="group" aria-label={s.pick}>
            {#each result.tokens as part,i}
              {@const boundary = i>0 && part.segment!==result.tokens[i-1].segment}
              <button type="button" aria-pressed={i===selected} disabled={!ready} onclick={() => pick(i)}
                onpointerenter={e => { if (e.pointerType==='mouse') hovered=i; }} onpointerleave={() => hovered=-1}
                class:changed={baseline && i >= common} class:cut={boundary} class:raw={isRaw(part.hex)} aria-label={s.tokenLabel(part.text, part.id, boundary)}
                style:grid-column={'span '+(part.end-part.start)} style:--tone={tokenColor(part.id)}>
                <b>{#each segs(part.text) as piece}{#if piece === '␣'}<span class="ws">␣</span>{:else}{piece}{/if}{/each}</b><code>{part.id}</code>
              </button>
            {/each}
          </div>
        </div>
      </div>
      {#if guided}
        {#if baseline}<div class="difference" role="status">{s.change(result.tokens.length, baseline.slice(common).map(t => t.text).join(' · '), result.tokens.slice(common).map(t => t.text).join(' · '))}</div>{/if}
        <div class="legend">
          <a href={`https://huggingface.co/${checkpoint.repo}/blob/${checkpoint.sha}/tokenizer.json`}>{checkpoint.repo.split('/').at(-1)} · {checkpoint.sha.slice(0, 7)} ↗</a>
          <button type="button" onclick={showMapping}>{s.mapping} →</button>
        </div>
        {#if baseline}<div class="explanation">{s.retokenized}</div>{/if}
      {:else}
        <div class="legend"><span>{s.legendTokens}</span>{#if chartWidth && map.minimum>chartWidth-6}<span>{s.legendScroll}</span>{/if}<span>{result.sample.segments.length>1 ? s.legendBoundary : s.legendPick}</span></div>
      {/if}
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
{/snippet}

<section id="tokenizer-workbench" aria-label={s.region}>
  {#if prompt}
    <div class="phrases" role="group" aria-label={s.presets}>
      {#each s.contrast as phrase}
        <button type="button" data-phrase={phrase} aria-pressed={!guided && result.input === phrase} disabled={!ready}
          onclick={() => run(phrase)}>{phrase}</button>
      {/each}
      <button type="button" data-template aria-pressed={result.input === prompt} disabled={!ready}
        onclick={() => { if (prompt) run(prompt); }}>{s.template}</button>
    </div>
  {/if}
  {#if example && guided}
    <div class="experiment">
      <div class="prompt">
        <h3>{s.question[0]}<span>{s.question[1]}</span>{s.question[2]}</h3>
        <span class="mates" aria-hidden="true">{@html mates}</span>
        <span>{s.prefix(original.input)}</span>
      </div>
      <div class="completions" role="group" aria-label={s.question.join('')}>
        {#each example.choices as { ending, row }}
          <button type="button" class="chip-btn" data-completion={ending} disabled={!ready}
            aria-pressed={suffix === ending} onclick={() => showResult(row, true)}>+ {ending}</button>
        {/each}
        <button type="button" class="restart" disabled={!ready} onclick={() => showResult(original, true)}>{s.restart}</button>
      </div>
    </div>
  {/if}
  {#if guided}{@render readout()}{/if}
  <form onsubmit={event => { event.preventDefault(); if (!composing) run(text); }}>
    <div class="form-meta">
      <label for="tokenizer-input">{s.input}</label>
      {#if example && !guided && !status}
        <button class="resume" type="button" onclick={() => showResult(original, true)}>{s.resume}</button>
      {/if}
      <small class="feedback" class:quiet={!status} role="status">{status || s.tokens(result.tokens.length)}</small>
    </div>
    <div class="input-row" class:multiline={text.includes('\n')}>
      <textarea id="tokenizer-input" rows="1" bind:value={text} spellcheck="false" autocomplete="off"
        aria-describedby="tokenizer-hint" aria-keyshortcuts="Enter Shift+Enter"
        disabled={!ready} oninput={inputChanged} oncompositionstart={() => composing=true}
        oncompositionend={() => composing=false} onkeydown={event => {
          if (event.key !== 'Enter' || event.shiftKey || event.isComposing || composing || event.keyCode === 229) return;
          event.preventDefault();
          run(text);
        }}></textarea>
      <button class="submit" type="submit" disabled={!ready}>{s.submit} <span aria-hidden="true">→</span></button>
    </div>
  </form>
  <div class="presets scroll-fade" role="group" aria-label={s.presets} use:overflow>
    {#each presets as preset, i}
      <button type="button" aria-pressed={result.input===preset.input} aria-label={s.presetLabels[i]+' · '+preset.input}
        disabled={!ready} onclick={() => run(preset.input)}>{s.presetLabels[i]}</button>
    {/each}
  </div>
  <div class="help">
    <ScrollHint text={t(locale).article.presetHint} />
    <small id="tokenizer-hint">{s.newline}</small>
  </div>
  {#if !guided}{@render readout()}{/if}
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
  /* A cold page can reflow while the browser is animating to the old offset.
     Use native, immediate fragment placement only for this deep link. */
  :global(html:has(#tokenizer-workbench:target)) { scroll-behavior: auto; }
  section { --tk-pad: clamp(.75rem, 2.7vw, 2rem); margin-block:var(--space-6) var(--space-12); background:var(--surface); min-width:0; color:var(--ink); font:.9rem/1.5 var(--font-ui);
    border:1px solid var(--line); border-radius:var(--r-lg); overflow:hidden; position:relative; }
  form,.presets,.readout,.experiment { padding-inline:var(--tk-pad); }
  .phrases { display: flex; gap: .2rem 1.25rem; align-items: center; flex-wrap: wrap;
    padding: .35rem var(--tk-pad); border-bottom: 1px solid var(--line); }
  .phrases button { padding: 0; color: var(--brand); font-size: var(--t-small); font-weight: 600; }
  .phrases button:is(:hover, [aria-pressed="true"]) { text-decoration: underline; text-underline-offset: .25em; }
  @media (max-width: 26rem) { .phrases { justify-content: space-between; column-gap: .3rem; } }
  .experiment { padding-top: var(--tk-pad); }
  .prompt { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: .4rem; }
  .prompt h3 span { color: var(--brand); white-space: nowrap; }
  .prompt h3 { font: 700 clamp(1.18rem, 2.2vw, 1.65rem)/1.45 var(--font-round); margin: 0; }
  .mates { grid-column: 2; grid-row: 1 / 3; width: clamp(3rem, 10vw, 5rem); }
  .mates :global(svg) { display: block; width: 100%; }
  .completions { display: flex; gap: clamp(.4rem, 1.25vw, 1rem); margin-block: 1rem; align-items: center; flex-wrap: wrap; }
  .completions .chip-btn { min-height: 44px; padding-inline: clamp(.55rem, 1.25vw, 1.2rem); font-weight: 600; }
  button.restart { color: var(--soft); margin-inline-start: auto; font-weight: 550; }
  .restart:hover, .legend button:hover { text-decoration: underline; text-underline-offset: .22em; }
  form { padding-top: .3rem; }
  form:first-child { padding-top: var(--tk-pad); }
  .comparing + form { padding-top: 1rem; border-top: 1px solid var(--line); }
  label,.legend,small,dt { font:.8125rem/1.5 var(--font-ui); color:var(--text); }
  .form-meta { display:flex; justify-content:space-between; align-items:center; gap:.75rem; margin-bottom:.38rem; }
  button.resume { color: var(--brand); font-size: var(--t-caption); }
  .resume:hover { text-decoration: underline; }
  label { flex:none; }
  .input-row { display:flex; gap:.5rem; align-items:center; border-bottom:1px solid var(--rule); padding-bottom:.6rem; }
  .input-row:focus-within { border-color:var(--accent); }
  .multiline { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: end; }
  .multiline textarea { width: 100%; font: 500 1rem/1.55 var(--font-code); }
  @supports not (field-sizing: content) { .multiline textarea { height: 7lh; } }
  textarea { min-width:0; flex:1; border:0; background:transparent; color:inherit; min-height:44px;
    field-sizing:content; max-height:10lh; resize:vertical; padding:.4rem .2rem; overflow-wrap:anywhere;
    font:550 clamp(1.05rem,1.9vw,1.3rem)/1.45 var(--font-ui); }
  textarea:focus-visible { outline-offset: 0; }
  #tokenizer-hint { color:var(--soft); }
  :where(button:not(.chip-btn)) { color:var(--ink); min-height:44px; min-width:44px; cursor:pointer; border:0; background:transparent; font:inherit; }
  button:disabled { cursor:default; }
  button.submit { border-radius:var(--r-md); padding:0 1rem; color:var(--on-accent); background:var(--brand); font-weight:600; }
  button.submit:hover { text-decoration: underline; text-underline-offset: .2em; }
  .submit span { margin-inline-start:.4rem; }
  .presets { display:flex; align-items:center; gap:.2rem; overflow-x:auto; overscroll-behavior-inline:contain; scrollbar-width:thin; padding-block:.35rem; }
  /* Sharing the keyboard hint's line avoids pushing the next paragraph down
     when a hydrated workbench discovers that the preset list scrolls. */
  .help { display:flex; align-items:center; gap:.25rem; margin:-.15rem 0 .45rem; padding-inline:var(--tk-pad); }
  .help :global(.scroll-hint) { margin:0; font-size:.75rem; }
  :global(#tokenizer-workbench .presets[data-overflow] + .help .scroll-hint) { display:flex; }
  .help small { white-space:nowrap; margin-inline-start:auto; font-size:.75rem; }
  .presets button { flex:none; padding:0 .66rem; position:relative; isolation:isolate; color:var(--soft); font-size:.8rem; }
  .presets button::before { content:''; position:absolute; inset:7px 0; border-radius:5rem; z-index:-1; }
  .presets button[aria-pressed=true] { color:var(--brand); text-decoration: underline; text-underline-offset: .2em; }
  .presets button[aria-pressed=true]::before { background:var(--control-bg); }
  .readout { background:var(--diagram-bg); border-top:1px solid var(--line); padding-block:clamp(1rem,2.4vw,1.7rem) clamp(.9rem,2vw,1.4rem); }
  .result-heading,.legend { display:flex; align-items:baseline; justify-content:space-between; gap:.5rem; }
  .result-heading h2 { margin:0; border:0; padding:0; font:500 clamp(.86rem,1.5vw,1.05rem)/1.4 var(--font-ui); }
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
  .threads path { fill:none; stroke:var(--fig-soft); stroke-width:1.35; vector-effect:non-scaling-stroke; }
  .threads .lit { stroke:var(--fig-ink); stroke-width:2; }
  .token-result button { position:relative; margin-inline:3px; padding:.55rem .15rem; display:grid; align-content:center; justify-items:center;
    background:color-mix(in srgb,var(--tone) 11%,var(--surface)); border:1px solid color-mix(in srgb,var(--tone) 43%,var(--surface)); border-radius:var(--r-sm); }
  .before-tokens b, .token-result b { font:600 clamp(1.05rem,2vw,1.5rem)/1.3 var(--font-ui); overflow-wrap:anywhere; white-space:pre-wrap; }
  .before-tokens code, .token-result code { margin-top:.22rem; padding:0; background:none; font:.75rem/1.35 var(--font-code); color:var(--fig-text); font-variant-numeric:tabular-nums; }
  /* Same conventions as the figures above: ␣ lighter than the letters, incomplete UTF-8 as monospace hex */
  .ws { color:var(--fig-soft); font-weight:400; }
  .raw b { font-family:var(--font-code); font-size:clamp(.85rem,1.5vw,1.05rem); font-weight:500; color:var(--fig-text); }
  .token-result button[aria-pressed=true] { outline:2px solid var(--fig-ink); outline-offset:-2px; }
  .cut::before { content:''; position:absolute; inset-block:-4px; left:-5px; border-left:1.5px dashed var(--fig-ink); }
  .legend { flex-wrap:wrap; gap:0 .75rem; }
  .comparing { container: results / inline-size; }
  .comparing .legend { margin-block: .55rem; }
  .comparing .result-heading { color: var(--soft); font-weight: 550; }
  .comparing .result-heading strong { color: var(--ink); }
  .comparing .map-scroll, .before-tokens { margin-block: .5rem .85rem; padding: 0; }
  .comparing .token-result button:focus-visible { outline-offset: -2px; }
  .before-tokens, .comparing .token-result { display: flex; gap: .25rem; flex-wrap: wrap; }
  .before-tokens > span, .comparing .token-result button {
    flex: 1 0 3rem; display: grid; text-align: center; place-items: center; padding: .5rem 0; margin: 0;
    border-radius: var(--r-sm); border: 1px solid var(--line); background: var(--control-bg);
  }
  @container results (width < 19.25rem) {
    .comparing .token-result.wrap button { flex-basis: 28%; }
  }
  .comparing .token-result .changed { background: var(--change-fill); border-color: var(--change-edge); }
  .changed code { color: var(--ink); }
  .difference { font-weight: 650; color: var(--brand); text-align: center; text-wrap: balance; }
  .explanation { font-size: var(--t-ui); line-height: 1.7; }
  .legend :is(a,button) { color: var(--brand); font-weight: 600; }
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
  @media(max-width: 24rem) {
    .prompt h3 { grid-column: 1 / -1; }
    .mates { grid-row: 2; }
    .completions { margin-top: .55rem; }
  }
  @media(hover:hover) {
    .presets button:hover::before { background:var(--fig-fill); }
    .token-result button:hover { border-color:var(--fig-soft); }
  }
</style>
