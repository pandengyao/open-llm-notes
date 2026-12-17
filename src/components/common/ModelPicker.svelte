<script lang="ts">
  // Model picker: shared by the home-page architecture diagram and the KV cache calculator.
  // The diagram uses a single trigger. The calculator keeps its quick choices.
  // Both use the same search panel, keyboard order and editorial selection.
  import { models, featuredModels, archGroups, type Model } from '../../data/models';
  import type { Locale } from '../../i18n';
  import { modelPickerText } from '../../i18n/widgets/ModelPicker';
  import { appear, t } from '../../lib/motion';
  import { fade } from 'svelte/transition';

  interface Props {
    value: string;                       // id of the selected model; '' means “通用结构” (generic architecture)
    onpick: (id: string) => void;
    ids?: string[];                      // list only these models (the calculator lists only those with KV data); defaults to all
    general?: boolean;                   // whether to offer the “通用结构” option
    dropdown?: boolean;
    label: string;                       // label for the calculator quick choices
    locale: Locale;
  }
  let { value, onpick, ids, general = false, dropdown = false, label, locale }: Props = $props();
  const words = $derived(modelPickerText(locale));

  let pool = $derived(ids ? models.filter((m) => ids.includes(m.id)) : models);
  type Option = Pick<Model, 'id' | 'name' | 'short'>;
  const nameOf = (m: Option) => m.short ?? m.name;
  let featured = $derived(featuredModels(pool));
  let current = $derived(pool.find((m) => m.id === value));
  let row = $derived(current && current.featured === undefined ? [...featured, current] : featured);
  let expanded = $state(false);
  // Two quick choices fit next to Generic and All models on a phone. This affects
  // presentation only: no item is ever removed from the radio group.
  let compact = $derived(current && current !== row[0] ? [row[0], current] : row.slice(0, 2));

  let open = $state(false);
  let q = $state('');
  let btn: HTMLButtonElement | undefined = $state();
  let panel: HTMLDivElement | undefined = $state();
  let input: HTMLInputElement | undefined = $state();
  let active = $state(-1);

  let hits = $derived.by(() => {
    const s = q.trim().toLowerCase();
    return s ? pool.filter((m) => (m.name + ' ' + (m.short ?? '') + ' ' + m.family).toLowerCase().includes(s)) : pool;
  });
  // The historical `released` field is the HF repository creation month, not launch day.
  let groups = $derived.by(() => {
    const result: { id: string; title: string; items: Option[] }[] = [];
    if (dropdown && general && words.general.toLowerCase().includes(q.trim().toLowerCase())) {
      result.push({ id: 'general', title: '', items: [{ id: '', name: words.general }] });
    }
    const picks = dropdown ? featuredModels(hits) : [];
    if (picks.length) result.push({ id: 'featured', title: words.featured, items: picks });
    for (const group of archGroups) {
      const items = hits.filter(m => m.arch === group.id && !(dropdown && m.featured !== undefined))
        .sort((a, b) => b.released.localeCompare(a.released));
      if (items.length) result.push({ id: group.id, title: words.group(group), items });
    }
    return result;
  });
  let flat = $derived(groups.flatMap((g) => g.items));

  const uid = $props.id();
  const listId = `${uid}-models`;
  const optionId = (id: string) => `${uid}-${id}`;

  // The popover lives in the browser's top layer, so it is not clipped even inside a narrow-screen experiment canvas.
  let place = $state({ left: 0, edge: 0, height: 384, up: false });
  function measure() {
    if (!btn) return;
    const b = btn.getBoundingClientRect();
    const width = Math.min(34 * parseFloat(getComputedStyle(document.documentElement).fontSize), innerWidth * 0.88);
    const left = Math.max(12, Math.min(b.left, innerWidth - 12 - width));
    const bottom = innerHeight - b.bottom - 20;
    const top = b.top - 20;
    const targetHeight = Math.min(384, innerHeight * 0.72);
    const up = bottom < targetHeight && top > bottom;
    place = { left, edge: up ? innerHeight - b.top + 6 : b.bottom + 6, height: Math.max(110, Math.min(targetHeight, up ? top : bottom)), up };
  }
  function followTrigger() {
    if (!open || !btn) return;
    const { top, bottom } = btn.getBoundingClientRect();
    if (bottom <= 0 || top >= innerHeight) hide(false);
    else measure();
  }
  // Interactive options must be stationary and readable as soon as they open.
  function enterPanel(node: Element) {
    return dropdown ? { duration: 0 } : appear(node, { d: 2, y: place.up ? 4 : -4 });
  }
  function show() {
    measure();
    open = true;
    if (dropdown) active = 0;
    q = '';
    queueMicrotask(() => {
      panel?.showPopover?.();
      input?.focus({ preventScroll: true });
    });
  }
  function hide(back = true) { open = false; if (back) queueMicrotask(() => btn?.focus()); }
  function choose(id: string) { onpick(id); hide(); }
  function radioKey(e: KeyboardEvent) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    const radios = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="radio"]')].filter((button) => button.getClientRects().length);
    const index = radios.indexOf(e.target as HTMLButtonElement);
    if (index < 0) return;
    e.preventDefault();
    const next = radios[(index + step + radios.length) % radios.length];
    next.click();
    next.focus();
  }
  $effect(() => { active = (q || dropdown) ? 0 : Math.max(0, flat.findIndex((m) => m.id === value)); });

  // Enter in the search field commits the active descendant. A focused option
  // handles Enter natively; handling it twice would restore the generic view.
  function onKey(e: KeyboardEvent) {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) { hide(false); return; }
    if (e.key === 'Escape') { e.preventDefault(); hide(); return; }
    if (e.key === 'Enter' && e.target === input && flat[active]) { e.preventDefault(); choose(flat[active].id); return; }
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (step) { e.preventDefault(); active = Math.min(flat.length - 1, Math.max(0, active + step)); panel?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Tab') hide(false);
  }
  // Clicking outside the panel closes it (without pulling focus back to the button: the reader may be clicking something else on the page)
  function outside(e: PointerEvent) {
    if (!open) return;
    const n = e.target as Node;
    if (panel?.contains(n) || btn?.contains(n)) return;
    hide(false);
  }
  const idx = (m: Option) => flat.indexOf(m);
