<script lang="ts">
  import { onMount } from 'svelte';
  import { archGroups } from '../../data/models';
  import { fmtBytes } from '../../data/kv';
  import { batchOptions, comparisonMemory, comparisonModels, contextLabel, contextOptions, precisions, presets } from '../../data/comparison';

  let { base }: { base: string } = $props();
  const defaults = { a: presets[0].a, b: presets[0].b, c: '', tokens: 8192, batch: 1, kv: 16, weights: 16 };
  const models = Object.fromEntries(comparisonModels.map((item) => [item.model.id, item]));
  const positions = ['a', 'b', 'c'] as const;
  const bits = precisions.map((option) => option.bits);
  let picked = $state<Record<typeof positions[number], string>>({ a: defaults.a, b: defaults.b, c: defaults.c });
  let tokens = $state(defaults.tokens);
  let batch = $state(defaults.batch);
  let kvBits = $state(defaults.kv);
  let weightBits = $state(defaults.weights);
  let differences = $state(false);
  let mounted = $state(false);
  const fields = [
    { id: 'hidden', label: '隐藏维度' }, { id: 'layers', label: '层数' },
    { id: 'mechanisms', label: '注意力机制' }, { id: 'attention', label: '注意力层型' }, { id: 'heads', label: 'Query 头' }, { id: 'kvHeads', label: 'KV 头' },
    { id: 'headDim', label: '每头维度（K / V）' }, { id: 'cache', label: 'MLA 缓存表示' },
    { id: 'ffn', label: 'FFN 类型' }, { id: 'experts', label: '专家总数 / 路由激活' },
    { id: 'vocab', label: '语言词表大小' }, { id: 'context', label: '配置上下文上限' },
    { id: 'total', label: '总参数量' }, { id: 'active', label: '激活参数量' },
  ] as const;

  let selected = $derived(positions.filter((slot) => picked[slot]).map((slot) => models[picked[slot]]));
  let rows = $derived(fields.map((field) => {
    const values = selected.map((item) => item.rows[field.id]);
    return { ...field, values, different: new Set(values).size > 1 };
  }).filter((field) => !differences || field.different));
  let costs = $derived(selected.map((item) => ({
    current: comparisonMemory(item, tokens, batch, kvBits, weightBits),
    longer: comparisonMemory(item, 2 * tokens, batch, kvBits, weightBits).kv,
  })));

  const fmt = (bytes: number) => {
    const { v, unit } = fmtBytes(bytes);
    return `${v} ${unit}`;
  };
  const valid = (search: URLSearchParams, key: string, allowed: number[], fallback: number) => {
    const value = Number(search.get(key));
    return allowed.includes(value) ? value : fallback;
  };

  function fromAddress() {
    const search = new URLSearchParams(location.search);
    const taken = new Set<string>();
    for (const slot of positions) {
      const wanted = search.get(slot);
      picked[slot] = wanted && Object.hasOwn(models, wanted) && !taken.has(wanted) ? wanted : '';
      if (picked[slot]) taken.add(picked[slot]);
    }
    for (const slot of ['a', 'b'] as const) {
      if (picked[slot]) continue;
      picked[slot] = [defaults[slot], ...Object.keys(models)].find((id) => !taken.has(id))!;
      taken.add(picked[slot]);
    }
    tokens = valid(search, 'tokens', contextOptions, defaults.tokens);
    batch = valid(search, 'batch', batchOptions, defaults.batch);
    kvBits = valid(search, 'kv', bits, defaults.kv);
    weightBits = valid(search, 'weights', bits, defaults.weights);
    differences = search.get('diff') === '1';
  }

  onMount(() => {
    fromAddress();
    mounted = true;
    window.addEventListener('popstate', fromAddress);
    return () => window.removeEventListener('popstate', fromAddress);
  });

  $effect(() => {
    if (!mounted) return;
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({ ...picked, tokens, batch, kv: kvBits, weights: weightBits })) {
      if (value === defaults[key as keyof typeof defaults]) url.searchParams.delete(key);
      else url.searchParams.set(key, String(value));
    }
    if (differences) url.searchParams.set('diff', '1');
    else url.searchParams.delete('diff');
    if (url.href !== location.href) window.history.replaceState(null, '', url);
  });
</script>

