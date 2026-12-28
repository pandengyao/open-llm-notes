const root = document.documentElement;
const theme = document.querySelector<HTMLButtonElement>('#theme')!;
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('llmu-theme', root.dataset.theme);
  } catch {}
});
const side = document.querySelector<HTMLElement>('#sidebar');
if (side) {
  const rail = document.querySelector<HTMLButtonElement>('#rail')!;
  const open = document.querySelector<HTMLButtonElement>('#menu')!;
  const close = side.querySelector<HTMLButtonElement>('.close-drawer')!;
  const mobile = matchMedia('(max-width:64rem)');
  const modal = () => root.classList.contains('drawer-open');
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
    document
      .querySelectorAll<HTMLElement>('.skip,.mast,.strip,main,footer')
      .forEach((e) => (e.inert = drawer));
    const active = side.querySelector<HTMLElement>('[aria-current]');
    if (shown && active && !active.closest('details:not([open])')) {
      const a = active.getBoundingClientRect(),
        s = side.getBoundingClientRect();
      if (a.bottom > s.bottom - 16 || a.top < s.top + 52) side.scrollTop += a.top - s.top - s.height / 2;
    }
  };
  const toggle = () => {
    if (mobile.matches) {
      root.classList.toggle('drawer-open');
      sync();
      (modal() ? close : open).focus({ preventScroll: true });
    } else {
      if (side.contains(document.activeElement)) rail.focus();
      const hidden = root.classList.toggle('collapsed');
      sync();
      try {
        localStorage.setItem('notes:rail', hidden ? '0' : '1');
      } catch {}
    }
  };
  [rail, open, close, document.querySelector('.scrim')!].forEach((e) =>
    e.addEventListener('click', toggle),
  );
  side.addEventListener('click', (e) => {
    if (modal() && (e.target as HTMLElement).closest('a')) toggle();
  });
  mobile.addEventListener('change', () => {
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
        // Closed details can retain intrinsic height even for inaccessible descendants.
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
  sync();
}
