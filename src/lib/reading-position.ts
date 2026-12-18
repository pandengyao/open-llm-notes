interface ReadingPosition {
  url: string;
  width: number;
  block?: { index: number; tag: string; top: number };
  focusId?: string;
  link?: { href: string; index: number };
}

// Anchor to a reading block, not the document's pixel height: fonts and
// interactive figures above it can already be changing during pagehide.
const blocks = () => [...document.querySelectorAll<HTMLElement>('main.knowledge-article > :not(.prose), article.prose.body > *')];
const links = () => [...document.querySelectorAll<HTMLAnchorElement>('main a[href]')];

// There is no pagehide when following an outline link. A browser can resolve
// the original fragment again on Back, even after the reader scrolled away.
// Where available, observe entry changes without intercepting link navigation.
function trackFragments(root: HTMLElement) {
  const nav = window.navigation;
  if (!nav) return;
  const visits = new WeakMap<NavigationHistoryEntry, { top: number; width: number; focus: Element | null }>();
  nav.addEventListener('navigate', event => {
    if (!event.hashChange || !nav.currentEntry) return;
    // The mobile outline closes on selection; its link cannot receive focus
    // again until the reader reopens it. Return to the controlling button.
    const active = document.activeElement;
    const focus = active?.closest('#strip-toc') ? document.getElementById('strip-toc-toggle') : active;
    visits.set(nav.currentEntry, { top: scrollY, width: innerWidth, focus });
    if (event.navigationType === 'traverse') root.classList.remove('article-ready');
  });
  window.addEventListener('hashchange', () => {
    const visit = nav.currentEntry && visits.get(nav.currentEntry);
    if (visit && visit.width === innerWidth) {
      if (Math.abs(scrollY - visit.top) > 1) window.scrollTo({ top: visit.top, behavior: 'instant' });
      if (document.activeElement === document.body && visit.focus instanceof HTMLElement) {
        visit.focus.focus({ preventScroll: true });
      }
    }
    root.classList.add('article-ready');
  });
}

// Use the actual history entry, not a URL-keyed bookmark: two visits to one
// fragment can have different reading positions. Never save form contents.
function remember(root: HTMLElement) {
  const reading: ReadingPosition = { url: location.href, width: innerWidth };
  const items = blocks();
  const line = parseFloat(getComputedStyle(root).scrollPaddingTop);
  const index = items.findIndex(item => item.getBoundingClientRect().bottom > line);
  const item = items[index];
  if (item && scrollY > 0) {
    reading.block = { index, tag: item.tagName, top: item.getBoundingClientRect().top };
  }
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.closest('main')) {
    if (active.id) reading.focusId = active.id;
    else if (active instanceof HTMLAnchorElement) {
      reading.link = { href: active.href, index: links().indexOf(active) };
    }
  }
  try {
    history.replaceState({ ...history.state, reading }, '');
  } catch {
    // A document that is no longer fully active can only use native restoration.
  }
}

function restore(saved: ReadingPosition) {
  const item = saved.block && blocks()[saved.block.index];
  if (saved.block && item?.tagName === saved.block.tag) {
    const delta = item.getBoundingClientRect().top - saved.block.top;
    if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
  }
  if (document.activeElement === document.body) {
    if (saved.focusId) document.getElementById(saved.focusId)?.focus({ preventScroll: true });
    else if (saved.link) {
      const link = links()[saved.link.index];
      if (link?.href === saved.link.href) link.focus({ preventScroll: true });
    }
  }
}

// Native layout can place fragments too early on reload. Respect both the
// sticky header and the target's scroll margin, including end-of-page clamping.
function alignFragment(root: HTMLElement) {
  const target = document.querySelector<HTMLElement>('main :target');
  if (!target) return;
  const inset = parseFloat(getComputedStyle(root).scrollPaddingTop) + parseFloat(getComputedStyle(target).scrollMarginTop);
  const delta = target.getBoundingClientRect().top - inset;
  const atEnd = scrollY + innerHeight >= root.scrollHeight - 1;
  if (delta < -1 || (delta > 1 && !atEnd)) target.scrollIntoView({ block: 'start', behavior: 'instant' });
}

export function trackReadingPosition() {
  const root = document.documentElement;
  trackFragments(root);
  const timing = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const returning = timing?.type === 'back_forward';
  const saved: ReadingPosition | undefined = returning ? history.state?.reading : undefined;
  const fragment = !returning && location.hash;
  const stop = new AbortController();
  if (saved || fragment) {
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange']) {
      window.addEventListener(event, () => stop.abort(), { passive: true, signal: stop.signal });
    }
  }

  window.addEventListener('pagehide', () => {
    stop.abort();
    root.classList.remove('article-ready');
    remember(root);
  });

  window.addEventListener('pageshow', async (event) => {
    await document.fonts.ready;
    await new Promise(requestAnimationFrame);
    // Correct reloads before the first post-font paint. A reconstructed history
    // entry also needs the first resize delivery to place its overflow hints.
    if (saved) await new Promise(requestAnimationFrame);
    root.classList.add('article-ready');
    if (event.persisted || stop.signal.aborted) return;
    stop.abort();
    // Never apply a fragment to a history traversal. Rebuilt documents may
    // need one correction, but a cached document already has its live layout.
    if (fragment && fragment === location.hash) alignFragment(root);
    else if (saved?.url === location.href && saved.width === innerWidth) restore(saved);
  });
}
