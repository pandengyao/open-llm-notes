// Text checks for the home page card thumbnails: minimum font size (screen pixels), out of bounds, overlapping text. Returns { fail: [...] }
// Usage: node scripts/perf/run.mjs http://localhost:4321/open-llm-notes/ scripts/perf/thumbs.js 1280 900
// "on-shape" is only a note (text sitting on the edge of a shape, mostly intentional labels), not a failure
async () => {
  await new Promise((r) => setTimeout(r, 800));
  const out = {};
  document.querySelectorAll('.card').forEach((c) => {
    const id = c.id.replace('part-', ''); const svg = c.querySelector('.thumb svg'); if (!svg) return;
    const sb = svg.getBoundingClientRect(); const sc = sb.width / 244;
    const texts = [...svg.querySelectorAll('text')].filter((t) => getComputedStyle(t).display !== 'none' && !t.closest('.aux'));
    const boxes = texts.map((t) => ({ s: t.textContent, b: t.getBBox() }));
    const issues = [];
    let min = 99;
    for (const { s, b } of boxes) {
      min = Math.min(min, parseFloat(getComputedStyle(boxes.length ? texts[boxes.findIndex((x) => x.s === s)] : texts[0]).fontSize) * sc);
      if (b.x < -2 || b.x + b.width > 242 || b.y < -2 || b.y + b.height > 152) issues.push(`out-of-bounds:${s}`);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].b, b = boxes[j].b;
      const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x), oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (ox > 1 && oy > 1) issues.push(`overlap:${boxes[i].s}|${boxes[j].s}`);
    }
    // text overlapping shapes: take the bbox of rect/circle, and report when the text falls inside a shape that isn't the text's own background box
    const shapes = [...svg.querySelectorAll('rect, circle, line, path')].filter((e) => !e.closest('defs'));
    for (const { s, b } of boxes) {
      for (const e of shapes) {
        const r = e.getBBox(); if (r.width < 4 && r.height < 4) continue;
        const contains = r.x <= b.x && r.y <= b.y && r.x + r.width >= b.x + b.width && r.y + r.height >= b.y + b.height;
        const ox = Math.min(r.x + r.width, b.x + b.width) - Math.max(r.x, b.x), oy = Math.min(r.y + r.height, b.y + b.height) - Math.max(r.y, b.y);
        if (!contains && ox > 2 && oy > 2 && e.tagName !== 'line' && e.tagName !== 'path') { issues.push(`on-shape:${s}`); break; }
      }
    }
    out[id] = { min: +min.toFixed(1), issues: [...new Set(issues)].slice(0, 5) };
  });
  const fail = [];
  for (const [id, v] of Object.entries(out)) for (const i of v.issues) if (/^out-of-bounds|^overlap/.test(i)) fail.push(`${id}: ${i}`);
  return { fail, notes: Object.fromEntries(Object.entries(out).filter(([, v]) => v.issues.length)) };
}
