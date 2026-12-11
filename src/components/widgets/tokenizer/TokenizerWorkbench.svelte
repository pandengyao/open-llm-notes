<script lang="ts">
  import { mapLayout } from './map-layout';
  import { onMount, tick } from 'svelte';
  import { bytes, formatBytes, lesson, pieceTone, showResult, presets, presetResult, type Result } from './tutorial';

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
  const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;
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
    status = '编辑中 · 下方为上次结果';
  }
  function run(input: string) {
    revision++;
    text = input;
    if (bytes(input) > 128) {
      pending = false;
      status = '请输入 128 个 UTF-8 字节以内的文本。下方为上次结果。';
      return;
    }
    const preset = presetResult(input);
    if (preset) { showResult(preset); return; }

    pending = true;
    status = '正在分词 · 下方为上次结果';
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
    if (pending) status = '加载失败。可重试分词，或直接点选预设。';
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

<section id="tokenizer-workbench" aria-label="交互分词实验">
  <form onsubmit={event => { event.preventDefault(); if (!composing) run(text); }}>
    <div class="form-meta">
      <label for="tokenizer-input">输入文本</label>
      <small class="feedback" class:quiet={!status} role="status">{status || ($lesson.revision ? result.tokens.length+' 个 token' : '')}</small>
    </div>
    <div class="input-row">
      <input id="tokenizer-input" type="text" bind:value={text} spellcheck="false" autocomplete="off"
        disabled={!ready} oninput={inputChanged} oncompositionstart={() => composing=true}
        oncompositionend={() => composing=false} onkeydown={event => {
          if (event.key === 'Enter' && (event.isComposing || composing)) event.preventDefault();
        }} />
      <button class="submit" type="submit" disabled={!ready}>分词 <span aria-hidden="true">→</span></button>
    </div>
  </form>
  <div class="presets" role="group" aria-label="试用预设">
    {#each presets as preset}
      <button type="button" aria-pressed={result.input===preset.input} aria-label={preset.label+' · '+preset.input}
        disabled={!ready} onclick={() => run(preset.input)}>{preset.label}</button>
    {/each}
  </div>
  <div class="readout" aria-busy={pending}>
    <div class="result-heading">
      <h2><strong>{units.length}</strong> 个字符 <span aria-hidden="true">→</span> <strong>{result.tokens.length}</strong> 个 token</h2>
      <small>Qwen3 · BPE</small>
    </div>
    {#if extent}
      <div class="map-scroll" bind:this={chart} bind:clientWidth={chartWidth} role="region" aria-label="字符到 token 的映射，长图可横向滚动" tabindex="0">
        <div class="map" class:dense={units.length>18} style:--columns={map.columns} style:min-width={map.minimum+'px'}>
          <div class="original" aria-label="分词结果对应的原文">
            {#each units as u}<span style:grid-column={'span '+(u.end-u.start)} class:active={highlighted && u.start < highlighted.end && u.end > highlighted.start}>{display(u.text)}</span>{/each}
          </div>
          <svg class="threads" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
            {#each map.links as link}<path d={link.d} class:lit={highlighted===result.tokens[link.index]} />{/each}
          </svg>
          <div class="token-result" role="group" aria-label="选择 token 查看字节">
            {#each result.tokens as part,i}
              {@const boundary = i>0 && part.segment!==result.tokens[i-1].segment}
              <button type="button" aria-pressed={i===$lesson.selected} disabled={!ready} onclick={() => pick(i)}
                onpointerenter={e => { if (e.pointerType==='mouse') hovered=i; }} onpointerleave={() => hovered=-1}
                class:cut={boundary} aria-label={(boundary ? '预切分边界后，' : '')+part.text+'，ID '+part.id}
                style:grid-column={'span '+(part.end-part.start)} style:--tone={pieceTone(result.tokens,i)}>
                <b>{part.text}</b><code>{part.id}</code>
              </button>
            {/each}
          </div>
        </div>
      </div>
      <div class="legend"><span>色块为 token · 下方为 ID</span>{#if chartWidth && map.minimum>chartWidth-6}<span>横滑看完整序列 →</span>{/if}<span>{result.sample.segments.length>1 ? '虚线为预切分边界' : '点色块查看字节'}</span></div>
    {:else}<p class="intro">输入为空。</p>{/if}
    {#if result.input!==result.sample.text}<small class="normalized">字节范围以 NFC 规范化后的文本为准。</small>{/if}
    {#if result.input==='Hello, 世界! 👋'}
      <button class="related" type="button" disabled={!ready} onclick={() => run('👋')}>单独切一下 👋</button>
    {/if}
    <details class="inspect" bind:this={detail} data-instant>
      <summary>Token 字节详情</summary>
      <p class="unit-note">{graphemes ? '字符按显示字素计，一个字素可含多个 Unicode 码点。' : '此浏览器按 Unicode 码点计数。'}图上位置按字节对齐，格宽为标签留出空间。</p>
      {#if token}
        <dl>
          <div><dt>Token ID</dt><dd>{token.id}</dd></div>
          <div><dt>UTF-8 字节范围</dt><dd>[{token.start}, {token.end})</dd></div>
          <div><dt>UTF-8 字节</dt><dd>{formatBytes(token.hex)}</dd></div>
        </dl>
        <div class="byte-ruler" bind:this={ruler} role="region" aria-label="原文 UTF-8 字节轴" tabindex="0">
          {#each octets as octet, i}
            <span class="byte" class:active={i>=token.start && i<token.end}>{octet}</span>
          {/each}
        </div>
      {:else}<p class="intro">点一个片段查看它的字节。</p>{/if}
    </details>
  </div>
  <noscript>
    <p>下表保留了每个示例的真实分词结果。</p>
    <dl>
      {#each presets as preset}
        <div><dt>{preset.input}</dt><dd>{presetResult(preset.input)?.tokens.map(t => t.text).join(' ｜ ')}</dd></div>
      {/each}
    </dl>
  </noscript>
</section>

<style>
  /* Padding: originally defined in widgets/bpe/bpe.css (deleted on 12-03); after that, the input box and readout sat flush against the card's left and right edges */
  section { --tk-pad: clamp(1rem, 2.7vw, 2rem); background:var(--surface); min-width:0; color:var(--ink); font:.9rem/1.5 var(--font-ui);
    border:1px solid var(--line); border-radius:var(--r-lg); overflow:hidden; position:relative; }
  form,.presets,.readout { padding-inline:var(--tk-pad); }
  form { padding-top:var(--tk-pad); }
  label,.legend,small,dt { font:.8125rem/1.5 var(--font-ui); color:var(--text); }
  .form-meta { display:flex; justify-content:space-between; align-items:baseline; gap:.75rem; margin-bottom:.38rem; }
  label { flex:none; }
  .input-row { display:flex; gap:.5rem; align-items:center; border-bottom:1px solid var(--rule); padding-bottom:.6rem; }
  .input-row:focus-within { border-color:var(--brand); }
  input { min-width:0; flex:1; border:0; background:transparent; color:inherit; min-height:44px;
    font:550 clamp(1.15rem,2.4vw,1.65rem)/1.4 var(--font-ui); }
  button { color:var(--ink); min-height:44px; min-width:44px; cursor:pointer; border:0; background:transparent; font:inherit; }
  button:disabled { cursor:default; }
  .submit { border-radius:var(--r-sm); padding:0 1rem; color:var(--surface); background:var(--brand); font-weight:600; }
  .submit span { margin-inline-start:.4rem; }
  .presets { display:flex; align-items:center; gap:.2rem; overflow-x:auto; overscroll-behavior-inline:contain; scrollbar-width:thin; padding-block:.35rem; }
  .presets button { flex:none; padding:0 .66rem; position:relative; isolation:isolate; color:var(--soft); font-size:.8rem; }
  .presets button::before { content:''; position:absolute; inset:7px 0; border-radius:5rem; z-index:-1; }
  .presets button[aria-pressed=true] { color:var(--brand); }
  .presets button[aria-pressed=true]::before { background:var(--brand-wash); }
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
  .token-result code { margin-top:.22rem; padding:0; background:none; font:.77rem/1.35 var(--font-code); color:var(--text); }
  .token-result button[aria-pressed=true] { outline:2px solid var(--fig-ink); outline-offset:-2px; }
  .cut::before { content:''; position:absolute; inset-block:-4px; left:-5px; border-left:1.5px dashed var(--fig-ink); }
  .legend { flex-wrap:wrap; gap:0 .75rem; }
  .inspect { margin-top:.55rem; border-top:1px solid var(--line); }
  summary { display:list-item; min-height:44px; line-height:44px; width:fit-content; color:var(--brand); font-size:.81rem; cursor:pointer; }
  .unit-note { margin:0 0 .55rem; font-size:.78rem; color:var(--soft); }
  .related { padding:0 .6rem; color:var(--brand); text-decoration:underline; text-underline-offset:.17rem; }
  .byte-ruler { position:relative; display:flex; gap:.15rem; overflow-x:auto; overscroll-behavior-inline:contain; scrollbar-width:thin; padding:2px 2px .7rem; }
  .byte { border-bottom:2px solid var(--line); padding:.22rem .3rem; font:.78rem var(--font-code); color:var(--soft); }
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
