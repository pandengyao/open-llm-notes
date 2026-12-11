async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const H = document.documentElement.scrollHeight;
  for (let y = 0; y < H; y += 600) { window.scrollTo(0, y); await sleep(120); }
  await sleep(1500);
  const islands = [...document.querySelectorAll('astro-island')];
  const fail = [];
  const list = islands.map((el) => {
    const url = el.getAttribute('component-url') || '';
    const name = url.split('/').pop().replace(/\?.*$/, '');
    const hydrated = !el.hasAttribute('ssr');
    const r = el.getBoundingClientRect();
    if (!hydrated) fail.push('not hydrated: ' + name);
    if (r.width > 0 && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) fail.push('overflow: ' + name);
    return { name, hydrated, w: Math.round(r.width), h: Math.round(r.height) };
  });
  // KaTeX's radical SVGs and MathML helper elements are wide but clipped and invisible to readers, so they don't count as overflow
  const wide = [...document.querySelectorAll('main *')].filter((e) => !e.closest('.katex') && e.getBoundingClientRect().right > innerWidth + 1).slice(0, 5).map((e) => e.tagName + '.' + e.className);
  if (wide.length) fail.push('page overflow: ' + wide.join(', '));
  return { H, islands: list, fail };
}
