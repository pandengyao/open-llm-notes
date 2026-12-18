<script lang="ts">
  import lens from '../../assets/notes/search.svg?raw';
  import zh from '../../i18n/zh';
  import { guide, guideLookup } from '../../data/model-files';
  // Top-bar search: finds components, models, experiments and paths by name, full name and question. Opens with ⌘K or /.
  // The index is small (a few dozen entries), so it is filtered right in the browser; no search service needed.
  // State changes: the backdrop fades in and the panel drops 6px from above (dur-2); on close it fades out faster (dur-1).
  // The selected item's background is a separate highlight plate that slides to the new row on arrow keys (dur-1); a new query is a new result set, so the highlight lands directly on the first row.
  import { fade } from 'svelte/transition';
  import { appear, t } from '../../lib/motion';

  interface Item { title: string; sub: string; q: string; extra?: string; href: string; kind: string; domain?: string; ready?: boolean }
  let { items }: { items: Item[] } = $props();

  let open = $state(false);
  let query = $state('');
  const filters = ['全部', '组件', '模型', '实验', '路径'] as const;
  let filter = $state<(typeof filters)[number]>('全部');
  let active = $state(0);
  let input: HTMLInputElement | undefined = $state();
  // Whether this highlight change is a move up or down within the same result set: slide only if so, otherwise jump straight into place
  let glide = $state(false);

  // Scoring: name prefix 4, name or full name contains 3, question contains 2, short answer or aliases contain 1; ties go to pages with a complete write-up
  // With no input, list the finished write-ups first, then a few models, so readers have somewhere to go as soon as it opens
  let results = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const pool = filter === '全部' ? items : items.filter((it) => it.kind === filter);
    if (!q) {
      if (filter !== '全部') return pool;
      return [...pool.filter((it) => it.ready).slice(0, 6), ...pool.filter((it) => it.kind === '模型').slice(0, 4)];
    }
    const ranked = pool
      .map((it) => {
        const ti = it.title.toLowerCase();
        const score = ti.startsWith(q) ? 4 : (ti + ' ' + it.sub.toLowerCase()).includes(q) ? 3 : it.q.toLowerCase().includes(q) ? 2 : (it.extra ?? '').toLowerCase().includes(q) ? 1 : 0;
        return { it, score: score && score + (it.ready ? 0.5 : 0) };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.it);
    const file = filter === '全部' && guideLookup(q);
    if (file) {
      // An exact filename can also have a finished article. Keep it first.
      ranked.splice(file.id ? 1 : 0, 0, {
        kind: '专题', title: guide.title, sub: file.id ? `${query.trim()} · ${guide.status}` : guide.status,
        q: file.question, href: import.meta.env.BASE_URL + guide.path + (file.id ? `#${file.id}` : ''),
      });
    }
    return ranked.slice(0, 10);
  });
  // With no input, two section headings: “文章” (full write-ups) and “热门模型” (popular models)
  const headOf = (i: number) => {
    if (query.trim() || filter !== '全部') return '';
    if (i === 0) return '文章';
    if (results[i].kind === '模型' && results[i - 1]?.kind !== '模型') return '热门模型';
    return '';
  };

  // Remember where focus was before opening and return it after closing; pressing the shortcut while already open must not overwrite that return target
  let opener: HTMLElement | null = null;
  let list: HTMLUListElement | undefined = $state();
  function show() {
    // Reopened mid-exit (the panel is still on screen): focus is still inside the dialog, so it must not become the new return target
    if (!mounted) opener = document.activeElement as HTMLElement | null;
    open = true; glide = false; active = 0;
    queueMicrotask(() => input?.focus());
  }
  function hide() { open = false; }
  // A fragment in the current document does not unload this dialog. Let the
  // browser focus and scroll to the destination instead of refocusing Search.
  function follow(href: string) {
    const dest = new URL(href, location.href);
    if (dest.pathname === location.pathname && dest.search === location.search) {
      opener = null;
      hide();
    }
  }
  // Only once the panel has fully exited: clear the query, unlock background scrolling and return focus; if reopened mid-exit, reverse from the current progress
  let mounted = $state(false);
  $effect(() => { if (open) mounted = true; });
  const cleared = () => { if (open) return; query = ''; filter = '全部'; mounted = false; opener?.focus?.(); };

  // While the dialog is on screen (including mid-exit), the page behind it does not scroll (the scrollbar width is compensated so the page does not jump sideways)
  $effect(() => {
    if (!mounted) return;
    const html = document.documentElement;
    const gap = innerWidth - html.clientWidth;
    html.style.overflow = 'hidden';
    if (gap) html.style.paddingRight = gap + 'px';
    return () => { html.style.overflow = ''; html.style.paddingRight = ''; };
  });

  // Highlight plate position: measure the currently selected row
  let hl = $state({ y: 0, h: 0, on: false });
  $effect(() => {
    const i = active; results; open;
    if (!open || !list) return;
    const a = list.querySelectorAll<HTMLElement>('a[data-i]')[i];
    if (!a) { hl = { y: 0, h: 0, on: false }; return; }
    hl = { y: a.offsetTop, h: a.offsetHeight, on: true };
  });
  // Scroll the selected item into view only on keyboard moves; mouse hover does not scroll, so the list doesn't chase the pointer
  let byKey = false;
  $effect(() => {
    const i = active;
    if (open && byKey) list?.querySelectorAll('a[data-i]')[i]?.scrollIntoView({ block: 'nearest' });
    byKey = false;
  });
  function move(i: number, key = false) { glide = true; byKey = key; active = i; }

  function onKey(e: KeyboardEvent) {
    // During pinyin IME composition, Enter commits the text; it does not select a result
    if (e.isComposing || e.keyCode === 229) return;
    const typing = e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(e.target.tagName);
    if (e.defaultPrevented || document.documentElement.hasAttribute('data-drawer')) return;
    if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); show(); }
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); hide(); return; }
    if (e.target !== input) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); move(Math.min(active + 1, results.length - 1), true); }
    if (e.key === 'ArrowUp') { e.preventDefault(); move(Math.max(active - 1, 0), true); }
    if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      const href = results[active].href;
      follow(href);
      location.href = href;
    }
  }
  function cycleFocus(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const controls = (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('input, button');
    const first = controls[0], last = controls[controls.length - 1];
    if (e.shiftKey && e.target === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && e.target === last) { e.preventDefault(); first.focus(); }
  }
  // New query: a new result set, so the highlight lands directly on the first row instead of sliding from the old position
  $effect(() => { query; filter; glide = false; active = 0; list?.scrollTo({ top: 0, behavior: 'instant' }); });
  // Keep the dialog independent of the sticky header and its stacking context.
  function portal(node: HTMLElement) { document.body.appendChild(node); return { destroy() { node.remove(); } }; }
  const rid = (i: number) => `search-opt-${i}`;
</script>

<svelte:window onkeydown={onKey} />

<button type="button" class="trigger" onclick={show} aria-label="搜索组件、模型、实验和路径" aria-haspopup="dialog">
  <span class="lens" aria-hidden="true">{@html lens}</span>
  <span class="label">{zh.shell.searchNotes}</span>
  <kbd aria-hidden="true">/</kbd>
</button>

{#if open}
  <div class="search-layer" use:portal>
    <div class="overlay" role="presentation" onclick={hide} transition:fade={t(2)}></div>
    <div class="dialog-pos">
      <div class="dialog" role="dialog" tabindex="-1" aria-modal="true" aria-label="搜索" onkeydown={cycleFocus} transition:appear={{ d: 2, y: -6 }} onoutroend={cleared}>
        <div class="field">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input bind:this={input} bind:value={query} placeholder="例如：MLA、KV cache、DeepSeek" aria-label="搜索关键词"
            role="combobox" aria-expanded="true" aria-controls="search-list" aria-autocomplete="list" aria-activedescendant={results[active] ? rid(active) : undefined} />
          <button type="button" class="close" onclick={hide} aria-label="关闭搜索"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
        </div>
        <div class="filters" role="group" aria-label="搜索范围">
          {#each filters as item}
            <button type="button" aria-pressed={filter === item} onclick={() => (filter = item)}>{item}</button>
          {/each}
        </div>
        <ul class="results" id="search-list" role="listbox" bind:this={list}>
          <li class="hl" data-domain={results[active]?.domain} class:on={hl.on} class:jump={!glide} aria-hidden="true" style="transform: translateY({hl.y}px); height: {hl.h}px"></li>
          {#each results as r, i (r.href)}
            {#if headOf(i)}<li class="head" role="presentation">{headOf(i)}</li>{/if}
            <li role="option" data-domain={r.domain} id={rid(i)} aria-selected={i === active}>
              <a href={r.href} data-i={i} tabindex="-1" class:active={i === active} onmouseenter={() => move(i)} onmousedown={(e) => e.preventDefault()}
                onclick={e => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) follow(r.href); }}>
                <span class="kind">{r.kind}{#if r.kind === '组件' && !r.ready}<br />简短回答{/if}</span>
                <span class="tt">{r.title}{#if r.sub && r.sub !== r.title}<span class="sub">{r.sub}</span>{/if}</span>
                <span class="q">{r.q}</span>
              </a>
            </li>
          {:else}
            <li class="empty" in:fade={t(1)}>没有找到“{query}”。试试 GQA、缓存或调度，或切换搜索范围。</li>
          {/each}
        </ul>
      </div>
    </div>
  </div>
{/if}

<style>
  .trigger {
    width: 100%; height: 40px; display: flex; align-items: center; gap: 0.55rem;
    padding: 0 0.6rem 0 0.8rem; border: 1px solid var(--line); border-radius: var(--r-pill);
    background: var(--control-bg); color: var(--soft); font: 550 var(--t-ui)/1.5 var(--font-ui); cursor: pointer;
    transition: border-color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out);
  }
  .trigger:hover { border-color: var(--soft); }
  .lens { display: block; flex: none; width: 19px; line-height: 0; }
  .label { flex: 1; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  kbd { font-family: var(--font-ui); font-size: 0.72rem; color: var(--soft); padding: 0.1rem 0.4rem; border: 1px solid var(--line); border-radius: 5px; background: var(--bg); }

  .overlay { position: fixed; inset: 0; z-index: 40; background: rgba(9, 9, 11, 0.35); }
  /* The outer layer handles positioning and horizontal centering, the inner layer handles entry and exit, so their transforms don't conflict */
  .dialog-pos { position: fixed; z-index: 41; top: 12vh; left: 50%; transform: translateX(-50%); width: min(42rem, 92vw); }
  .dialog {
    border-radius: var(--r-lg); background: var(--surface);
    border: 1px solid var(--line); box-shadow: var(--shadow); overflow: hidden;
  }
  .field { display: flex; align-items: center; gap: 0.7rem; padding: 0 1rem; height: 3.25rem; border-bottom: 1px solid var(--line); color: var(--soft); }
  .field:focus-within { border-color: var(--accent); }
  .field input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; font: inherit; font-size: 1rem; color: var(--ink); }
  .results { position: relative; list-style: none; margin: 0; padding: 0.4rem; max-height: min(62dvh, calc(100dvh - 12rem)); overflow-y: auto; }
  .results a { position: relative; z-index: 1; display: grid; grid-template-columns: 2.5rem minmax(0, 1fr); column-gap: 0.75rem; padding: 0.6rem 0.75rem; border-radius: var(--r-sm); }
  .results a:focus-visible { outline-offset: -2px; }
  /* Highlight plate: a background beneath all the results that moves whenever the selected item changes */
  .hl { position: absolute; z-index: 0; top: 0; left: 0.4rem; right: 0.4rem; border-radius: var(--r-sm); background: var(--accent-wash); opacity: 0; pointer-events: none; }
  .hl.on { opacity: 1; border-inline-start: 2px solid var(--accent); }
  .hl { transition: transform var(--dur-1) var(--ease-move), height var(--dur-1) var(--ease-move); }
  .hl.jump { transition: none; }
  .kind { grid-row: 1 / 3; align-self: center; font-size: var(--t-caption); color: var(--soft); }
  [data-domain] .kind { color: var(--accent); }
  .tt { overflow-wrap: anywhere; color: var(--ink); font-weight: 600; font-size: 0.92rem; }
  .sub { font-weight: 400; color: var(--soft); margin-left: 0.5rem; font-size: 0.82rem; }
  .q { font-size: 0.82rem; color: var(--soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .head { padding: 0.55rem 0.75rem 0.25rem; font-size: 0.72rem; font-weight: 600; color: var(--soft); }
  .empty { padding: 1rem; font-size: 0.88rem; color: var(--soft); }
  .filters { display: flex; flex-wrap: wrap; gap: 0.35rem; padding: 0.5rem 0.9rem; border-bottom: 1px solid var(--line); }
  .filters button { background: transparent; border: 1px solid transparent; border-radius: var(--r-sm); color: var(--soft); padding: 0.25rem 0.65rem; font: inherit; font-size: 0.84rem; cursor: pointer; }
  .filters button:hover { color: var(--ink); background: var(--wash); }
  .filters button[aria-pressed='true'] { color: var(--accent); background: var(--accent-wash); border-color: var(--accent-line); }
  .close { display: grid; place-items: center; width: 2rem; height: 2rem; padding: 0; border: 0; border-radius: var(--r-sm); color: var(--soft); background: transparent; cursor: pointer; }
  .close:hover { background: var(--wash); color: var(--ink); }
  @media (max-width: 64rem) {
    .trigger { width: 2.25rem; height: 44px; padding: 0; justify-content: center; border-radius: var(--r-sm); border-color: transparent; background: transparent; }
    .lens { width: 22px; }
    .label, .trigger kbd { display: none; }
  }
  @media (max-width: 35rem) {
    .dialog-pos { top: max(0.9rem, env(safe-area-inset-top)); }
    .results a { grid-template-columns: 2rem minmax(0, 1fr); column-gap: 0.45rem; }
    .results .sub { display: block; margin-left: 0; }
  }
</style>
