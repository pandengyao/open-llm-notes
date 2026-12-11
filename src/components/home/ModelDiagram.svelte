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
  // The hover caption only fits two lines: use the first sentence of the essence
  const firstSentence = (t?: string) => t?.match(/^.+?[。？]/)?.[0] ?? t;

  interface Props { parts: Part[]; models: Model[]; base: string; ready: string[] }
  let { parts, models, base, ready }: Props = $props();

  let byId = $derived(Object.fromEntries(parts.map((p) => [p.id, p])));
  // Dev-time self-check: after each model switch, check whether any text overlaps other text or overflows its box. Runs only under npm run dev
  let svgEl: SVGSVGElement | undefined = $state();
  let canvas: HTMLDivElement | undefined = $state();
  const diagramWidth = 1264;
  const stages = [
    { label: '输入', x: 0, target: 'stage-input' },
    { label: 'Transformer 层', x: 325, target: 'stage-transformer' },
    { label: '输出', x: 940, target: 'stage-output' },
  ];
  let activeStage = $state(0);
  function stageOffsets() {
    if (!canvas || !svgEl) return [];
    const max = canvas.scrollWidth - canvas.clientWidth;
    const scale = svgEl.clientWidth / diagramWidth;
    const end = Math.min(max, stages[2].x * scale);
    return [0, Math.min(end * 0.75, stages[1].x * scale), end];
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
  let attnLines = $derived(model ? showKinds.map(nameOf) : ['注意力']);
  let attnSub = $derived.by(() => {
    if (!model) return '词与词交换信息';
    const a = model.attention;
    if (kinds.includes('gated-deltanet') || kinds.includes('kda') || kinds.includes('mamba')) {
      const lin = layers.filter((l) => l === 'gated-deltanet' || l === 'kda' || l === 'mamba').length;
      const other = showKinds.find((k) => k !== 'gated-deltanet' && k !== 'kda' && k !== 'mamba');
      return `${lin} 层${kinds.includes('mamba') ? '状态空间' : '线性'} + ${layers.length - lin} 层 ${other ? nameOf(other) : '标准'}`;
    }
    if (kinds.includes('dsa')) return `MLA + 只看 ${a.indexTopk} 个`;
    if (kinds.includes('mla')) return `缓存 ${a.kvLoraRank} + ${a.ropeDim} 维`;
    if (showKinds.includes('csa2')) return `每层窗口 ${a.slidingWindow} + 远处挑 ${a.indexTopk} 条`;
    if (kinds.includes('csa')) return `按层交替，窗口 ${a.slidingWindow}`;
    if (kinds.includes('swa')) return `窗口 ${a.slidingWindow}，${layers.filter((l) => l === 'swa').length} 层`;
    return `${a.heads} 个 q 头，${a.kvHeads} 组 KV`;
  });
  let ffnLabel = $derived(model ? (model.ffn.parts.includes('moe') ? 'MoE' : model.id.startsWith('gemma') ? 'GeGLU' : 'SwiGLU') : 'FFN');
  let ffnSub = $derived(model?.ffn.experts ? `${model.ffn.experts} 选 ${model.ffn.activeExperts}` : model ? '稠密' : '每个词单独算');
  let ffnSub2 = $derived(model?.ffn.sharedExperts ? '+ 共享专家' : '');
  let ffnNote = $derived(model?.ffn.denseLayers ? `前 ${model.ffn.denseLayers} 层是稠密 FFN` : model?.id === 'deepseek-v4-pro' ? '前 3 层按 token ID 查表选专家' : '');
  let streams = $derived(model?.residual?.streams ?? 1);
  let streamLabel = $derived(model?.residual ? `残差流：每个词从 1 条加宽成 ${model.residual.streams} 条（${model.residual.name}，图中省略混合）` : '残差流：每个词的向量沿着它走完所有层');
  let streamSub = $derived(model?.residual ? '每层从这几条里读、再写回去' : '每层只算一个改动量，在 ⊕ 处加回来');
  let posLabel = $derived(posUnknown ? '位置：未写明' : model && model.position.length === 0 ? '相对位置偏置' : model?.position.includes('nope') ? 'NoPE' : model?.ropeOnly ? (model.id.startsWith('qwen') ? 'mRoPE（部分层）' : model.id.startsWith('gemma') ? 'RoPE（全局层部分维）' : 'RoPE（部分层）') : 'RoPE');
  // The position capsule comes in three sizes by label length; “除以 √d” sits to its right, so a long capsule can only grow leftward
  let pos = $derived(posLabel.length > 8 ? { x: 500, w: 130, c: 565 } : posLabel.length > 4 ? { x: 518, w: 112, c: 574 } : { x: 552, w: 52, c: 578 });
  let nLabel = $derived(model ? (model.loop ? `× ${model.layers} 层（中间 ${model.loop.to - model.loop.from} 层跑 ${model.loop.passes} 遍）` : model.id === 'deepseek-v4.1-flash' ? `× ${model.layers} 层（20 编码 + 20 解码）` : model.blocksNote ? `× ${model.layers} 块（${model.blocksNote.match(/\d+ 个[^，]*块/)?.[0] ?? "另有其他块"}另算）` : `× ${model.layers} 层`) : '× N 层');

  // On a model switch, only labels whose content actually changed are briefly emboldened with a highlight flashing beneath, so readers can see exactly what changed.
  // Not ink-green: on this diagram ink-green means “has a written page” (the “除以 √d” label).
  // Each field has its own counter, incremented only on change; {#key} replays the animation based on it.
  let bump = $state({ attn: 0, attnSub: 0, ffn: 0, ffnSub: 0, ffnSub2: 0, ffnNote: 0, stream: 0, pos: 0, n: 0, hidden: 0 });
  let snap: Record<string, string> | null = null;
  // Which blocks' labels changed compared with the previous selection: written into the caption bar, not conveyed by the flash alone
  let changed: { what: string; from: string; to: string }[] = $state([]);
  let prevName = $state('');
  const fieldName: Record<string, string> = { attn: '注意力', attnSub: '层的分配', ffn: 'FFN', ffnSub: '专家', ffnSub2: '共享专家', ffnNote: '稠密层', pos: '位置', n: '层数', stream: '残差流', hidden: '隐藏维度' };
  function pick(id: string) {
    hover = null;
    if (id === modelId) return;
    prevName = model?.name ?? '通用结构';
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
  // Add a space only between a Chinese and an English name
  const sp = (name: string) => (/^[A-Za-z0-9]/.test(name) ? ` ${name} ` : name);
  // Abbreviations in the caption bar: attention shows only the kind name, the residual stream only the count
  const short = (k: string, v: string) => k === 'attn' ? v.replace('|', ' / ').replace(/ \/$/, '') : k === 'stream' ? (v.match(/(\d+) 条（([^，]+)/)?.slice(1, 3).join(' 条 ') ?? '1 条') : k === 'n' ? v.replace(/^× /, '') : v;
  $effect(() => {
    const now: Record<string, string> = { attn: attnLines.join('|'), attnSub, ffn: ffnLabel, ffnSub, ffnSub2: ffnSub2 || '无', ffnNote, stream: streamLabel, pos: posLabel, n: nLabel, hidden: model ? String(model.hidden) : 'd' };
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
        if (fieldName[k] && short(k, snap[k]) !== short(k, now[k])) diff.push({ what: fieldName[k], from: short(k, snap[k]), to: short(k, now[k]) });
      }
      if (any) bump = next as typeof bump;
      changed = diff;
    }
    snap = now;
  });

  const href = (id: string) => `${base}${id}/`;
  const isReady = (id: string) => ready.includes(id);
  const on = (id: string) => () => (hover = id);
  // Hover title: for layers without a page of their own, such as QSA and CSA2, state which class they belong to and which page they link to
  // The residual stream has no component page of its own, so it supplies its own hover caption
  const STREAM_TEXT = '每个词有一个向量，从 Embedding 出来以后沿着这条主干一直走到输出层。每一层的注意力和 FFN 都从主干上读一份（先过 Norm），算出一个改动量，在 ⊕ 处加回主干，而不是把向量整个换掉。所以叫“残差”：每层只学要改多少。';
  const hoverName = (id: string) => {
    if (id === 'residual-stream') return model?.residual ? `残差流（${model.residual.name}：每个词 ${model.residual.streams} 条）` : '残差流';
    if (model && id === 'dsa' && kinds.includes('qsa') && !kinds.includes('dsa')) return 'QSA（Qwen 的按块稀疏注意力，和 DSA 同一类）';
    if (model && id === 'csa' && showKinds.includes('csa2')) return 'CSA2（V4.1 的压缩稀疏注意力，和 CSA 同一类）';
    if (model && id === 'rope' && posUnknown) return 'RoPE（这个模型的 config 有 rope_theta，但没写明注意力层是否使用）';
    if (model && id === 'nope' && model.position.length === 0) return '相对位置偏置（不用 RoPE，归在“不加位置编码”这一页）';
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
    { w: '其他', p: 0.21 },
  ];
  // Vector shading: fixed pseudo-random values
  const shade = (i: number, j: number) => 0.2 + ((Math.sin(i * 12.99 + j * 78.23) * 43758.55) % 1 + 1) % 1 * 0.75;

  // Layout coordinates (viewBox 1120 × 300)
  const Y = 150;            // residual stream height
  const L0 = 336, L1 = 918; // layer box left and right edges
  const TY = 98, TS = 34;   // y of the first of the 5 token rows, and the row spacing
  const lane = (i: number) => Y - 8 + i * 4;  // each word's lane in the residual stream
