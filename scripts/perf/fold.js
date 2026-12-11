async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  localStorage.removeItem('llmu-side-fold2');
  const d = document.querySelector('details[data-fold="structure/attention/sparse"]');
  const body = d.querySelector(':scope > summary + *');
  const s = d.querySelector(':scope > summary');
  const h = () => Math.round(body.getBoundingClientRect().height);
  const h0 = h();
  const ts = []; let on = true; const loop = (t) => { ts.push(t); if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  s.click(); await sleep(80); const hMid = h(); s.click(); await sleep(60); const hBack = h(); await sleep(250); const hEnd = h();
  s.click(); await sleep(300); const closed = { h: h(), open: d.open, saved: localStorage.getItem('llmu-side-fold2') };
  s.click(); await sleep(300); on = false;
  const dd = ts.slice(1).map((t, i) => t - ts[i]);
  return { h0, hMid, hBack, hEnd, closed, reopen: { h: h(), open: d.open }, worst: +Math.max(...dd).toFixed(1), frames: dd.length };
}
