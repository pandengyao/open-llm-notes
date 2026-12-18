// Scroll state for boxes that scroll sideways (wide tables, figures, rows of presets). The box gets
// data-overflow while its content is wider than it, and data-at-start / data-at-end at either edge.
// Global CSS reads them: .scroll-hint (the swipe hint) shows only while the box overflows, and
// .scroll-fade fades the right edge while more content is hidden there.
// A focusable box also gets tabindex="0" while it overflows, so it can be scrolled from the keyboard.

// Two-headed arrow drawn by code; the hint text next to it comes from the locale resources (t(locale).article)
export const HINT_ICON =
  '<svg viewBox="0 0 20 10" width="20" height="10" aria-hidden="true"><path d="M1 5h18M5 1.5 1.5 5 5 8.5M15 1.5 18.5 5 15 8.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

interface Options { focusable?: boolean; onResize?: () => void; overflows?: () => boolean }

export function trackOverflow(element: HTMLElement, { focusable = false, onResize, overflows }: Options = {}) {
  const edges = () => {
    const max = element.scrollWidth - element.clientWidth;
    const x = Math.abs(element.scrollLeft);
    element.toggleAttribute('data-at-start', x <= 1);
    element.toggleAttribute('data-at-end', x >= max - 1);
  };
  const sync = () => {
    const overflow = overflows ? overflows() : element.scrollWidth > element.clientWidth + 1;
    if (focusable) {
      if (overflow) element.tabIndex = 0;
      else element.removeAttribute('tabindex');
    }
    element.toggleAttribute('data-overflow', overflow);
    onResize?.();
    edges();
  };
  sync();
  element.addEventListener('scroll', edges, { passive: true });
  // A hint or pinned column can itself change a box's size. Do not mutate
  // observed geometry during resize delivery; coalesce child notifications.
  let pending = 0;
  const observer = new ResizeObserver(onResize ? () => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      sync();
    });
  } : sync);
  observer.observe(element);
  // The content can change size without the box changing (a table re-measured, a figure redrawn)
  for (const child of element.children) observer.observe(child);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(pending);
    element.removeEventListener('scroll', edges);
  };
}

// Svelte action: <div use:overflow> or <div use:overflow={{ focusable: true }}>
export function overflow(node: HTMLElement, options?: Options) {
  const stop = trackOverflow(node, options);
  return { destroy: stop };
}