<section aria-labelledby="select-title" class="selector">
  <h2 id="select-title">选择模型</h2>
  <div class="presets" role="group" aria-label="常用对照">
    {#each presets as preset (preset.title)}
      <button class="chip-btn" type="button" aria-pressed={picked.a === preset.a && picked.b === preset.b && !picked.c}
        onclick={() => { picked = { a: preset.a, b: preset.b, c: '' }; }}>{preset.title}</button>
    {/each}
  </div>
  <div class="selectors">
    {#each positions as slot}
      <label for={'compare-' + slot}>{#if slot === 'c'}第三个模型（可选）{:else}模型 {slot.toUpperCase()}{/if}
        <select id={'compare-' + slot} bind:value={picked[slot]}>
          {#if slot === 'c'}<option value="">添加模型</option>{/if}
          {#each archGroups as group (group.id)}
            <optgroup label={group.title}>
              {#each comparisonModels.filter((item) => item.model.arch === group.id) as { model } (model.id)}
                <option value={model.id} disabled={positions.some((other) => other !== slot && picked[other] === model.id)}>{model.name}</option>
              {/each}
            </optgroup>
          {/each}
        </select>
      </label>
    {/each}
  </div>
</section>

<section aria-labelledby="cost-title" class="comparison-block">
  <header><h2 id="cost-title">推理成本估算</h2><a href="#estimate-method">公式与假设</a></header>
  <div class="knobs">
    <label for="compare-tokens">每条序列长度 <select id="compare-tokens" bind:value={tokens}>
      {#each contextOptions as value}<option {value}>{contextLabel(value)} token</option>{/each}
    </select></label>
    <label for="compare-batch">并行序列数 <select id="compare-batch" bind:value={batch}>
      {#each batchOptions as value}<option {value}>{value}</option>{/each}
    </select></label>
    <label for="compare-kv">KV 载荷精度 <select id="compare-kv" bind:value={kvBits}>
      {#each precisions as {bits, label}}<option value={bits}>{label}</option>{/each}
    </select></label>
    <label for="compare-weights">权重估算精度 <select id="compare-weights" bind:value={weightBits}>
      {#each precisions as {bits, label}}<option value={bits}>{label}</option>{/each}
    </select></label>
  </div>
  <p class="scope">KV 容量按整组序列计算，各序列同长、前缀独立。乘加量只计 FFN 与路由。实际显存和吞吐还取决于框架、工作负载与硬件。</p>
  <p class="scroll-note">可横向滚动查看各模型。</p>
  <div class="table-window" role="region" aria-label="推理成本估算表" tabindex="0">
    <table>
      <thead><tr><th scope="col">项目</th>{#each selected as item (item.model.id)}<th scope="col">{item.model.short ?? item.model.name}</th>{/each}</tr></thead>
      <tbody>
        <tr><th scope="row">KV · 当前 {contextLabel(tokens)}</th>{#each costs as cost}<td class="cost">{#if cost.current.kv !== null}<b>{fmt(cost.current.kv)}</b>{:else}<span>超出配置上限</span>{/if}</td>{/each}</tr>
        <tr><th scope="row">KV · 长度翻倍</th>{#each costs as cost}<td class="cost">{#if cost.longer !== null}<b>{fmt(cost.longer)}</b><span>{contextLabel(2 * tokens)} token</span>{:else}<span>超出配置上限</span>{/if}</td>{/each}</tr>
        <tr><th scope="row">静态权重</th>{#each costs as cost, i}<td class="cost">{#if cost.current.weights !== null}<b>{fmt(cost.current.weights)}</b>{#if selected[i].evidence?.params?.scope}<span>{selected[i].evidence?.params?.scope}</span>{/if}{:else}<span>参数量待核实</span>{/if}</td>{/each}</tr>
        <tr><th scope="row">每 token 的 FFN 与路由</th>{#each selected as item (item.model.id)}<td class="cost">{#if item.ffnMacs !== null}<b>{(item.ffnMacs / 1e9).toFixed(2)} GMAC</b>{#if item.evidence?.ffn?.note}<span>{item.evidence.ffn.note}</span>{/if}{:else}<span>计算口径待核实</span>{/if}</td>{/each}</tr>
      </tbody>
    </table>
  </div>
</section>

<section aria-labelledby="architecture-title" class="comparison-block">
  <header><h2 id="architecture-title">架构对照</h2><label class="toggle"><input type="checkbox" bind:checked={differences} /> 只看差异</label></header>
  <div class="table-window" role="region" aria-label="架构对照表" tabindex="0">
    <table>
      <thead><tr><th scope="col">规格</th>{#each selected as item (item.model.id)}<th scope="col"><a href={`${base}models/${item.model.id}/`}>{item.model.short ?? item.model.name}</a></th>{/each}</tr></thead>
      <tbody>
        {#each rows as row (row.id)}
          <tr class:changed={row.different}><th scope="row">{row.label}</th>{#each row.values as value}<td>{value}</td>{/each}</tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="scope">混合模型的 Query / KV 头指点积注意力层。MLA 的配置头数和缓存表示分别列出。</p>
</section>

<section class="comparison-block" aria-labelledby="reasons-title">
  <header><h2 id="reasons-title">这些结构为什么影响容量</h2></header>
  <div class="reasons">
    {#each selected as { model, kv, evidence } (model.id)}
      <article>
        <h3><a href={`${base}models/${model.id}/`}>{model.name}</a></h3>
        <p>{kv.why}</p>
        <details>
          <summary>分项口径与来源</summary>
          <ul>{#each kv.parts as part}<li><b>{part.label}</b><span>{part.how}</span></li>{/each}</ul>
          {#if kv.caveat}<p class="scope">{kv.caveat}</p>{/if}
          <p class="sources"><a href={evidence?.config ?? model.configUrl}>配置快照</a>
            {#if kv.source}<a href={kv.source}>缓存实现</a>{/if}
            {#if evidence}<a href={evidence.params?.source ?? evidence.card}>{evidence.params?.exactCount ? '张量索引' : '参数来源'}</a>{/if}
            <a href={`${base}kv-cache/?kv=${model.id}#kv-calc`}>单模型实验</a></p>
        </details>
      </article>
    {/each}
  </div>
</section>

<style>
  h2, h3, p { margin: 0; }
  h2 { font-size: 1.3rem; letter-spacing: -0.02em; }
  h3 { font-size: 1rem; }
  .selector, .comparison-block { margin-block: var(--space-8); }
  .presets { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block: var(--space-3) var(--space-4); }
  .selectors, .knobs { display: grid; gap: var(--space-3); }
  .selectors { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .knobs { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-block: var(--space-4) var(--space-3); }
  label { color: var(--text); display: grid; gap: var(--space-1); font-size: 0.88rem; }
  select { min-height: 2.75rem; width: 100%; font: inherit; padding: var(--space-2); border: 1px solid var(--control-edge); border-radius: var(--r-md); color: var(--control-ink); background: var(--control-bg); }
  select:is(:hover,:focus-visible) { border-color: var(--brand); background: var(--control-hover); }
  header { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: var(--space-2) var(--space-4); }
  header a, .sources a, th a { color: var(--brand); }
  header a, .toggle, .scope, .sources { font-size: 0.88rem; }
  .toggle { display: flex; align-items: center; gap: 0.4rem; }
  .scope { color: var(--soft); line-height: 1.65; margin-block: var(--space-2); }
  .scroll-note { display: none; font-size: 0.82rem; color: var(--soft); }
  .table-window { margin-block: var(--space-3); overflow-x: auto; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); }
  table { width: 100%; border-collapse: collapse; font-size: 0.9rem; line-height: 1.5; }
  th, td { min-width: 9rem; padding: 0.64rem var(--space-3); text-align: start; vertical-align: top; border-bottom: 1px solid var(--line); }
  thead { background: var(--side-bg); color: var(--ink); }
  tbody tr:last-child > * { border-bottom: 0; }
  tr > :first-child { position: sticky; inset-inline-start: 0; min-width: 8.25rem; width: 15%; background: var(--surface); box-shadow: 1px 0 var(--line); }
  thead tr > :first-child { background: var(--side-bg); }
  .changed > th { background: var(--accent-wash); }
  .changed > td { color: var(--ink); }
  .cost b { display: block; font-size: 1.09rem; font-variant-numeric: tabular-nums; }
  .cost span { color: var(--soft); font-size: 0.81rem; }
  .reasons { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: var(--space-4); margin-top: var(--space-3); }
  .reasons article { border-top: 1px solid var(--rule); padding-top: var(--space-3); }
  .reasons p { margin-block: var(--space-2); line-height: 1.65; }
  details { font-size: 0.88rem; }
  summary { color: var(--brand); cursor: pointer; }
  details ul { padding-inline-start: 1.2em; }
  details li { margin-bottom: var(--space-2); }
  details li span { display: block; color: var(--soft); }
  .sources { display: flex; gap: var(--space-3); flex-wrap: wrap; }
  @media (max-width: 43rem) {
    .scroll-note { display: block; }
    .selectors { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .knobs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    th, td { min-width: 8rem; word-break: normal; }
    tr > :first-child { min-width: 6rem; max-width: 6.5rem; }
  }
</style>
