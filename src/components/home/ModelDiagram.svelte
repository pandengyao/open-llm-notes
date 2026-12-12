<script lang="ts">
  // Home page, first screen: a Transformer architecture diagram, drawn after the architecture figures in papers.
  // Left to right: a sentence → tokens → vectors → N repeated layers of “norm → attention → add back → norm → FFN → add back” → next-token probabilities.
  // The purple residual stream is the trunk; each layer adds only a little on top of it.
  //
  // Every state change must be made explicit:
  // - Hovering or focusing a block: the other parts fade, and the caption bar below switches to that block's name and the question it answers.
  // - Choosing a model: the labels on the diagram switch to that model's components, and changed labels briefly get a background tint; the caption bar states which model is now shown;
  //   below, the attention type of each of that model's layers is laid out.
  import { onMount, untrack } from 'svelte';
  import type { Part } from '../../data/parts';
  import type { Model } from '../../data/models';
  import layerPatterns from '../../data/layer-patterns.json';
  import { archGroups, partNote } from '../../data/models';
  import { reveal, t } from '../../lib/motion';
  import ModelPicker from '../common/ModelPicker.svelte';
  import { fade } from 'svelte/transition';
  import { tone, toneLabel, kindAlias, byKind } from '../../data/tones';
  import { essence } from '../../data/essence';
  import { pathOf } from '../../data/articles';
  import type { Locale } from '../../i18n';
  import { modelDiagramText } from '../../i18n/model-diagram';
  // The hover caption only fits two lines: use the first sentence of the essence
  const firstSentence = (t?: string) => t?.match(/^.+?[。？]/)?.[0] ?? t;

  interface Props { parts: Part[]; models: Model[]; base: string; ready: string[]; locale?: Locale }
  let { parts, models, base, ready, locale = 'zh' }: Props = $props();
  const s = modelDiagramText(locale);

  let byId = $derived(Object.fromEntries(parts.map((p) => [p.id, p])));
  // Dev-time self-check: after each model switch, check whether any text overlaps other text or overflows its box. Runs only under npm run dev
  let svgEl: SVGSVGElement | undefined = $state();
  let canvas: HTMLDivElement | undefined = $state();
  const diagramWidth = 1226;  // viewBox width
  const POS_FONT = 13;         // font size of the position capsule label (keep in step with .pos-t)
  // Layout coordinates (viewBox x 28–1254, height 296)
  const Y = 150;            // residual stream height
  const L0 = 336, L1 = 918; // layer box left and right edges
  const TY = 98, TS = 34;   // y of the first of the 5 token rows, and the row spacing
  const lane = (i: number) => Y - 8 + i * 4;  // each word's lane in the residual stream
  // Stage buttons for the horizontally scrolling diagram (tablet widths). Each stage scrolls a whole section into view:
  // “Transformer 层” centers the layer box, so attention and FFN are both visible; “输出” goes to the right end.
  // x values are viewBox coordinates (the viewBox starts at 28).
  const VIEW_X = 28;
  const LAYER_MID = (336 + 918) / 2;
  const stages = [
    { label: s.stages[0], target: 'stage-input' },
    { label: s.stages[1], target: 'stage-transformer' },
    { label: s.stages[2], target: 'stage-output' },
  ];
  let activeStage = $state(0);
  function stageOffsets() {
    if (!canvas || !svgEl) return [];
    const max = canvas.scrollWidth - canvas.clientWidth;
    const scale = svgEl.clientWidth / diagramWidth;
    const mid = (LAYER_MID - VIEW_X) * scale - canvas.clientWidth / 2;
    return [0, Math.max(0, Math.min(max, mid)), max];
  }
  function showStage(index: number, event: MouseEvent) {
    const left = stageOffsets()[index];
    if (left === undefined) return;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    if (event.detail === 0) {
      canvas?.querySelector<SVGAElement>(`#${stages[index].target}`)?.focus({ preventScroll: true });
      canvas?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior });
    }
    canvas?.scrollTo({ left, behavior });
  }
  function trackStage() {
    if (!canvas) return;
    const left = canvas.scrollLeft;
    const offsets = stageOffsets();
    activeStage = offsets.reduce((best, pos, i) => Math.abs(pos - left) < Math.abs(offsets[best] - left) ? i : best, 0);
  }
  $effect(() => {
    void modelId;
    if (!import.meta.env.DEV || !svgEl) return;
    const el = svgEl;
    setTimeout(() => {
      const texts = [...el.querySelectorAll('text')].filter((t) => t.textContent?.trim()).map((t) => ({ t, b: t.getBBox() }));
      const hit = (a: DOMRect, b: DOMRect, m = 0) => a.x < b.x + b.width - m && b.x < a.x + a.width - m && a.y < b.y + b.height - m && b.y < a.y + a.height - m;
      const warn: string[] = [];
      const bad: DOMRect[] = [];
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++)
        if (hit(texts[i].b, texts[j].b, 1)) { warn.push(`“${texts[i].t.textContent}” overlaps “${texts[j].t.textContent}”`); bad.push(texts[i].b, texts[j].b); }
      for (const r of el.querySelectorAll('rect.op, rect.norm, rect.pos, rect.ready-tag')) {
        const rb = (r as SVGGraphicsElement).getBBox();
        for (const { t, b } of texts) {
          const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
          if (cx > rb.x && cx < rb.x + rb.width && cy > rb.y && cy < rb.y + rb.height && (b.x < rb.x - 0.5 || b.x + b.width > rb.x + rb.width + 0.5))
          { warn.push(`“${t.textContent}” overflows its box (left / right) ${(rb.x - b.x).toFixed(1)} / ${(b.x + b.width - rb.x - rb.width).toFixed(1)}`); bad.push(b); }
        }
      }
      el.querySelectorAll('.dev-bad').forEach((n) => n.remove());
      for (const w of bad) {
        const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        r.setAttribute('x', String(w.x - 1)); r.setAttribute('y', String(w.y - 1)); r.setAttribute('width', String(w.width + 2)); r.setAttribute('height', String(w.height + 2));
        r.setAttribute('class', 'dev-bad'); r.setAttribute('fill', 'none'); r.setAttribute('stroke', 'red'); r.setAttribute('stroke-width', '1');
        el.appendChild(r);
      }
      if (warn.length) console.warn(`[diagram self-check] ${modelId || 'generic architecture'}: ` + warn.join('; '));
    }, 50);
  });
  let hover: string | null = $state(null);
  let modelId = $state('');
  let model = $derived(models.find((m) => m.id === modelId));
  let layers = $derived(model ? ((layerPatterns as Record<string, string[]>)[model.id] ?? []) : []);
  let kinds = $derived([...new Set(layers)]);

  // The component each block maps to: the basic page for the generic architecture, or what the selected model actually uses
  // Merge the layer-strip kinds into a few display classes (CSA2's three modes become one)
  let showKinds = $derived([...new Set([...kinds].sort(byKind).map((k) => (k.startsWith('csa2') ? 'csa2' : k)))]);
  let attnIds = $derived(model ? [...new Set(showKinds.map((k) => (k === 'csa2' ? 'csa' : kindAlias[k]?.page ?? k)))] : ['attention']);
  let ffnId = $derived(model?.ffn.parts.includes('moe') ? 'moe' : 'swiglu');
  // When the position encoding is not stated (only listed in related), link to the RoPE page with the label “未写明” (unspecified)
  let posUnknown = $derived(!!model?.related?.includes('rope'));
  let posId = $derived(posUnknown ? 'rope' : model?.position.includes('nope') || (model && model.position.length === 0) ? 'nope' : 'rope');

  const nameOf = (id: string) => (id === 'csa2' ? 'CSA2' : kindAlias[id]?.name ?? byId[id]?.name ?? id);
  const pageOf = (id: string) => (id === 'csa2' ? 'csa' : kindAlias[id]?.page ?? id);
  // When different layers use different attention, write it on two lines and note that the types alternate by layer rather than both being used in every layer
  let attnLines = $derived(model ? showKinds.map(nameOf) : [s.attention]);
  let attnSub = $derived.by(() => {
    if (!model) return s.attnGeneral;
    const a = model.attention;
    if (kinds.includes('gated-deltanet') || kinds.includes('kda') || kinds.includes('mamba')) {
      const lin = layers.filter((l) => l === 'gated-deltanet' || l === 'kda' || l === 'mamba').length;
      const other = showKinds.find((k) => k !== 'gated-deltanet' && k !== 'kda' && k !== 'mamba');
      return s.attnLinear(lin, kinds.includes('mamba'), layers.length - lin, other ? nameOf(other) : null);
    }
    if (kinds.includes('dsa')) return s.attnDsa(a.indexTopk!);
    if (kinds.includes('mla')) return s.attnMla(a.kvLoraRank!, a.ropeDim!);
    if (showKinds.includes('csa2')) return s.attnCsa2(a.slidingWindow!, a.indexTopk!);
    if (kinds.includes('csa')) return s.attnCsa(a.slidingWindow!);
    if (kinds.includes('swa')) return s.attnSwa(a.slidingWindow!, layers.filter((l) => l === 'swa').length);
    return s.attnGqa(a.heads, a.kvHeads);
  });
  let ffnLabel = $derived(model ? (model.ffn.parts.includes('moe') ? 'MoE' : model.id.startsWith('gemma') ? 'GeGLU' : 'SwiGLU') : 'FFN');
  let ffnSub = $derived(model?.ffn.experts ? s.ffnExperts(model.ffn.experts, model.ffn.activeExperts!) : model ? s.ffnDense : s.ffnGeneral);
  let ffnSub2 = $derived(model?.ffn.sharedExperts ? s.ffnShared : '');
  let ffnNote = $derived(model?.ffn.denseLayers ? s.ffnDenseLayers(model.ffn.denseLayers) : model?.id === 'deepseek-v4-pro' ? s.ffnHashLayers : '');
  let streams = $derived(model?.residual?.streams ?? 1);
  let streamLabel = $derived(model?.residual ? s.streamWide(model.residual.streams, model.residual.name) : s.stream);
  let streamSub = $derived(model?.residual ? s.streamSubWide : s.streamSub);
  let posLabel = $derived(posUnknown ? s.posUnknown : model && model.position.length === 0 ? s.posBias : model?.position.includes('nope') ? 'NoPE' : model?.ropeOnly ? (model.id.startsWith('qwen') ? s.posPartialQwen : model.id.startsWith('gemma') ? s.posPartialGemma : s.posPartial) : 'RoPE');
  // Rough text width in viewBox units: CJK characters are one em wide, Latin about 0.56 em (system UI faces)
  const textW = (text: string, size: number) => [...text].reduce((w, ch) => w + (/[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.56) * size, 0);
  // The position capsule fits its label; “除以 √d” sits to its right (from x = 636), so a long capsule grows leftward
  let pos = $derived.by(() => {
    const w = Math.max(52, Math.ceil(textW(posLabel, POS_FONT) + 18));
    const c = Math.min(566, 630 - w / 2);
    return { x: c - w / 2, w, c };
  });
  let nLabel = $derived(model ? (model.loop ? s.layersLoop(model.layers, model.loop.to - model.loop.from, model.loop.passes) : model.id === 'deepseek-v4.1-flash' ? s.layersEncDec(model.layers) : model.blocksNote ? s.layersBlocks(model.layers, model.blocksNote.match(/\d+ 个[^，]*块/)?.[0] ?? null) : s.layers(model.layers)) : s.layersGeneral);

  let nLines = $derived.by(() => {
    const m = nLabel.match(/^(.*?)\s*([（(].*[）)])$/);
    return m && textW(nLabel, 13.5) > L1 - 14 - 704 ? [m[1], m[2]] : [nLabel];
  });

  // On a model switch, only labels whose content actually changed are briefly emboldened with a highlight flashing beneath, so readers can see exactly what changed.
  // Not ink-green: on this diagram ink-green means “has a written page” (the “除以 √d” label).
  // Each field has its own counter, incremented only on change; {#key} replays the animation based on it.
  let bump = $state({ attn: 0, attnSub: 0, ffn: 0, ffnSub: 0, ffnSub2: 0, ffnNote: 0, stream: 0, pos: 0, n: 0, hidden: 0 });
  let snap: Record<string, string> | null = null;
  let snapShort: Record<string, string> = {};
  // Which blocks' labels changed compared with the previous selection: written into the caption bar, not conveyed by the flash alone
  let changed: { what: string; from: string; to: string }[] = $state([]);
  let prevName = $state('');
  const fieldName: Record<string, string> = s.field;
  function pick(id: string) {
    hover = null;
    if (id === modelId) return;
    prevName = model?.name ?? s.general;
    modelId = id;
    const url = new URL(location.href);
    if (id) url.searchParams.set('model', id);
    else url.searchParams.delete('model');
    history.replaceState(history.state, '', url);
  }
  onMount(() => {
    const id = new URLSearchParams(location.search).get('model');
    if (id && models.some((m) => m.id === id)) {
      modelId = id;
    }
  });
  // Abbreviations in the caption bar: attention shows only the kind names, the residual stream only the count, the layer count without “×”
  let shorts = $derived({ attn: attnLines.join(' / '), stream: s.streamShort(streams, model?.residual?.name), n: nLabel.replace(/^× /, '') });
  $effect(() => {
    const now: Record<string, string> = { attn: attnLines.join('|'), attnSub, ffn: ffnLabel, ffnSub, ffnSub2: ffnSub2 || s.none, ffnNote, stream: streamLabel, pos: posLabel, n: nLabel, hidden: model ? String(model.hidden) : 'd' };
    const nowShort: Record<string, string> = { ...now, ...shorts };
    // The first render only records state; after that, any field change (including going from empty to a value) flashes
    if (snap) {
      // Read bump without tracking it: otherwise writing bump back would rerun this effect immediately and wipe out the difference just computed
      const next = { ...untrack(() => bump) } as Record<string, number>;
      let any = false;
      const diff: typeof changed = [];
      // The caption bar is ordered by importance: attention, FFN and layer count first, then their subtitles
      const order = ['attn', 'ffn', 'n', 'pos', 'stream', 'hidden', 'attnSub', 'ffnSub', 'ffnSub2', 'ffnNote'];
      for (const k of order) if (snap[k] !== now[k]) {
        next[k]++; any = true;
        if (fieldName[k] && snapShort[k] !== nowShort[k]) diff.push({ what: fieldName[k], from: snapShort[k], to: nowShort[k] });
      }
      if (any) bump = next as typeof bump;
      changed = diff;
    }
    snap = now;
    snapShort = nowShort;
  });

  const href = (id: string) => base + pathOf(id);
  const isReady = (id: string) => ready.includes(id);
  const on = (id: string) => () => (hover = id);
  // Hover title: for layers without a page of their own, such as QSA and CSA2, state which class they belong to and which page they link to
  // The residual stream has no component page of its own, so it supplies its own hover caption
  const STREAM_TEXT = s.streamText;
  const hoverName = (id: string) => {
    if (id === 'residual-stream') return model?.residual ? s.streamNameWide(model.residual.name, model.residual.streams) : s.streamName;
    if (model && id === 'dsa' && kinds.includes('qsa') && !kinds.includes('dsa')) return s.qsaName;
    if (model && id === 'csa' && showKinds.includes('csa2')) return s.csa2Name;
    if (model && id === 'rope' && posUnknown) return s.ropeUnknownName;
    if (model && id === 'nope' && model.position.length === 0) return s.biasName;
    return byId[id].full ?? byId[id].name;
  };
  const isDim = (ids: string[]) => hover !== null && !ids.includes(hover);

  let legend = $derived([...kinds].sort(byKind).map((k) => [k, layers.filter((l) => l === k).length] as const));

  // How the Qwen3 tokenizer actually splits “我昨天买了一本”: 5 tokens, with “了一” as a single token
  const tokens = ['我', '昨天', '买', '了一', '本'];
  const probs = [
    // “本书” is a single token in Qwen3, so what follows a standalone “本” is a word like “小说” or “杂志” (novel, magazine)
    { w: '小说', p: 0.38 },
    { w: '杂志', p: 0.21 },
    { w: '漫画', p: 0.12 },
    { w: '笔记本', p: 0.08 },
    { w: s.other, p: 0.21 },
  ];
  // Vector shading: fixed pseudo-random values
  const shade = (i: number, j: number) => 0.2 + ((Math.sin(i * 12.99 + j * 78.23) * 43758.55) % 1 + 1) % 1 * 0.75;

</script>

<figure class="diagram" aria-labelledby="site-title">
  <figcaption class="head">
    <h1 id="site-title">{s.title}</h1>
    <p class="lede lede-pointer">{s.lede}</p>
    <p class="lede lede-touch">{s.ledeTouch}</p>
  </figcaption>

  <!-- The picker is rendered once, directly above the diagram, so tab order runs picker → diagram on every screen.
       The state caption follows it in the DOM (screen readers hear what changed right after picking); on wide screens
       CSS order shows it under the diagram, where hovering a block describes it. It is not focusable, so tab order is unchanged. -->
  <div class="models">
    <ModelPicker value={modelId} onpick={pick} general label={s.pickLabel} />
  </div>
  <p class="hint" aria-live="polite">
      {#if hover && (byId[hover] || hover === 'residual-stream')}
        {@const own = hover === 'residual-stream' ? undefined : model ? partNote(model, hover, layers) : undefined}
        <span class="hint-name" class:solo={!isReady(hover)}>{hoverName(hover)}</span>
        {#if own}<span class="hint-q"><span class="hint-in">{s.inModel(model?.name ?? '')}</span>{own}</span>{:else if hover === 'residual-stream'}<span class="hint-q">{STREAM_TEXT}</span>{:else}<span class="hint-q">{firstSentence(essence[hover]?.text) ?? byId[hover].question}</span>{/if}
        {#if isReady(hover)}<span class="hint-tag ok">{s.read}</span>{/if}
      {:else if model}
        <span class="hint-name solo">{s.showing(model.name)}</span>
        {#if changed.length && prevName === s.general}
          {@const g = s.vsGeneral(attnLines.join(' / '), ffnLabel, s.blocksUnit(model.layers, !!model.blocksNote))}
          <span class="hint-q">{g.before}<span class="hint-in">{g.attn}</span>{g.mid1}<span class="hint-in">{g.ffn}</span>{g.mid2}<span class="hint-in">{g.n}</span>{g.after}</span>
        {:else if changed.length}
          <span class="hint-q">{s.vsPrev(prevName)}{#each changed.slice(0, 4) as c, i}{i ? s.vsSep : ''}{c.what} <span class="hint-in">{c.from} → {c.to}</span>{/each}{changed.length > 4 ? s.vsMore(changed.length - 4) : ''}{s.vsEnd}</span>
        {:else if prevName}
          <span class="hint-q">{s.vsSame(prevName)}</span>
        {:else}
          <span class="hint-q">{s.modelShown}</span>
        {/if}
      {:else}
        <span class="hint-q">{prevName ? s.backToGeneral(prevName) : s.generalShown}</span>
      {/if}
  </p>

  <!-- Phones: the same diagram as a vertical flow, top to bottom. It reads the same derived labels, links to the same pages
       and flashes the same changed labels as the SVG; only the layout differs. The purple rail on the left is the residual stream. -->
  <ol class="vflow" aria-label={s.flowLabel}>
    <li class="v-step">
      <a class="v-node" href={href('tokenizer')} onfocus={on('tokenizer')}>
        <span class="v-top"><span class="v-title">{s.tokenize}</span><span class="v-go" aria-hidden="true"></span></span>
        <span class="v-toks">{#each tokens as tok}<span class="v-tok">{tok}</span>{/each}</span>
        <span class="v-note">{s.qwenSplit}{#if model}{s.notPerModel}{/if}</span>
      </a>
    </li>
    <li class="v-step">
      <a class="v-node" href={href('embedding')} onfocus={on('embedding')}>
        <span class="v-top">
          <span class="v-title">Embedding</span>
          {#key bump.hidden}<span class="v-meta" class:fresh-h={bump.hidden > 0}>5 × {#if model}{model.hidden}{:else}<i class="mvar">d</i>{/if}</span>{/key}
          <span class="v-go" aria-hidden="true"></span>
        </span>
        <span class="v-vecs" aria-hidden="true">
          {#each tokens as _, i}<span class="v-vec">{#each Array(7) as _, j}<i style="opacity: {shade(i, j).toFixed(2)}"></i>{/each}</span>{/each}
        </span>
      </a>
    </li>
    <li class="v-step v-layers">
      <div class="v-layer-head">
        <span class="v-layer-title">{s.stages[1]}</span>
        {#key bump.n}<span class="v-times" class:fresh-h={bump.n > 0}>{nLabel}</span>{/key}
      </div>
      <div class="v-trunk">
        <a class="v-stream" href={href(model?.residual ? 'hyper-connections' : 'residual')} onfocus={on('residual-stream')}>
          {#key bump.stream}<span class="v-stream-t" class:fresh-h={bump.stream > 0}>{streamLabel}</span>{/key}
          <span class="v-stream-s">{streamSub}</span>
        </a>
        <div class="v-row v-branch">
          <a class="v-norm" href={href('rmsnorm')} onfocus={on('rmsnorm')} aria-label="Norm · {s.aria.norm}">Norm</a>
          <div class="v-col">
            {#if attnLines.length > 1}
              <div class="v-op split">
                <a href={href(attnIds[0])} onfocus={on(attnIds[0])}>
                  {#key bump.attn}<span class="v-op-t" class:fresh-h={bump.attn > 0}>{attnLines[0]}</span>{/key}
                  <span class="v-go" aria-hidden="true"></span>
                </a>
                <a href={href(attnIds[1])} onfocus={on(attnIds[1])}>
                  <span class="v-op-txt">
                    {#key bump.attn}<span class="v-op-t" class:fresh-h={bump.attn > 0}>{attnLines[1]}</span>{/key}
                    {#key bump.attnSub}<span class="v-op-s" class:fresh-h={bump.attnSub > 0}>{attnSub}</span>{/key}
                  </span>
                  <span class="v-go" aria-hidden="true"></span>
                </a>
              </div>
            {:else}
              <a class="v-op" href={href(attnIds[0])} onfocus={on(attnIds[0])}>
                <span class="v-op-txt">
                  {#key bump.attn}<span class="v-op-t" class:fresh-h={bump.attn > 0}>{attnLines[0]}</span>{/key}
                  {#key bump.attnSub}<span class="v-op-s" class:fresh-h={bump.attnSub > 0}>{attnSub}</span>{/key}
                </span>
                <span class="v-go" aria-hidden="true"></span>
              </a>
            {/if}
            <div class="v-tags">
              <a class="v-tag" href={href(posId)} onfocus={on(posId)} aria-label="{posLabel} · {s.aria.position}">{#key bump.pos}<span class:fresh-h={bump.pos > 0}>{posLabel}</span>{/key}</a>
              <a class="v-tag" href={href('attention-scaling')} onfocus={on('attention-scaling')} aria-label={s.aria.scaling}>{s.divideSqrt}</a>
            </div>
          </div>
        </div>
        <div class="v-row v-add"><span class="v-plus" aria-hidden="true">+</span><span class="v-add-t">{s.addBack}</span></div>
        <div class="v-row v-branch">
          <a class="v-norm" href={href('rmsnorm')} onfocus={on('rmsnorm')} aria-label="Norm · {s.aria.norm}">Norm</a>
          <div class="v-col">
            <a class="v-op" href={href(ffnId)} onfocus={on(ffnId)}>
              <span class="v-op-txt">
                {#key bump.ffn}<span class="v-op-t" class:fresh-h={bump.ffn > 0}>{ffnLabel}</span>{/key}
                <span class="v-op-s">{#key bump.ffnSub}<span class:fresh-h={bump.ffnSub > 0}>{ffnSub}</span>{/key}{#if ffnSub2}{' '}{#key bump.ffnSub2}<span class:fresh-h={bump.ffnSub2 > 0}>{ffnSub2}</span>{/key}{/if}</span>
              </span>
              <span class="v-go" aria-hidden="true"></span>
            </a>
            {#if ffnNote}{#key bump.ffnNote}<span class="v-op-note" class:fresh-h={bump.ffnNote > 0}>{ffnNote}</span>{/key}{/if}
          </div>
        </div>
        <div class="v-row v-add"><span class="v-plus" aria-hidden="true">+</span><span class="v-add-t">{s.addBack}</span></div>
      </div>
    </li>
    <li class="v-step v-out">
      <span class="v-lead">{s.lastOnly}</span>
      <div class="v-row v-branch">
        <a class="v-norm" href={href('rmsnorm')} onfocus={on('rmsnorm')} aria-label="Norm · {s.aria.outNorm}">Norm</a>
        <div class="v-col">
          <a class="v-op" href={href('lm-head')} onfocus={on('lm-head')}>
            <span class="v-op-txt"><span class="v-op-t">{s.head}</span><span class="v-op-s">{s.headSub}</span></span>
            <span class="v-go" aria-hidden="true"></span>
          </a>
        </div>
      </div>
    </li>
    <li class="v-step">
      <a class="v-node" href={href('sampling')} onfocus={on('sampling')}>
        <span class="v-top"><span class="v-title">{s.nextWord}</span><span class="v-go" aria-hidden="true"></span></span>
        <span class="v-probs">
          {#each probs as p, i}
            <span class="v-p" class:top={i === 0} class:other={i === probs.length - 1}>
              <span class="v-w">{p.w}</span><span class="v-bar"><i style="width: {(p.p / probs[0].p) * 100}%"></i></span><span class="v-pv">{Math.round(p.p * 100)}%</span>
            </span>
          {/each}
        </span>
        <span class="v-note">{s.probNote}</span>
      </a>
    </li>
  </ol>

  <nav class="pan-nav" aria-label={s.stagesLabel}>
    {#each stages as stage, i}
      <button type="button" class="chip-btn" aria-controls="transformer-canvas" aria-pressed={activeStage === i} onclick={(event) => showStage(i, event)}>{stage.label}</button>
    {/each}
    <span class="pan-hint">{s.panHint}</span>
  </nav>
  <div class="canvas-wrap">
  <div class="canvas" id="transformer-canvas" bind:this={canvas} tabindex="0" onscroll={trackStage} onmouseleave={() => (hover = null)} onfocusout={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) hover = null; }} role="group" aria-label={s.canvasLabel}>
    <svg viewBox="28 0 1226 296" class="fig" class:has-model={!!model} bind:this={svgEl}>
      <defs>
        <marker id="md-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 Z" fill="var(--fig-soft)" />
        </marker>
        <marker id="md-arrow-r" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 Z" fill="var(--c-residual)" />
        </marker>
      </defs>

      <!-- 1. Tokenization: the sentence is split into 5 tokens, stacked vertically and aligned with the vector rows to the right -->
      <a id="stage-input" href={href('tokenizer')} onmouseenter={on('tokenizer')} onfocus={on('tokenizer')} class="hit" class:dim={isDim(['tokenizer'])} aria-label={s.aria.tokenizer}>
        <rect x="18" y="52" width="112" height="210" rx="10" class="hit-bg" />
        <text x="74" y="76" class="cap">{s.tokenize}</text>
        <text x="74" y="260" class="note">{s.qwenSplit}</text>
        {#if model}<text x="74" y="277" class="note">{s.notPerModel}</text>{/if}
        {#each tokens as t, i}
          <rect x="46" y={TY + i * TS - 11} width="56" height="22" rx="4" class="tok" />
          <text x="74" y={TY + i * TS + 5} class="tok-t">{t}</text>
        {/each}
      </a>

      <!-- 2. Embedding: one row vector per token -->
      <a href={href('embedding')} onmouseenter={on('embedding')} onfocus={on('embedding')} class="hit" class:dim={isDim(['embedding'])} aria-label={s.aria.embedding}>
        <rect x="142" y="52" width="128" height="210" rx="10" class="hit-bg" />
        <text x="206" y="76" class="cap">Embedding</text>
        {#key bump.hidden}<text x="206" y="262" class="note shape" class:fresh={bump.hidden > 0}>5 × {#if model}{model.hidden}{:else}<tspan class="mvar">d</tspan>{/if}</text>{/key}
        {#each tokens as _, i}
          <line x1="108" y1={TY + i * TS} x2="150" y2={TY + i * TS} class="flow thin" />
          {#each Array(7) as _, j}
            <rect x={158 + j * 14} y={TY + i * TS - 5.5} width="11" height="11" rx="1.8" class="cell" style="fill-opacity: {shade(i, j)}" />
          {/each}
        {/each}
      </a>


      <!-- 3. Repeated layers: light-gray box + “× N 层” at the top right -->
      <g class="layer">
        <rect x={L0} y="34" width={L1 - L0} height="240" rx="12" class="layer-box" />
        <!-- A long layer count would run into the “除以 √d” tag (which ends at x = 700): its parenthetical drops to a second line -->
        {#key bump.n}<text x={L1 - 14} y="50" class="times" class:fresh={bump.n > 0}>{#if nLines[1]}{nLines[0]}<tspan x={L1 - 14} dy="16" class="times-sub">{nLines[1]}</tspan>{:else}{nLabel}{/if}</text>{/key}
        <!-- Residual stream: starts at the Embedding output, runs through every layer and finally connects to the output -->
      <a href={href(model?.residual ? 'hyper-connections' : 'residual')} onmouseenter={on('residual-stream')} onfocus={on('residual-stream')} class="hit stream-hit" class:dim={isDim(['residual-stream', 'residual', 'rmsnorm', 'hyper-connections', ...attnIds, ffnId, posId])} aria-label={s.aria.stream}>
        <!-- One lane per word: 5 thin lines enter a light-purple band; positions exchange information only in attention -->
        {#each tokens as _, i}<path d="M 262 {TY + i * TS} C 296 {TY + i * TS}, 300 {lane(i)}, 336 {lane(i)}" class="stream fan" />{/each}
        <rect x="336" y={Y - 12} width="600" height="24" rx="12" class="stream-band" />
        {#each tokens as _, i}
          {#each Array(streams) as _, j}
            <line x1="336" y1={lane(i) + (j - (streams - 1) / 2) * 0.9} x2={i === tokens.length - 1 ? 948 : 936} y2={lane(i) + (j - (streams - 1) / 2) * 0.9} class="lane" class:last={i === tokens.length - 1} class:thin={streams > 1} />
          {/each}
        {/each}
        {#key bump.stream}<text x={L0 + 14} y={Y + 28} class="note stream-note" class:fresh={bump.stream > 0}>{streamLabel}</text>{/key}
        <text x={L0 + 14} y={Y + 43} class="note stream-sub">{streamSub}</text>
      </a>

        <!-- Attention branch: splits off the trunk → Norm → attention → added back to the trunk -->
        <a id="stage-transformer" href={href('rmsnorm')} onmouseenter={on('rmsnorm')} onfocus={on('rmsnorm')} class="hit" class:dim={isDim(['rmsnorm'])} aria-label={s.aria.norm}>
          <path d="M 386 {Y - 12} V 98 H 400" class="branch" />
          <rect x="400" y="84" width="46" height="28" rx="6" class="norm" />
          <text x="423" y="102.5" class="norm-t">Norm</text>
        </a>
        <a href={href(attnIds[0])} onmouseenter={on(attnIds[0])} onfocus={on(attnIds[0])} class="hit" class:dim={isDim(attnIds)} aria-label={attnLines[0]}>
          <line x1="446" y1="98" x2="464" y2="98" class="branch" marker-end="url(#md-arrow)" />
          <rect x="466" y="62" width="200" height="72" rx="9" class="op attn" class:split={attnLines.length > 1} />
          {#if attnLines.length > 1}<rect x="467" y="63" width="198" height="35" rx="8" class="half" class:on={hover === attnIds[0]} />{/if}
          {#each Array(model ? 0 : 5) as _, r}
            {#each Array(5) as _, c}
              {#if c <= r}<rect x={480 + c * 8} y={78 + r * 8} width="6.4" height="6.4" rx="1.2" class="a-cell" style="fill-opacity: {0.25 + shade(r, c + 3) * 0.75}" />{/if}
            {/each}
          {/each}
          {#key bump.attn}
            {#if attnLines.length > 1}
              <text x="566" y="87" class="op-t sm" class:fresh={bump.attn > 0}>{attnLines[0]}</text>
            {:else}
              <text x={model ? 566 : 588} y="95" class="op-t" class:fresh={bump.attn > 0}>{attnLines[0]}</text>
            {/if}
          {/key}
          {#if attnLines.length < 2}
            {#key bump.attnSub}
              <text x={model ? 566 : 588} y="115" class="op-s" class:fresh={bump.attnSub > 0}>{attnSub}</text>
            {/key}
          {/if}
          <path d="M 666 98 H 690 V {Y - 14}" class="branch" marker-end="url(#md-arrow)" />
        </a>
        <a href={href('attention-scaling')} onmouseenter={on('attention-scaling')} onfocus={on('attention-scaling')} class="hit" class:dim={isDim(['attention-scaling', ...attnIds])} aria-label={s.aria.scaling}>
          <rect x="636" y="36" width="64" height="19" rx="9.5" class="ready-tag" />
          <text x="668" y="50" class="ready-t">{s.divideSqrt}</text>
          <line x1="650" y1="55" x2="650" y2="62" class="branch thin" />
        </a>
        {#if attnLines.length > 1}
          <a href={href(attnIds[1])} onmouseenter={on(attnIds[1])} onfocus={on(attnIds[1])} class="hit" class:dim={isDim(attnIds)} aria-label={attnLines[1]}>
            <rect x="467" y="98" width="198" height="35" rx="8" class="half" class:on={hover === attnIds[1]} />
            <line x1="478" y1="98" x2="654" y2="98" class="divider" />
            {#key bump.attn}<text x="566" y="113" class="op-t sm" class:fresh={bump.attn > 0}>{attnLines[1]}</text>{/key}
            {#key bump.attnSub}<text x="566" y="128" class="op-s xs" class:fresh={bump.attnSub > 0}>{attnSub}</text>{/key}
          </a>
        {/if}
        <a href={href(posId)} onmouseenter={on(posId)} onfocus={on(posId)} class="hit" class:dim={isDim([posId])} aria-label={s.aria.position}>
          <rect x={pos.x} y="36" width={pos.w} height="19" rx="9.5" class="pos" />
          {#key bump.pos}<text x={pos.c} y="50" class="pos-t" class:fresh={bump.pos > 0}>{posLabel}</text>{/key}
          <line x1={pos.c} y1="55" x2={pos.c} y2="62" class="branch thin" />
        </a>
        <circle cx="690" cy={Y} r="13" class="plus" />
        <text x="690" y={Y + 4.5} class="plus-t">+</text>

        <!-- FFN branch: mirrors the attention branch, below the trunk -->
        <a href={href('rmsnorm')} onmouseenter={on('rmsnorm')} onfocus={on('rmsnorm')} class="hit" class:dim={isDim(['rmsnorm'])} aria-label={s.aria.norm}>
          <path d="M 712 {Y + 12} V 206 H 726" class="branch" />
          <rect x="726" y="192" width="46" height="28" rx="6" class="norm" />
          <text x="749" y="210.5" class="norm-t">Norm</text>
        </a>
        <a href={href(ffnId)} onmouseenter={on(ffnId)} onfocus={on(ffnId)} class="hit" class:dim={isDim([ffnId])} aria-label={ffnLabel}>
          <line x1="772" y1="206" x2="788" y2="206" class="branch" marker-end="url(#md-arrow)" />
          <rect x="790" y="172" width="86" height="70" rx="9" class="op ffn" />
          {#key bump.ffn}<text x="833" y={ffnSub ? 198 : 211} class="op-t" class:fresh={bump.ffn > 0}>{ffnLabel}</text>{/key}
          {#key bump.ffnSub}{#if ffnSub}<text x="833" y="217" class="op-s small" class:fresh={bump.ffnSub > 0}>{ffnSub}</text>{/if}{/key}{#key bump.ffnSub2}{#if ffnSub2}<text x="833" y="232" class="op-s small" class:fresh={bump.ffnSub2 > 0}>{ffnSub2}</text>{/if}{/key}
          {#key bump.ffnNote}{#if ffnNote}<text x={L1 - 14} y="258" class="op-s small end" class:fresh={bump.ffnNote > 0}>{ffnNote}</text>{/if}{/key}
          <path d="M 876 206 H 890 V {Y + 14}" class="branch" marker-end="url(#md-arrow)" />
        </a>
        <circle cx="890" cy={Y} r="13" class="plus" />
        <text x="890" y={Y + 4.5} class="plus-t">+</text>
      </g>

      <!-- 4. After the last layer: take only the last word's vector and pass it through Norm and the output layer to get probabilities over the whole vocabulary -->
      <g class:dim={isDim(['sampling', 'rmsnorm', 'lm-head'])}>
        <path d="M 948 {lane(tokens.length - 1)} C 958 {lane(tokens.length - 1)}, 958 {Y}, 966 {Y}" class="lane last" />
        <a href={href('rmsnorm')} onmouseenter={on('rmsnorm')} onfocus={on('rmsnorm')} id="stage-output" class="hit" aria-label={s.aria.outNorm}>
          <rect x="968" y={Y - 14} width="46" height="28" rx="6" class="norm" />
          <text x="991" y={Y + 4.5} class="norm-t">Norm</text>
        </a>
        <line x1="1014" y1={Y} x2="1028" y2={Y} class="branch" marker-end="url(#md-arrow)" />
        <a href={href('lm-head')} onmouseenter={on('lm-head')} onfocus={on('lm-head')} class="hit" aria-label={s.aria.head}>
          <rect x="1030" y={Y - 18} width="66" height="36" rx="8" class="op ffn" />
          <!-- The box is 66 wide; a longer label (English “LM head”) drops to the smaller op-t size to keep its margins -->
          <text x="1063" y={Y + 5} class="op-t" class:sm={textW(s.head, 15.5) > 50}>{s.head}</text>
        </a>
        <text x="1063" y={Y + 32} class="op-s small">{s.headSub}</text>
        <text x="1028" y={Y - 30} class="note">{s.lastOnly}</text>
      </g>
      <a href={href('sampling')} onmouseenter={on('sampling')} onfocus={on('sampling')} class="hit" class:dim={isDim(['sampling'])} aria-label={s.aria.sampling}>
        <rect x="1104" y="52" width="148" height="210" rx="10" class="hit-bg" />
        <line x1="1096" y1={Y} x2="1110" y2={Y} class="branch" marker-end="url(#md-arrow)" />
        <text x="1178" y="76" class="cap">{s.nextWord}</text>
        {#each probs as p, i}
          {@const y = 100 + i * 24}
          <text x="1154" y={y + 11} class="w" class:other={i === probs.length - 1}>{p.w}</text>
          <rect x="1160" y={y} width={p.p * 100} height="13" rx="2.5" class="pbar" class:top={i === 0} class:other={i === probs.length - 1} />
          <text x={1166 + p.p * 100} y={y + 11} class="pv">{Math.round(p.p * 100)}%</text>
        {/each}
        <text x="1178" y="246" class="note">{s.probNote}</text>
      </a>
    </svg>
  </div>
  </div>

  {#if model}
    <div class="detail" transition:reveal={{ d: 3 }}>
      <!-- Switching models: the layer strip and caption cross-fade as a whole instead of “morphing” model A's layer 20 into model B's layer 20 -->
      {#key model.id}<div class="detail-in" in:fade={t(2)}>
      <div class="strip-head">
        <span class="strip-title">{s.stripTitle(model.name)}</span>
        <a class="src" href={model.configUrl} target="_blank" rel="noopener">{s.stripSource}</a>
      </div>
      <div class="strip" role="img" aria-label={s.stripAria(model.layers, legend.map(([p, n]) => s.stripItem(nameOf(p), n)).join(s.stripListSep))}>
        {#each layers as l, i}<span data-k={l} title={s.layerTitle(i + 1, nameOf(l))} style="background: {tone[l] ?? 'var(--fig-ink)'}"></span>{/each}
      </div>
      {#if model.loop}
        <div class="strip-mark" style="--a: {model.loop.from / layers.length}; --b: {model.loop.to / layers.length}">
          <span class="bracket"></span><span class="bl">{s.loopMark(model.loop.from + 1, model.loop.to, model.loop.passes)}</span>
        </div>
      {:else if model.id === 'deepseek-v4.1-flash'}
        <div class="strip-mark split"><span class="half-l">{s.encoder}</span><span class="half-l">{s.decoder}</span></div>
      {/if}
      <div class="strip-foot">
        <ul class="legend">
          {#each legend as [p, n]}
            <li><span class="sw" data-k={p} style="background: {tone[p] ?? 'var(--fig-ink)'}"></span><a href={href(pageOf(p))}>{nameOf(p)}</a><span class="num">{s.layerCount(n)}</span>{#if toneLabel[p]}<span class="kind">{toneLabel[p]}</span>{/if}</li>
          {/each}
        </ul>
        <span class="dir">{s.direction(model.layers)}</span>
      </div>
      <p class="hl">{model.highlight} <a class="src model-link" href={`${base}models/${model.id}/`}>{s.modelConfig}</a></p>
      </div>{/key}
    </div>
  {/if}
</figure>

<style>
  /* First version: a single white card; the title and lead are the site's opening, and the diagram sits directly in the card rather than being split into stacked bands */
  .diagram { display: flex; flex-direction: column; margin: 0; padding: 1.75rem clamp(1.25rem, 2.2vw, 2rem) 1.75rem; border-radius: var(--r-lg); background: var(--surface); box-shadow: 0 0 0 1px var(--line), var(--shadow-sm); }
  .head { margin: 0 0 0.5rem; }
  .head h1 { font-size: 2rem; line-height: 1.3; letter-spacing: 0; margin: 0 0 0.7rem; font-weight: 650; color: var(--ink); }
  .lede { margin: 0; font-family: var(--font-serif); font-size: 1.05rem; line-height: 1.9; color: var(--text); text-wrap: pretty; }
  /* The picker is a toolbar row inside this card, not another rounded gray card: only a top rule and whitespace set it apart.
     The first version had a light-gray background here; with a diagram already in the card, another card would mean cards inside cards */
  .models { position: relative; z-index: 2; margin: 0.75rem 0 0.35rem; padding: 0.9rem 0 0; border-top: 1px solid var(--line); }
  .pan-nav { display: none; }
  .canvas { margin: 0 -1rem; }
  .canvas:focus-visible { outline-offset: -3px; }
  .stages text { font-size: 12px; font-weight: 600; fill: var(--fig-text); }
  .stages line { stroke: var(--fig-line); }
  .fig { display: block; width: 100%; height: auto; overflow: visible; font-family: var(--font-ui); }
  a { cursor: pointer; }
  .hit, .dim, g { transition: opacity var(--dur-2) var(--ease-out); }
  /* Block titles are underlined on hover and keyboard focus: even in a static diagram it must be clear what is clickable */
  .hit:hover .cap, .hit:focus-visible .cap { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
  /* Hovering a block dims the others to 0.5: it is clear which block is meant, without the whole diagram flickering */
  .dim { opacity: 0.76; }
  .hit-bg { fill: transparent; transition: fill var(--dur-1) var(--ease-out), stroke var(--dur-1) var(--ease-out); }
  .hit:hover .hit-bg, .hit:focus-visible .hit-bg { fill: var(--brand-wash); stroke: var(--brand-line); }
  .hit:focus-visible { outline: none; }

  .cap { font-size: 14.5px; fill: var(--ink); font-weight: 600; text-anchor: middle; }
  .note { font-size: 13px; fill: var(--fig-text); text-anchor: middle; }
  .stream-note { fill: var(--c-residual-ink); text-anchor: start; font-weight: 600; font-size: 13.5px; }
  .stream-sub { fill: var(--fig-text); text-anchor: start; font-size: 13px; }
  .stream-hit:hover .stream-band, .stream-hit:focus-visible .stream-band { fill: color-mix(in srgb, var(--c-residual) 18%, var(--surface)); }
  .shape { font-size: 13.5px; font-variant-numeric: tabular-nums; fill: var(--fig-ink); }

  .tok { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1; }
  .tok-t { font-family: var(--font-serif); font-size: 15.5px; fill: var(--ink); text-anchor: middle; }
  .cell { fill: var(--fig-ink); }

  .flow { stroke: var(--fig-soft); stroke-width: 1.5; }
  .stream { fill: none; stroke: var(--c-residual); stroke-width: 3; stroke-linecap: round; opacity: 0.85; }
  .stream.fan { stroke-width: 1.25; opacity: 0.55; }
  .stream-band { fill: color-mix(in srgb, var(--c-residual) 10%, var(--surface)); }
  .lane { fill: none; stroke: var(--c-residual); stroke-width: 1.5; opacity: 0.7; stroke-linecap: round; }
  .lane.last { opacity: 1; stroke-width: 1.75; }
  .lane.thin { stroke-width: 0.7; }
  .mvar { font-family: KaTeX_Math, 'Times New Roman', serif; font-style: italic; }
  .flow.thin { stroke-width: 1; stroke: var(--fig-line); }
  .branch { fill: none; stroke: var(--fig-soft); stroke-width: 1.5; stroke-linejoin: round; }
  .branch.thin { stroke-dasharray: 3 3; }

  .layer-box { fill: color-mix(in srgb, var(--fig-fill) 70%, var(--surface)); stroke: var(--fig-line); stroke-dasharray: 4 3; }
  .times-sub { font-size: 12.5px; font-weight: 500; fill: var(--fig-text); }
  .times { font-size: 13.5px; font-weight: 600; fill: var(--fig-ink); text-anchor: end; font-variant-numeric: tabular-nums; }

  .norm { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1.25; }
  .norm-t { font-size: 13px; fill: var(--ink); text-anchor: middle; }
  .op { stroke-width: 1.5; transition: stroke var(--dur-1) var(--ease-out); }
  .op.attn { fill: var(--surface); stroke: var(--fig-soft); }
  .op.ffn { fill: var(--surface); stroke: var(--fig-soft); }
  .hit:hover .op, .hit:focus-visible .op { stroke: var(--brand); }
  .hit:hover .op.split { stroke: var(--fig-soft); }
  .hit:focus-visible .half { stroke: var(--brand); }
  .hit:hover .norm, .hit:focus-visible .norm { stroke: var(--brand); }
  .stream-hit:focus-visible .stream-band { stroke: var(--c-residual); stroke-width: 2; }
  .a-cell { fill: var(--fig-ink); }
  .cell { fill-opacity: 0.75; }
  .op-t { font-size: 15.5px; font-weight: 650; fill: var(--ink); text-anchor: middle; }
  .op-t.sm { font-size: 14px; }
  .op-s { font-size: 13px; fill: var(--fig-text); text-anchor: middle; }
  .op-s.small { font-size: 13px; }
  .op-s.end { text-anchor: end; }
  .op-s.xs { font-size: 12.5px; }
  .half { fill: transparent; }
  .half.on { fill: color-mix(in srgb, var(--brand) 8%, transparent); }
  .divider { stroke: var(--line); stroke-width: 1; stroke-dasharray: 2 2.5; }
  .pos { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1.1; }
  .pos-t { font-size: 13px; fill: var(--ink); text-anchor: middle; }
  .ready-tag { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1; }
  .ready-t { font-size: 13px; fill: var(--ink); text-anchor: middle; font-weight: 600; font-family: var(--font-ui); }
  .hit:hover .ready-tag, .hit:focus-visible .ready-tag { stroke: var(--brand); stroke-width: 1.5; }
  .hit:hover .pos, .hit:focus-visible .pos { stroke: var(--brand); stroke-width: 1.5; }
  .plus { fill: var(--surface); stroke: var(--c-residual); stroke-width: 1.5; }
  .plus-t { font-size: 16px; fill: var(--c-residual); text-anchor: middle; font-weight: 600; }

  .w { font-family: var(--font-serif); font-size: 15px; fill: var(--ink); text-anchor: end; }
  .pbar { fill: var(--fig-ink); fill-opacity: 0.32; }
  .pbar.top { fill-opacity: 0.85; }
  .pbar.other { fill-opacity: 0.12; }
  .w.other { font-family: var(--font-ui); font-size: 13px; fill: var(--fig-text); }
  .pv { font-size: 13px; fill: var(--fig-text); font-variant-numeric: tabular-nums; }

  /* Labels that change on a model switch: the new text fades in (dur-2) over a light-gray background that lingers and then fades out, so readers can see which spots changed.
     Font weight is left alone (bold would widen the label into its neighbors); not ink-green: on this diagram ink-green means “has a written page” */
  .fresh { animation: fresh-in var(--dur-2) var(--ease-out), fresh-mark 1s var(--ease-out); paint-order: stroke; stroke-linejoin: round; }
  @keyframes fresh-in { from { opacity: 0; } }
  @keyframes fresh-mark { 0%, 60% { stroke: var(--fig-fill); stroke-width: 7px; } 100% { stroke: transparent; stroke-width: 7px; } }

  /* The hint text is centered with a fixed three-line height, so it keeps its height as different blocks are hovered and the picker below doesn't jump */
  .hint { order: 1; display: grid; grid-template-columns: auto auto; justify-content: center; align-content: start; column-gap: 0.6rem; row-gap: 0.2rem; height: calc(1.6em * 3 + 0.2rem); overflow: hidden; margin: 0.25rem auto 0; max-width: 62rem; font-size: 0.94rem; line-height: 1.6; text-align: center; }
  .hint-name { grid-row: 1; grid-column: 1; color: var(--ink); font-weight: 650; }
  .hint-tag { grid-row: 1; grid-column: 2; align-self: center; font-size: 0.74rem; padding: 0.1rem 0.55rem; border-radius: 999px; background: var(--wash); color: var(--soft); }
  .hint-q { grid-row: 2; grid-column: 1 / -1; color: var(--soft); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .hint-name.solo { grid-column: 1 / -1; }
  .hint-in { color: var(--ink); }
  .detail { order: 2; margin: 0 clamp(1rem, 2vw, 1.6rem); border-top: 1px solid var(--line); padding-block: var(--space-4); }

  .model-link { white-space: nowrap; text-decoration: underline; text-underline-offset: 0.2em; }
  .strip-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 0.2rem 0.8rem; margin-bottom: 0.5rem; }
  .strip-title { font-size: 0.86rem; font-weight: 600; color: var(--ink); }
  .src { font-size: 0.78rem; color: var(--brand); }
  .strip { display: flex; align-items: flex-end; gap: 2px; height: 24px; }
  .strip span { flex: 1; min-width: 0; height: 100%; border-radius: 2px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fig-ink) 14%, transparent); }
  .strip span[data-k='swa'] { height: 45%; }
  .strip-foot { display: flex; justify-content: space-between; gap: 1rem; margin-top: 0.55rem; font-size: 0.8rem; color: var(--soft); }
  .strip-mark { position: relative; height: 1.5rem; margin-top: 0.35rem; font-size: 0.76rem; color: var(--ink); }
  .strip-mark .bracket { position: absolute; left: calc(var(--a) * 100%); width: calc((var(--b) - var(--a)) * 100%); top: 0; height: 6px; border: 1.5px solid var(--ink); border-top: none; border-radius: 0 0 3px 3px; }
  .strip-mark .bl { position: absolute; left: calc((var(--a) + var(--b)) / 2 * 100%); transform: translateX(-50%); top: 0.45rem; white-space: nowrap; }
  .strip-mark.split { display: grid; grid-template-columns: 1fr 1fr; height: auto; }
  .strip-mark.split .half-l { padding-top: 0.3rem; border-top: 1.5px solid var(--ink); }
  .strip-mark.split .half-l + .half-l { margin-left: 4px; }
  .legend { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.3rem 1.2rem; }
  .legend li { display: inline-flex; align-items: center; gap: 0.4rem; }
  .legend a { color: var(--ink); font-weight: 600; }
  .kind { color: var(--soft); }
  .sw { width: 10px; height: 10px; border-radius: 2px; }
  .sw[data-k='swa'] { height: 5px; align-self: flex-end; margin-bottom: 0.2em; }
  .dir { color: var(--soft); white-space: nowrap; }
  .hl { margin: 1rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.85; color: var(--text); }


  /* Phone-only pieces are hidden by default; the media query at the end swaps the layouts */
  .vflow, .lede-touch { display: none; }
  .pan-hint { flex-basis: 100%; color: var(--soft); font-size: 0.8125rem; }

  @media (max-width: 67rem) {
    /* When the whole diagram doesn't fit: scroll horizontally, with a fade on the right hinting that it can be dragged further */
    .canvas-wrap { position: relative; }
    .canvas-wrap::after { content: ''; position: absolute; inset-block: 0; right: -1rem; width: 2.5rem; pointer-events: none; background: linear-gradient(to right, transparent, var(--surface)); }
    .canvas { overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; }
    .canvas::-webkit-scrollbar { height: 6px; }
    .canvas::-webkit-scrollbar-thumb { background: var(--line); border-radius: 3px; }
    .fig { min-width: 66rem; }
    .pan-nav { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; margin: 0; padding: 0.55rem 1rem; border-top: 1px solid var(--line); }
    .pan-nav button { padding-inline: 0.65rem; }
  }
  @media (hover: none) {
    .lede-pointer { display: none; }
    .lede-touch { display: block; }
  }

  /* Phones: the vertical flow replaces the scrolling SVG; the state caption returns to its DOM place, between picker and flow */
  @media (max-width: 40rem) {
    .diagram { padding: 1.25rem 1rem 1.1rem; border-radius: var(--r-md); }
    .head h1 { font-size: 1.6rem; line-height: 1.35; margin-bottom: 0.55rem; word-break: keep-all; overflow-wrap: anywhere; }
    .lede { font-size: 0.98rem; line-height: 1.85; }
    .lede-pointer { display: none; }
    .lede-touch { display: block; }
    .canvas-wrap, .pan-nav { display: none; }
    .models { margin: 1rem 0 0; padding-top: 0.85rem; }
    .models :global(.chip-btn) { min-height: 44px; }
    .hint { order: 0; display: block; height: auto; min-height: 0; max-width: none; margin: 0.6rem 0 0; font-size: 0.875rem; line-height: 1.65; text-align: start; }
    .hint .hint-name { display: inline; margin-inline-end: 0.5em; }
    .hint .hint-tag { display: inline-block; margin-inline-start: 0.4em; vertical-align: 0.05em; }
    .hint .hint-q { display: block; -webkit-line-clamp: 3; }
    .vflow { display: block; list-style: none; margin: 1rem 0 0; padding: 0; }
    .detail { margin-inline: 0; }
    .strip { gap: 1px; }
    .strip-foot { flex-direction: column; gap: var(--space-2); }
  }

  /* ——— Vertical flow (phones) ———
     Every block is a link drawn as a card with a chevron, so it is clear what can be tapped (44px minimum height).
     --rail is the x of the residual stream, measured from each step's left edge; the connectors between steps sit on it,
     so the stream visibly runs from Embedding through every layer down to the output. */
  .vflow { --rail: 1.15rem; --v-gap: 1.1rem; font-family: var(--font-ui); }
  .v-step { position: relative; }
  .v-step + .v-step { margin-top: var(--v-gap); }
  /* Connector from the previous step: gray before and after the stream, purple where it is the residual stream */
  .v-step + .v-step::before { content: ''; position: absolute; left: var(--rail); top: calc(-1 * var(--v-gap)); height: var(--v-gap); border-left: 1.5px solid var(--fig-soft); transform: translateX(-50%); }
  .v-step + .v-step::after { content: ''; position: absolute; left: var(--rail); top: -6px; width: 6px; height: 6px; border-right: 1.5px solid var(--fig-soft); border-bottom: 1.5px solid var(--fig-soft); transform: translate(-50%, -50%) rotate(45deg); }
  .v-layers::before, .v-out::before { border-left-color: var(--c-residual) !important; }
  .v-layers::after, .v-out::after { border-color: var(--c-residual) !important; }

  .v-node, .v-op, .v-op.split > a, .v-norm, .v-tag, .v-stream {
    -webkit-tap-highlight-color: transparent;
    transition: border-color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out);
  }
  .v-node, .v-op, .v-op.split, .v-norm, .v-tag { border: 1px solid color-mix(in srgb, var(--fig-soft) 70%, var(--surface)); background: var(--surface); color: var(--ink); }
  .v-node { display: flex; flex-direction: column; gap: 0.5rem; padding: 0.7rem 0.8rem 0.75rem; border-radius: 10px; }
  .v-top { display: flex; align-items: center; gap: 0.6rem; min-height: 1.6rem; }
  .v-title { font-size: 0.95rem; font-weight: 650; color: var(--ink); }
  .v-meta { color: var(--fig-ink); font-size: 0.875rem; font-variant-numeric: tabular-nums; }
  .v-note { color: var(--fig-text); font-size: 0.8125rem; line-height: 1.5; }
  /* Chevron: the link affordance, pushed to the right edge of each card */
  .v-go { flex: none; display: grid; place-items: center; width: 1rem; height: 1rem; margin-inline-start: auto; color: var(--soft); }
  .v-go::before { content: ''; width: 6px; height: 6px; border-right: 1.5px solid currentColor; border-top: 1.5px solid currentColor; transform: translateX(-2px) rotate(45deg); }

  .v-toks { display: flex; flex-wrap: wrap; gap: 0.3rem; }
  .v-tok { padding: 0.18rem 0.55rem; border: 1px solid var(--fig-soft); border-radius: 4px; font-family: var(--font-serif); font-size: 0.95rem; line-height: 1.4; color: var(--ink); background: var(--surface); }
  .v-vecs { display: grid; gap: 4px; }
  .v-vec { display: flex; gap: 3px; }
  .v-vec i { width: 0.7rem; height: 0.7rem; border-radius: 2px; background: var(--fig-ink); }

  /* The repeated layers: the same dashed light-gray box as the SVG, with the layer count at the top right */
  .v-layers { padding: 0.65rem 0.7rem 0.7rem 0; border: 1px dashed var(--fig-line); border-radius: 12px; background: color-mix(in srgb, var(--fig-fill) 70%, var(--surface)); }
  .v-layer-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.2rem 0.75rem; padding-inline-start: calc(var(--rail) + 1.1rem); margin-bottom: 0.6rem; }
  .v-layer-title { font-size: 0.875rem; font-weight: 650; color: var(--ink); }
  .v-times { font-size: 0.875rem; font-weight: 600; color: var(--fig-ink); font-variant-numeric: tabular-nums; }
  /* The trunk: a light-purple band with the stream line in the middle, the same band as in the SVG */
  .v-trunk { position: relative; display: grid; gap: 0.55rem; padding-inline-start: calc(var(--rail) + 1.1rem); }
  .v-trunk::before { content: ''; position: absolute; left: var(--rail); top: -0.6rem; bottom: -0.7rem; width: 0.7rem; border-radius: 999px; background: color-mix(in srgb, var(--c-residual) 12%, var(--surface)); transform: translateX(-50%); }
  .v-trunk::after { content: ''; position: absolute; left: var(--rail); top: -0.6rem; bottom: -0.7rem; border-left: 1.75px solid var(--c-residual); transform: translateX(-50%); }
  .v-stream { display: grid; gap: 0.1rem; padding: 0.35rem 0.5rem; margin-inline-start: -0.5rem; border-radius: 8px; }
  .v-stream-t { color: var(--c-residual-ink); font-size: 0.875rem; font-weight: 600; line-height: 1.5; }
  .v-stream-s { color: var(--fig-text); font-size: 0.8125rem; line-height: 1.5; }
  .v-row { position: relative; }
  /* A branch leaves the stream to the right: Norm → block */
  .v-branch { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 0.6rem; }
  .v-branch::before { content: ''; position: absolute; left: calc(-1.1rem); top: 1.375rem; width: 1.1rem; border-top: 1.5px solid var(--fig-soft); }
  .v-out .v-branch::before { display: none; }
  .v-norm { display: grid; place-items: center; min-width: 3.4rem; min-height: 2.75rem; padding: 0 0.55rem; border-radius: 7px; font-size: 0.8125rem; color: var(--ink); position: relative; }
  .v-norm::after { content: ''; position: absolute; right: -0.6rem; top: 50%; width: 0.6rem; border-top: 1.5px solid var(--fig-soft); }
  .v-col { display: grid; gap: 0.45rem; min-width: 0; }
  .v-op, .v-op.split > a { display: flex; align-items: center; gap: 0.6rem; min-height: 2.75rem; padding: 0.5rem 0.75rem; color: var(--ink); }
  .v-op { border-radius: 9px; }
  .v-op.split { display: grid; border-radius: 9px; overflow: hidden; }
  .v-op.split > a + a { border-top: 1px dashed var(--line); }
  .v-op-txt { display: grid; gap: 0.05rem; min-width: 0; }
  .v-op-t { font-size: 0.95rem; font-weight: 650; line-height: 1.4; }
  .v-op-s { color: var(--fig-text); font-size: 0.8125rem; line-height: 1.5; }
  .v-op-note { color: var(--fig-text); font-size: 0.8125rem; line-height: 1.5; }
  .v-tags { display: flex; flex-wrap: wrap; gap: 0.4rem; }
  .v-tag { display: inline-flex; align-items: center; min-height: 2.75rem; padding: 0 0.75rem; border-radius: 999px; font-size: 0.8125rem; color: var(--ink); }
  /* Added back to the stream: ⊕ sits on the rail, the words say what it does */
  .v-add { display: flex; align-items: center; min-height: 1.6rem; color: var(--fig-text); font-size: 0.8125rem; }
  .v-plus { position: absolute; left: calc(-1.1rem - 0.8rem + 0px); top: 50%; display: grid; place-items: center; width: 1.6rem; height: 1.6rem; margin-left: 0; border: 1.5px solid var(--c-residual); border-radius: 50%; background: var(--surface); color: var(--c-residual); font-weight: 600; font-size: 0.95rem; line-height: 1; transform: translateY(-50%); z-index: 1; }
  .v-out { display: grid; gap: 0.45rem; }
  .v-lead { padding-inline-start: calc(var(--rail) + 1.1rem); color: var(--fig-text); font-size: 0.8125rem; }
  .v-out .v-branch { padding-inline-start: 0; }

  .v-probs { display: grid; gap: 0.35rem; }
  .v-p { display: grid; grid-template-columns: 3.5rem minmax(0, 1fr) 2.6rem; align-items: center; gap: 0.6rem; }
  .v-w { font-family: var(--font-serif); font-size: 0.9375rem; color: var(--ink); text-align: end; }
  .v-p.other .v-w { font-family: var(--font-ui); font-size: 0.8125rem; color: var(--fig-text); }
  .v-bar { height: 0.8rem; }
  .v-bar i { display: block; height: 100%; border-radius: 2.5px; background: color-mix(in srgb, var(--fig-ink) 32%, var(--surface)); }
  .v-p.top .v-bar i { background: color-mix(in srgb, var(--fig-ink) 85%, var(--surface)); }
  .v-p.other .v-bar i { background: color-mix(in srgb, var(--fig-ink) 12%, var(--surface)); }
  .v-pv { color: var(--fig-text); font-size: 0.8125rem; font-variant-numeric: tabular-nums; }

  /* Press and focus: the brand border marks the block about to open */
  .vflow a:active, .vflow a:focus-visible { border-color: var(--brand); background: var(--brand-wash); }
  .vflow a:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
  .v-stream:active, .v-stream:focus-visible { background: color-mix(in srgb, var(--c-residual) 10%, var(--surface)); }
  @media (hover: hover) {
    .vflow a:hover { border-color: var(--brand); }
    .vflow a:hover .v-go { color: var(--brand); }
  }
  /* Changed labels on a model switch: the same light-gray flash as the SVG labels, as a background */
  .fresh-h { animation: fresh-in var(--dur-2) var(--ease-out), fresh-bg 1s var(--ease-out); border-radius: 3px; }
  @keyframes fresh-bg { 0%, 60% { background: var(--fig-fill); box-shadow: 0 0 0 3px var(--fig-fill); } 100% { background: transparent; box-shadow: 0 0 0 3px transparent; } }
</style>
