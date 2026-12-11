async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fig = document.querySelector('figure.kv'); fig.scrollIntoView({ block: 'start' }); await sleep(1500);
  const nextB = fig.querySelector('.next-btn');
  const out = {};
  nextB.click(); await sleep(60);
  const band = fig.querySelector('.band');
  out.bandMid = getComputedStyle(band).transform;
  await sleep(300); out.bandEnd = getComputedStyle(band).transform;
  out.redo = fig.querySelectorAll('.cell.redo').length;
  fig.querySelectorAll('.modes .chip-btn')[1].click(); await sleep(60);
  const c0 = fig.querySelector('.cell.past'); out.pastMidFillOp = c0 && getComputedStyle(c0).fillOpacity;
  await sleep(300); out.pastEnd = c0 && getComputedStyle(c0).fillOpacity;
  out.hatchOn = [...fig.querySelectorAll('.col.cached .hatch')].filter((h) => getComputedStyle(h).opacity === '1').length;
  const ts = []; let on = true; const loop = (t) => { ts.push(t); if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  for (let i = 0; i < 6; i++) { nextB.click(); await sleep(90); }
  await sleep(300); on = false; const d = ts.slice(1).map((t, i) => t - ts[i]);
  out.worst = +Math.max(...d).toFixed(1);
  window.scrollTo(0, fig.getBoundingClientRect().top + scrollY - 20);
  return out;
}