</script>

<svelte:document onpointerdown={outside} />
<svelte:window onresize={followTrigger} onscroll={followTrigger} />

<div class="picker" class:dropdown>
  {#if !dropdown}
    <div class="p-heading">
      <span class="p-title">{label}</span>
      {#if row.length > compact.length}
        <button type="button" class="picks-toggle" aria-expanded={expanded} aria-controls={`${uid}-choices`} onclick={() => (expanded = !expanded)}>
          {expanded ? words.collapse : words.expand(featured.length)}
          <span class="chev" class:up={expanded} aria-hidden="true"></span>
        </button>
      {/if}
    </div>
  {/if}
  <div class="row" id={`${uid}-choices`} class:general class:expanded role={dropdown ? 'group' : 'radiogroup'} aria-label={words.choose} onkeydown={dropdown ? undefined : radioKey}>
    {#if !dropdown}
      {#if general}<button type="button" class="m-btn chip-btn" role="radio" aria-checked={value === ''} tabindex={value === '' ? 0 : -1} onclick={() => onpick('')}>{words.general}</button><span class="sep" aria-hidden="true"></span>{/if}
      {#each row as m (m.id)}
        <button type="button" class="m-btn chip-btn" class:extra={m.featured === undefined} class:overflow-pick={!compact.includes(m)} role="radio" aria-checked={value === m.id} tabindex={value === m.id || (!general && !current && m === row[0]) ? 0 : -1} title={m.name} onclick={() => onpick(m.id)} in:fade={t(2)}>{nameOf(m)}</button>
      {/each}
    {/if}
    <div class="more-wrap">
      <button type="button" class="m-btn chip-btn more" bind:this={btn} aria-haspopup="dialog" aria-expanded={open}
        onkeydown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); show(); } }} onclick={() => (open ? hide() : show())}>
        {#if dropdown}<span class="current">{current?.name ?? words.general}</span><span class="sr-only">{words.choose}</span>
        {:else}{words.all}<span class="n">{pool.length}</span>{/if}<span class="chev" class:up={open} aria-hidden="true"></span>
      </button>
      {#if open}
        <div class="panel" popover="manual" style="left: {place.left}px; {place.up ? 'bottom' : 'top'}: {place.edge}px; max-height: {place.height}px" bind:this={panel} role="dialog" aria-label={words.all} tabindex="-1" onkeydown={onKey} in:enterPanel out:fade={dropdown ? { duration: 0 } : t(1)}>
          <div class="search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input bind:this={input} bind:value={q} placeholder={words.placeholder} aria-label={words.search}
              role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list" aria-activedescendant={flat[active] ? optionId(flat[active].id) : undefined} />
          </div>
          <div class="list" id={listId} role="listbox" aria-label={words.list}>
            {#each groups as g (g.id)}
              <div class="g" data-group={g.id} role="group" aria-label={g.title || words.general}>
                {#if g.title}<p class="g-t">{g.title}</p>{/if}
                <div class="g-items">
                  {#each g.items as m (m.id)}
                    <button type="button" id={optionId(m.id)} role="option" tabindex="-1" data-i={idx(m)} class="opt" class:on={value === m.id} class:act={idx(m) === active}
                      aria-selected={value === m.id} data-model={m.id} onmousemove={() => (active = idx(m))} onclick={() => choose(m.id)}>
                      {dropdown ? m.name : nameOf(m)}
                    </button>
                  {/each}
                </div>
              </div>
            {:else}
              <p class="empty">{words.empty(q)}</p>
            {/each}
          </div>
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .picker { container: picker / inline-size; display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem 0.9rem; }
  .picker.dropdown { container: none; }
  .dropdown .m-btn.more { min-height: 2.75rem; background: var(--control-bg); color: var(--control-ink); border-color: var(--control-edge); border-radius: var(--r-md); gap: .85rem; padding-inline: 1rem; font-weight: 650; box-shadow: 0 1px var(--control-edge); }
  .dropdown .more:is(:hover, :focus-visible, [aria-expanded='true']) { background: var(--accent-wash); border-color: var(--accent); }
  .current { text-align: left; overflow-wrap: anywhere; white-space: normal; }
  .dropdown .opt { transition-property: none !important; min-height: 2.5rem; white-space: normal; overflow-wrap: anywhere; }
  .dropdown .opt.on { border-color: var(--accent); font-weight: 650; }
  .dropdown .opt.on.act { box-shadow: inset 0 0 0 1px var(--accent); }
  @media (max-width: 40rem) {
    .dropdown .m-btn.more { gap: .6rem; padding-inline: .6rem; }
    .dropdown .opt { min-height: 2.75rem; }
    .dropdown .search input { font-size: 1rem; }
  }
  @media (max-width: 21rem) {
    .dropdown .m-btn.more { gap: .4rem; padding-inline: .45rem; }
  }
  .p-heading { display: flex; align-items: center; justify-content: space-between; }
  .picks-toggle { display: none; align-items: center; gap: .55rem; min-height: 2.75rem; padding: 0 .4rem; color: var(--accent); background: none; border: none; border-radius: var(--r-sm); font: 600 var(--t-caption) var(--font-ui); cursor: pointer; }
  .p-title { font-size: var(--t-caption); font-weight: 650; color: var(--ink); white-space: nowrap; }
  .row { display: flex; align-items: center; flex-wrap: wrap; gap: 0.35rem; }
  .sep { width: 1px; height: 18px; margin: 0 0.3rem; background: var(--line); }
  .m-btn.chip-btn { padding-inline: 0.65rem; white-space: nowrap; }
  .more { display: inline-flex; align-items: center; gap: 0.4rem; color: var(--ink); }
  .more[aria-expanded='true'] { border-color: var(--soft); background: var(--wash); }
  .n { font-size: 0.72rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .chev { width: 7px; height: 7px; margin-left: 0.1rem; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: translateY(-1px) rotate(45deg); transition: transform var(--dur-2) var(--ease-move); }
  .chev.up { transform: translateY(1px) rotate(-135deg); }

  .more-wrap { position: relative; }
  .panel { position: fixed; z-index: 30; inset: auto; margin: 0; padding: 0; width: min(34rem, 88vw); color: var(--text); display: flex; flex-direction: column;
    border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); box-shadow: var(--shadow); overflow: hidden; outline: none; }
  .search { display: flex; align-items: center; gap: 0.5rem; padding: 0 0.8rem; height: 2.6rem; border-bottom: 1px solid var(--line); color: var(--soft); flex: none; }
  .search:focus-within { border-color: var(--accent); }
  .search input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; font: inherit; font-size: 0.88rem; color: var(--ink); }
  .list { overflow-y: auto; padding: 0.4rem 0.6rem 0.7rem; }
  .g + .g { margin-top: 0.35rem; }
  .g-t { margin: 0.45rem 0.2rem 0.3rem; font-size: 0.72rem; font-weight: 600; color: var(--soft); }
  .g-items { display: flex; flex-wrap: wrap; gap: 0.3rem; }
  .opt { font: inherit; font-size: 0.82rem; min-height: 32px; padding: 0 0.65rem; border: 1px solid transparent; border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; white-space: nowrap;
    transition: background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out); }
  .opt.act { background: var(--wash); border-color: var(--soft); color: var(--ink); }
  .opt.on { background: var(--accent-wash); border-color: var(--accent-line); color: var(--accent); }
  .opt.on.act { border-color: var(--accent); }
  .empty { margin: 0.6rem 0.2rem; font-size: 0.85rem; color: var(--soft); }
  @container picker (39rem <= width <= 68rem) {
    .row { display: grid; width: 100%; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); }
    .sep { display: none; }
    .m-btn.chip-btn { width: 100%; white-space: normal; min-height: 2.75rem; overflow-wrap: anywhere; }
    .more { justify-content: center; }
  }
  @container picker (width < 39rem) {
    .row:not(.expanded) .overflow-pick { display: none; }
    .p-heading { width: 100%; }
    .picks-toggle { display: inline-flex; }
    .row { display: grid; width: 100%; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch; }
    .row:not(.general):not(.expanded) .more-wrap { grid-column: 1 / -1; }
    .sep { display: none; }
    .m-btn.chip-btn { width: 100%; min-height: 2.75rem; white-space: normal; text-wrap: balance; overflow-wrap: anywhere; }
    .more { justify-content: center; height: 100%; }
  }
</style>
