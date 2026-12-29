const root = document.documentElement;
const theme = document.querySelector<HTMLButtonElement>('#theme')!;
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('llmu-theme', root.dataset.theme);
  } catch {}
});

function plainClick(event: MouseEvent) {
  return (
    !event.defaultPrevented &&
    !event.button &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  );
}

// Remember an actual home card click, not a search, pasted URL or arbitrary return parameter.
// The only alternate destination is the catalog-generated home anchor on this page.
const home = document.querySelector<HTMLElement>('#contents');
const back = document.querySelector<HTMLAnchorElement>('.crumb a[data-home]');
const cardKey = 'notes:home-card';
try {
  const card = JSON.parse(sessionStorage.getItem(cardKey) ?? 'null');
  sessionStorage.removeItem(cardKey);
  const referrer = document.referrer ? new URL(document.referrer) : null;
  if (back) {
    const homeUrl = new URL(back.dataset.home!, location.href);
    if (
      referrer?.origin === location.origin &&
      referrer.pathname === homeUrl.pathname &&
      card?.path === location.pathname &&
      Number.isFinite(card.top)
    ) {
      history.replaceState({ ...history.state, homeCardTop: card.top }, '');
    }
    if (Number.isFinite(history.state?.homeCardTop)) {
      back.href = homeUrl.href;
      back.textContent = back.dataset.homeLabel!;
      back.addEventListener('click', (event) => {
        if (plainClick(event)) saveCard(location.pathname, history.state.homeCardTop);
      });
    }
  } else if (
    home &&
    location.hash &&
    referrer?.origin === location.origin &&
    card?.path === referrer.pathname &&
    Number.isFinite(card.top)
  ) {
    // Let native fragment navigation do the scroll, with the card at its earlier visual offset.
    const target = document.getElementById(location.hash.slice(1));
    if (target instanceof HTMLAnchorElement && target.matches('.card') && target.pathname === card.path) {
      const limit = innerHeight - target.offsetHeight;
      const inset = parseFloat(getComputedStyle(target).scrollMarginTop);
      target.style.scrollMarginTop = `${Math.max(inset, Math.min(limit, card.top))}px`;
    }
  }
} catch {
  /* The section link works without tab storage. */
}
function saveCard(path: string, top: number) {
  try {
    sessionStorage.setItem(cardKey, JSON.stringify({ path, top }));
  } catch {}
}
home?.addEventListener('click', (event) => {
  const card = (event.target as Element).closest<HTMLAnchorElement>('a.card');
  if (card && plainClick(event)) saveCard(card.pathname, card.getBoundingClientRect().top);
});

const side = document.querySelector<HTMLElement>('#sidebar');
if (side) {
  const rail = document.querySelector<HTMLButtonElement>('#rail')!;
  const open = document.querySelector<HTMLButtonElement>('#menu')!;
  const close = side.querySelector<HTMLButtonElement>('.close-drawer')!;
  const heading = side.querySelector<HTMLElement>('.side-head')!;
  const mobile = matchMedia('(max-width:64rem)');
  const modal = () => root.classList.contains('drawer-open');
  const section = side.querySelector<HTMLElement>('.side')!.dataset.section;
  const key = () => `notes:scroll:${section}:${mobile.matches ? 'drawer' : 'rail'}`;

  const remember = () => {
    if (!side.offsetHeight) return;
    try {
      sessionStorage.setItem(key(), String(side.scrollTop));
    } catch {}
  };
  const restore = () => {
    try {
      side.scrollTop = Number(sessionStorage.getItem(key()) ?? 0);
    } catch {}
    const active = side.querySelector<HTMLElement>('[aria-current]:not(.overview)');
    if (!active || active.closest('details:not([open])')) return;
    const rect = active.getBoundingClientRect();
    const top = heading.getBoundingClientRect().bottom;
    const bottom = Math.min(innerHeight, side.getBoundingClientRect().bottom);
    if (rect.top < top) side.scrollTop += Math.floor(rect.top - top);
    else if (rect.bottom > bottom) side.scrollTop += Math.ceil(rect.bottom - bottom);
  };
  const sync = () => {
    const drawer = mobile.matches && modal();
    const shown = mobile.matches ? drawer : !root.classList.contains('collapsed');
    rail.setAttribute('aria-expanded', String(shown));
    rail.setAttribute('aria-label', (shown ? rail.dataset.hide : rail.dataset.show)!);
    open.setAttribute('aria-expanded', String(drawer));
    side.inert = !shown;
    if (drawer) {
      side.setAttribute('role', 'dialog');
      side.setAttribute('aria-modal', 'true');
    } else {
      side.removeAttribute('role');
      side.removeAttribute('aria-modal');
    }
    document.querySelectorAll<HTMLElement>('.skip,.mast,main,footer').forEach((e) => (e.inert = drawer));
    if (shown) restore();
  };
  const setDrawer = (shown: boolean) => {
    if (modal()) remember();
    root.classList.toggle('drawer-open', shown);
    sync();
    (shown ? close : open).focus({ preventScroll: true });
  };
  const toggle = () => {
    if (mobile.matches) {
      if (modal()) {
        if (history.state?.notesDrawer) history.back();
        else setDrawer(false);
      } else {
        // Back consumes this entry. Following a link replaces it, leaving the original page intact.
        history.pushState({ ...history.state, notesDrawer: true }, '');
        setDrawer(true);
      }
    } else {
      if (side.contains(document.activeElement)) rail.focus();
      remember();
      const hidden = root.classList.toggle('collapsed');
      sync();
      try {
        localStorage.setItem('notes:rail', hidden ? '0' : '1');
      } catch {}
    }
  };
  window.addEventListener('pagehide', remember);
  window.addEventListener('popstate', () => {
    if (mobile.matches && modal() !== Boolean(history.state?.notesDrawer))
      setDrawer(Boolean(history.state?.notesDrawer));
  });
  [rail, open, close, document.querySelector('.scrim')!].forEach((e) =>
    e.addEventListener('click', toggle),
  );
  side.addEventListener('click', (event) => {
    const link = (event.target as Element).closest('a');
    if (!link || !plainClick(event)) return;
    remember();
    if (modal() && history.state?.notesDrawer && link.origin === location.origin) {
      event.preventDefault();
      if (link.href === location.href) toggle();
      else location.replace(link.href);
    }
  });
  mobile.addEventListener('change', () => {
    if (modal() && history.state?.notesDrawer) history.back();
    root.classList.remove('drawer-open');
    sync();
  });
  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.defaultPrevented) return;
    if (e.key === 'Escape' && modal()) {
      e.preventDefault();
      toggle();
    }
    if (
      e.key === '[' &&
      !e.altKey &&
      !e.metaKey &&
      !e.ctrlKey &&
      !document.querySelector('dialog[open]') &&
      !(e.target as Element).closest('input,textarea,select,[contenteditable]')
    )
      toggle();
    if (modal() && e.key === 'Tab') {
      const items = [...side.querySelectorAll<HTMLElement>('button,summary,a')].filter(
        (e) => !e.matches('details:not([open]) a'),
      );
      const first = items[0],
        last = items.at(-1)!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
      if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  if (mobile.matches && history.state?.notesDrawer) setDrawer(true);
  else sync();
}
