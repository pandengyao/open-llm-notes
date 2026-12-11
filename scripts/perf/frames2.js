// Frame check (same standard as scripts/perf/suite.js): each action is run once as a warm-up (the first click may need to download font subsets for new glyphs),
// then measured; if it exceeds 20ms it is measured again, and only fails if both exceed. Measured 2026-11-27: idle headless Chrome frame intervals have a median of 16.7ms and a max of 17.7ms
// (vsync jitter), so 17-20ms is not a dropped frame; a dropped frame is around 33ms. With reduced motion (REDUCE=1), also checks for translate/scale animations.
async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { window.scrollTo(0, y); await sleep(100); }
  await sleep(800);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moving = new Set();
  const frames = async (fn, ms = 450) => {
    let last = performance.now(), worst = 0, going = true;
    const loop = (async () => {
      while (going) {
        await new Promise((r) => requestAnimationFrame(r)); const n = performance.now(); worst = Math.max(worst, n - last); last = n;
        if (reduce) for (const a of document.getAnimations()) {
          const dur = a.effect?.getComputedTiming?.().duration ?? 0; if (typeof dur === 'number' && dur <= 1) continue;
          const kf = a.effect?.getKeyframes ? a.effect.getKeyframes() : [];
          const tgt = a.effect?.target; const cls = tgt ? (typeof tgt.className === 'string' ? tgt.className : tgt.className?.baseVal) : '';
          if (kf.some((k) => (k.transform && k.transform !== 'none') || k.translate || k.scale)) moving.add('anim:' + cls);
          if (a.transitionProperty && /^(transform|translate|scale|rotate|width|height|left|top|right|bottom|x|y|cx|cy|r|inset)$/.test(a.transitionProperty)) moving.add('transition:' + a.transitionProperty + ':' + cls);
        }
      }
    })();
    await fn(); await sleep(ms); going = false; await loop;
    return Math.round(worst * 10) / 10;
  };
  const out = [], fail = [];
  for (const el of document.querySelectorAll('astro-island')) {
    const name = (el.getAttribute('component-url') || '').split('/').pop().replace(/\..*$/, '');
    if (/Search|Predict/.test(name)) continue;
    el.scrollIntoView({ block: 'center' }); await sleep(400);
    moving.clear();
    const acts = [];
    for (const b of [...el.querySelectorAll('button:not([disabled])')].filter((b) => b.offsetParent).slice(0, 14))
      acts.push({ label: 'click ' + (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 16), fn: async () => b.click() });
    for (const s of el.querySelectorAll('input[type=range]')) {
      const rc = s.getBoundingClientRect(); if (!rc.width) continue; const y = rc.top + rc.height / 2;
      acts.push({ label: 'drag', fn: async () => { await window.__drag(rc.left + 4, y, rc.right - 4, 24); await window.__drag(rc.right - 4, y, rc.left + 4, 24); } });
    }
    for (const a of acts) await frames(a.fn, 250); // warm-up
    let worst = 0; const slow = [];
    for (const a of acts) {
      let w = await frames(a.fn);
      if (w > 20) { const w2 = await frames(a.fn); if (w2 > 20) slow.push(`${a.label} ${w}/${w2}ms`); w = Math.min(w, w2); }
      worst = Math.max(worst, w);
    }
    const rec = { name, actions: acts.length, worst };
    if (slow.length) { rec.slow = slow; fail.push(`${name}: ${slow.join('; ')}`); }
    if (reduce && moving.size) { rec.moving = [...moving].slice(0, 4); fail.push(`${name} still moves with reduced motion: ${rec.moving.join(', ')}`); }
    out.push(rec);
  }
  return { reduce, out, fail };
}
