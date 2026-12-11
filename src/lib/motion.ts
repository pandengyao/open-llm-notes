// The JS side of site-wide motion: the same values as --dur-* / --ease-* in global.css.
// Every Web Animations API animation takes its duration and easing from here, and all of them must respect the reduced-motion preference.
export const DUR = { 1: 120, 2: 200, 3: 320 } as const;
export const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  move: 'cubic-bezier(0.4, 0, 0.2, 1)',
} as const;

export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// If the reader turns on reduced motion mid-animation, running animations jump straight to their end state (Svelte transitions and page-script WAAPI are both Web Animations)
if (typeof matchMedia !== 'undefined') {
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    if (e.matches) document.getAnimations().forEach((a) => { try { a.finish(); } catch { a.cancel(); } });
  });
}

// Parameters for Svelte transitions: under reduced motion, only an 80ms fade remains, with no movement
export const t = (d: 1 | 2 | 3) => ({ duration: reduced() ? Math.min(80, DUR[d]) : DUR[d] });

// Easing functions (for Svelte transition and tweened), matching the CSS cubic-bezier curves
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) { const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= (sx(t) - x) / d; }
    return sy(Math.min(1, Math.max(0, t)));
  };
}
export const easeOut = bezier(0.22, 1, 0.36, 1);
export const easeMove = bezier(0.4, 0, 0.2, 1);

// Fade in: used on appearance. y is the starting vertical offset in pixels; 0 under reduced motion
export function appear(_node: Element, { d = 2, y = 0 }: { d?: 1 | 2 | 3; y?: number } = {}) {
  const r = reduced();
  return { duration: r ? 80 : DUR[d], easing: r ? (x: number) => x : easeOut, css: (k: number) => `opacity: ${k}; ${y && !r ? `transform: translateY(${(1 - k) * y}px);` : ''}` };
}
// Expand / collapse height: for blocks inserted into the text, such as a revealed explanation or a details panel, so the content below makes room smoothly
export function reveal(node: HTMLElement, { d = 2 }: { d?: 1 | 2 | 3 } = {}) {
  const r = reduced();
  const h = node.offsetHeight;
  const cs = getComputedStyle(node);
  const mt = parseFloat(cs.marginTop), mb = parseFloat(cs.marginBottom);
  return {
    duration: r ? 80 : DUR[d], easing: r ? (x: number) => x : easeMove,
    css: (k: number) => r ? `opacity: ${k}` : `overflow: hidden; height: ${k * h}px; margin-top: ${k * mt}px; margin-bottom: ${k * mb}px; opacity: ${Math.min(1, k * 1.6)};`,
  };
}