</script>

<figure class="diagram" aria-labelledby="site-title">
  <figcaption class="head">
    <h1 id="site-title">大模型为什么长成现在这样</h1>
    <p class="lede">从 GPT-2 到 DeepSeek、Qwen、Kimi，大模型的骨架没怎么变，变的是里面的组件：位置编码换成了 RoPE，注意力为了少占显存有了 GQA、MLA 和线性注意力，FFN 换成了每次只用一小部分专家的 MoE。下面是一个词生成出来要经过的每一块：悬停看它回答的问题，点进去就是那一页；也可以换成一个真实模型，看它在每一块上怎么选。</p>
  </figcaption>

  <nav class="pan-nav" aria-label="跳到图中的阶段">
    {#each stages as stage, i}
      <button type="button" class="chip-btn" aria-controls="transformer-canvas" aria-pressed={activeStage === i} onclick={(event) => showStage(i, event)}>{stage.label}</button>
    {/each}
  </nav>
  <div class="canvas-wrap">
  <div class="canvas" id="transformer-canvas" bind:this={canvas} tabindex="0" onscroll={trackStage} onmouseleave={() => (hover = null)} onfocusout={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) hover = null; }} role="group" aria-label="大语言模型的结构图">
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
      <a id="stage-input" href={href('tokenizer')} onmouseenter={on('tokenizer')} onfocus={on('tokenizer')} class="hit" class:dim={isDim(['tokenizer'])} aria-label="分词">
        <rect x="18" y="52" width="112" height="210" rx="10" class="hit-bg" />
        <text x="74" y="76" class="cap">分词</text>
        <text x="74" y="262" class="note">Qwen3 的切法</text>
        {#if model}<text x="74" y="276" class="note">（不随模型变）</text>{/if}
        {#each tokens as t, i}
          <rect x="46" y={TY + i * TS - 11} width="56" height="22" rx="4" class="tok" />
          <text x="74" y={TY + i * TS + 5} class="tok-t">{t}</text>
        {/each}
      </a>

      <!-- 2. Embedding: one row vector per token -->
      <a href={href('embedding')} onmouseenter={on('embedding')} onfocus={on('embedding')} class="hit" class:dim={isDim(['embedding'])} aria-label="Embedding">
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
        {#key bump.n}<text x={L1 - 14} y="50" class="times" class:fresh={bump.n > 0}>{nLabel}</text>{/key}
        <!-- Residual stream: starts at the Embedding output, runs through every layer and finally connects to the output -->
      <a href={href(model?.residual ? 'hyper-connections' : 'residual')} onmouseenter={on('residual-stream')} onfocus={on('residual-stream')} class="hit stream-hit" class:dim={isDim(['residual-stream', 'residual', 'rmsnorm', 'hyper-connections', ...attnIds, ffnId, posId])} aria-label="残差流">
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
        <a id="stage-transformer" href={href('rmsnorm')} onmouseenter={on('rmsnorm')} onfocus={on('rmsnorm')} class="hit" class:dim={isDim(['rmsnorm'])} aria-label="归一化">
          <path d="M 410 {Y - 12} V 98 H 424" class="branch" />
          <rect x="424" y="84" width="46" height="28" rx="6" class="norm" />
          <text x="447" y="102.5" class="norm-t">Norm</text>
        </a>
        <a href={href(attnIds[0])} onmouseenter={on(attnIds[0])} onfocus={on(attnIds[0])} class="hit" class:dim={isDim(attnIds)} aria-label={attnLines[0]}>
          <line x1="470" y1="98" x2="488" y2="98" class="branch" marker-end="url(#md-arrow)" />
          <rect x="490" y="62" width="176" height="72" rx="9" class="op attn" class:split={attnLines.length > 1} />
          {#if attnLines.length > 1}<rect x="491" y="63" width="174" height="35" rx="8" class="half" class:on={hover === attnIds[0]} />{/if}
          {#each Array(model ? 0 : 5) as _, r}
            {#each Array(5) as _, c}
              {#if c <= r}<rect x={502 + c * 8} y={78 + r * 8} width="6.4" height="6.4" rx="1.2" class="a-cell" style="fill-opacity: {0.25 + shade(r, c + 3) * 0.75}" />{/if}
            {/each}
          {/each}
          {#key bump.attn}
            {#if attnLines.length > 1}
              <text x="578" y="88" class="op-t sm" class:fresh={bump.attn > 0}>{attnLines[0]}</text>
            {:else}
              <text x={model ? 578 : 590} y="95" class="op-t" class:fresh={bump.attn > 0}>{attnLines[0]}</text>
            {/if}
          {/key}
          {#if attnLines.length < 2}
            {#key bump.attnSub}
              <text x={model ? 578 : 590} y="114" class="op-s" class:fresh={bump.attnSub > 0}>{attnSub}</text>
            {/key}
          {/if}
          <path d="M 666 98 H 690 V {Y - 14}" class="branch" marker-end="url(#md-arrow)" />
        </a>
        <a href={href('attention-scaling')} onmouseenter={on('attention-scaling')} onfocus={on('attention-scaling')} class="hit" class:dim={isDim(['attention-scaling', ...attnIds])} aria-label="为什么要除以 √d">
          <rect x="636" y="38" width="58" height="16" rx="8" class="ready-tag" />
          <text x="665" y="50" class="ready-t">除以 √d</text>
          <line x1="650" y1="54" x2="650" y2="62" class="branch thin" />
        </a>
        {#if attnLines.length > 1}
          <a href={href(attnIds[1])} onmouseenter={on(attnIds[1])} onfocus={on(attnIds[1])} class="hit" class:dim={isDim(attnIds)} aria-label={attnLines[1]}>
            <rect x="491" y="98" width="174" height="35" rx="8" class="half" class:on={hover === attnIds[1]} />
            <line x1="502" y1="98" x2="654" y2="98" class="divider" />
            {#key bump.attn}<text x="578" y="113" class="op-t sm" class:fresh={bump.attn > 0}>{attnLines[1]}</text>{/key}
            {#key bump.attnSub}<text x="578" y="127" class="op-s xs" class:fresh={bump.attnSub > 0}>{attnSub}</text>{/key}
          </a>
        {/if}
        <a href={href(posId)} onmouseenter={on(posId)} onfocus={on(posId)} class="hit" class:dim={isDim([posId])} aria-label="位置编码">
          <rect x={pos.x} y="38" width={pos.w} height="16" rx="8" class="pos" />
          {#key bump.pos}<text x={pos.c} y="50" class="pos-t" class:fresh={bump.pos > 0}>{posLabel}</text>{/key}
          <line x1={pos.c} y1="54" x2={pos.c} y2="62" class="branch thin" />
        </a>
        <circle cx="690" cy={Y} r="13" class="plus" />
        <text x="690" y={Y + 4.5} class="plus-t">+</text>

        <!-- FFN branch: mirrors the attention branch, below the trunk -->
        <a href={href('rmsnorm')} onmouseenter={on('rmsnorm')} onfocus={on('rmsnorm')} class="hit" class:dim={isDim(['rmsnorm'])} aria-label="归一化">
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
        <a href={href('rmsnorm')} onmouseenter={on('rmsnorm')} onfocus={on('rmsnorm')} id="stage-output" class="hit" aria-label="输出前归一化">
          <rect x="968" y={Y - 14} width="46" height="28" rx="6" class="norm" />
          <text x="991" y={Y + 4.5} class="norm-t">Norm</text>
        </a>
        <line x1="1014" y1={Y} x2="1028" y2={Y} class="branch" marker-end="url(#md-arrow)" />
        <a href={href('lm-head')} onmouseenter={on('lm-head')} onfocus={on('lm-head')} class="hit" aria-label="输出层">
          <rect x="1030" y={Y - 18} width="66" height="36" rx="8" class="op ffn" />
          <text x="1063" y={Y + 5} class="op-t">输出层</text>
        </a>
        <text x="1063" y={Y + 32} class="op-s small">d → 词表分数</text>
        <text x="1028" y={Y - 30} class="note">只取最后一个词“本”</text>
      </g>
      <a href={href('sampling')} onmouseenter={on('sampling')} onfocus={on('sampling')} class="hit" class:dim={isDim(['sampling'])} aria-label="采样">
        <rect x="1104" y="52" width="148" height="210" rx="10" class="hit-bg" />
        <line x1="1096" y1={Y} x2="1110" y2={Y} class="branch" marker-end="url(#md-arrow)" />
        <text x="1178" y="76" class="cap">下一个词</text>
        {#each probs as p, i}
          {@const y = 100 + i * 24}
          <text x="1154" y={y + 11} class="w" class:other={i === probs.length - 1}>{p.w}</text>
          <rect x="1160" y={y} width={p.p * 100} height="13" rx="2.5" class="pbar" class:top={i === 0} class:other={i === probs.length - 1} />
          <text x={1166 + p.p * 100} y={y + 11} class="pv">{Math.round(p.p * 100)}%</text>
        {/each}
        <text x="1178" y="246" class="note">softmax 后的示意概率</text>
      </a>
    </svg>
  </div>
  </div>

  <p class="hint" aria-live="polite">
    {#if hover && (byId[hover] || hover === 'residual-stream')}
      {@const own = hover === 'residual-stream' ? undefined : model ? partNote(model, hover, layers) : undefined}
      <span class="hint-name" class:solo={!isReady(hover)}>{hoverName(hover)}</span>
      {#if own}<span class="hint-q"><span class="hint-in">在 {model?.name} 里：</span>{own}</span>{:else if hover === 'residual-stream'}<span class="hint-q">{STREAM_TEXT}</span>{:else}<span class="hint-q">{firstSentence(essence[hover]?.text) ?? byId[hover].question}</span>{/if}
      {#if isReady(hover)}<span class="hint-tag ok">点击阅读</span>{/if}
    {:else if model}
      <span class="hint-name solo">现在显示的是 {model.name}</span>
      {#if changed.length && prevName === '通用结构'}
        <span class="hint-q">图上标了浅灰底的是它和通用结构不同的地方：注意力用 <span class="hint-in">{attnLines.join(' / ')}</span>、FFN 用 <span class="hint-in">{ffnLabel}</span>、共 <span class="hint-in">{model.layers} {model.blocksNote ? '个处理前文的块' : '层'}</span>。</span>
      {:else if changed.length}
        <span class="hint-q">和{sp(prevName)}比：{#each changed.slice(0, 4) as c, i}{i ? '；' : ''}{c.what} <span class="hint-in">{c.from} → {c.to}</span>{/each}{changed.length > 4 ? `；另有 ${changed.length - 4} 处` : ''}。</span>
      {:else if prevName}
        <span class="hint-q">和{sp(prevName)}比，图上的标签没有变。</span>
      {:else}
        <span class="hint-q">图中显示该模型的注意力、FFN 和位置编码配置。</span>
      {/if}
    {:else}
      <span class="hint-q">{prevName ? `已从 ${prevName} 切回通用结构。` : '这是大多数模型共有的结构。'}</span>
    {/if}
  </p>

  <div class="models">
    <ModelPicker value={modelId} onpick={pick} general />
  </div>

  {#if model}
    <div class="detail" transition:reveal={{ d: 3 }}>
      <!-- Switching models: the layer strip and caption cross-fade as a whole instead of “morphing” model A's layer 20 into model B's layer 20 -->
      {#key model.id}<div class="detail-in" in:fade={t(2)}>
      <div class="strip-head">
        <span class="strip-title">{model.name} 每一层的注意力</span>
        <a class="src" href={model.configUrl} target="_blank" rel="noopener">数据来自 config.json</a>
      </div>
      <div class="strip" role="img" aria-label="{model.layers} 层：{legend.map(([p, n]) => `${nameOf(p)} ${n} 层`).join('，')}">
        {#each layers as l, i}<span data-k={l} title="第 {i + 1} 层：{nameOf(l)}" style="background: {tone[l] ?? 'var(--fig-ink)'}"></span>{/each}
      </div>
      {#if model.loop}
        <div class="strip-mark" style="--a: {model.loop.from / layers.length}; --b: {model.loop.to / layers.length}">
          <span class="bracket"></span><span class="bl">第 {model.loop.from + 1}–{model.loop.to} 层跑 {model.loop.passes} 遍</span>
        </div>
      {:else if model.id === 'deepseek-v4.1-flash'}
        <div class="strip-mark split"><span class="half-l">编码器：第 1–20 层</span><span class="half-l">解码器：第 21–40 层</span></div>
      {/if}
      <div class="strip-foot">
        <ul class="legend">
          {#each legend as [p, n]}
            <li><span class="sw" data-k={p} style="background: {tone[p] ?? 'var(--fig-ink)'}"></span><a href={href(pageOf(p))}>{nameOf(p)}</a><span class="num">{n} 层</span>{#if toneLabel[p]}<span class="kind">{toneLabel[p]}</span>{/if}</li>
          {/each}
        </ul>
        <span class="dir">第 1 层 → 第 {model.layers} 层</span>
      </div>
      <p class="hl">{model.highlight} <a class="src model-link" href={`${base}models/${model.id}/`}>查看模型配置</a></p>
      </div>{/key}
    </div>
  {/if}
</figure>

<style>
  /* First version: a single white card; the title and lead are the site's opening, and the diagram sits directly in the card rather than being split into stacked bands */
  .diagram { margin: 0; padding: 1.75rem 2rem 1.75rem; border-radius: var(--r-lg); background: var(--surface); box-shadow: 0 0 0 1px var(--line), var(--shadow-sm); }
  .head { margin: 0 0 0.5rem; }
  .head h1 { font-size: 2rem; line-height: 1.3; letter-spacing: 0; margin: 0 0 0.7rem; font-weight: 650; color: var(--ink); }
  .lede { margin: 0; font-family: var(--font-serif); font-size: 1.05rem; line-height: 1.9; color: var(--text); text-wrap: pretty; }
  /* The picker is a toolbar row inside this card, not another rounded gray card: only a top rule and whitespace set it apart.
     The first version had a light-gray background here; with a diagram already in the card, another card would mean cards inside cards */
  .models { position: relative; z-index: 2; margin-top: 0.75rem; padding: 0.9rem 0 0; border-top: 1px solid var(--line); }
  .pan-nav { display: none; }
  .canvas { margin: 0 -0.5rem; }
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

  .cap { font-size: 13px; fill: var(--ink); font-weight: 600; text-anchor: middle; }
  .note { font-size: 12px; fill: var(--fig-text); text-anchor: middle; }
  .stream-note { fill: var(--c-residual-ink); text-anchor: start; font-weight: 600; }
  .stream-sub { fill: var(--fig-text); text-anchor: start; font-size: 11.5px; }
  .stream-hit:hover .stream-band, .stream-hit:focus-visible .stream-band { fill: color-mix(in srgb, var(--c-residual) 18%, var(--surface)); }
  .shape { font-size: 12.5px; font-variant-numeric: tabular-nums; fill: var(--fig-ink); }

  .tok { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1; }
  .tok-t { font-size: 14px !important; }
  .tok-t { font-family: var(--font-serif); font-size: 15px; fill: var(--ink); text-anchor: middle; }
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
  .times { font-size: 13px; font-weight: 600; fill: var(--fig-ink); text-anchor: end; font-variant-numeric: tabular-nums; }

  .norm { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1.25; }
  .norm-t { font-size: 12px; fill: var(--ink); text-anchor: middle; }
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
  .op-t { font-size: 14px; font-weight: 650; fill: var(--ink); text-anchor: middle; }
  .op-t.sm { font-size: 13px; }
  .op-s { font-size: 11.5px; fill: var(--fig-text); text-anchor: middle; }
  .op-s.small { font-size: 11.5px; }
  .op-s.end { text-anchor: end; }
  .op-s.xs { font-size: 10.5px; }
  .half { fill: transparent; }
  .half.on { fill: color-mix(in srgb, var(--brand) 8%, transparent); }
  .divider { stroke: var(--line); stroke-width: 1; stroke-dasharray: 2 2.5; }
  .pos { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1.1; }
  .pos-t { font-size: 11px; fill: var(--ink); text-anchor: middle; }
  .ready-tag { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1; }
  .ready-t { font-size: 11px; fill: var(--ink); text-anchor: middle; font-weight: 600; font-family: var(--font-ui); }
  .hit:hover .ready-tag, .hit:focus-visible .ready-tag { stroke: var(--brand); stroke-width: 1.5; }
  .hit:hover .pos, .hit:focus-visible .pos { stroke: var(--brand); stroke-width: 1.5; }
  .plus { fill: var(--surface); stroke: var(--c-residual); stroke-width: 1.5; }
  .plus-t { font-size: 15px; fill: var(--c-residual); text-anchor: middle; font-weight: 600; }

  .w { font-family: var(--font-serif); font-size: 14px; fill: var(--ink); text-anchor: end; }
  .pbar { fill: var(--fig-ink); fill-opacity: 0.32; }
  .pbar.top { fill-opacity: 0.85; }
  .pbar.other { fill-opacity: 0.12; }
  .w.other { font-family: var(--font-ui); font-size: 12px; fill: var(--fig-text); }
  .pv { font-size: 11.5px; fill: var(--fig-text); font-variant-numeric: tabular-nums; }

  /* Labels that change on a model switch: the new text fades in (dur-2) over a light-gray background that lingers and then fades out, so readers can see which spots changed.
     Font weight is left alone (bold would widen the label into its neighbors); not ink-green: on this diagram ink-green means “has a written page” */
  .fresh { animation: fresh-in var(--dur-2) var(--ease-out), fresh-mark 1s var(--ease-out); paint-order: stroke; stroke-linejoin: round; }
  @keyframes fresh-in { from { opacity: 0; } }
  @keyframes fresh-mark { 0%, 60% { stroke: var(--fig-fill); stroke-width: 7px; } 100% { stroke: transparent; stroke-width: 7px; } }

  /* The hint text is centered with a fixed three-line height, so it keeps its height as different blocks are hovered and the picker below doesn't jump */
  .hint { display: grid; grid-template-columns: auto auto; justify-content: center; align-content: start; column-gap: 0.6rem; row-gap: 0.2rem; height: calc(1.6em * 3 + 0.2rem); overflow: hidden; margin: 0 auto; max-width: 62rem; font-size: 0.94rem; line-height: 1.6; text-align: center; }
  .hint-name { grid-row: 1; grid-column: 1; color: var(--ink); font-weight: 650; }
  .hint-tag { grid-row: 1; grid-column: 2; align-self: center; font-size: 0.74rem; padding: 0.1rem 0.55rem; border-radius: 999px; background: var(--wash); color: var(--soft); }
  .hint-q { grid-row: 2; grid-column: 1 / -1; color: var(--soft); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .hint-name.solo { grid-column: 1 / -1; }
  .hint-in { color: var(--ink); }
  .detail { margin: 0 clamp(1rem, 2vw, 1.6rem); border-top: 1px solid var(--line); padding-block: var(--space-4); }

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


  @media (max-width: 67rem) {
    /* When the whole diagram doesn't fit on a narrow screen: scroll horizontally, with a fade on the right hinting that it can be dragged further */
    .canvas-wrap { position: relative; }
    .canvas-wrap::after { content: ''; position: absolute; inset-block: 0; right: -0.5rem; width: 2.5rem; pointer-events: none; background: linear-gradient(to right, transparent, var(--surface)); }
    .canvas { overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; }
    .canvas::-webkit-scrollbar { height: 6px; }
    .canvas::-webkit-scrollbar-thumb { background: var(--line); border-radius: 3px; }
    .fig { min-width: 66rem; }
    .pan-nav { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; margin: 0; padding: 0.55rem 1rem; border-top: 1px solid var(--line); }
    .pan-nav button { padding-inline: 0.65rem; }
    .pan-nav::after { content: '图比屏幕宽，左右拖动或点上面的阶段'; flex-basis: 100%; color: var(--soft); font-size: 0.78rem; }
  }
  @media (max-width: 39rem) {
    .pan-nav button, .models :global(.chip-btn) { min-height: 44px; }
    .hint { min-height: 6.3rem; }
    .strip { gap: 1px; }
    .strip-foot { flex-direction: column; gap: var(--space-2); }
  }
</style>
