async () => {
  const pg = () => document.querySelector('.content .page');
  const sd = () => document.getElementById('sidebar');
  const run = async (wait = 450) => {
    const ts = []; let on = true; const loop = (t) => { ts.push(t); if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    await new Promise((r) => setTimeout(r, 60));
    document.getElementById('side-toggle').click();
    const s = []; const iv = setInterval(() => s.push([Math.round(pg().getBoundingClientRect().left), Math.round(sd().getBoundingClientRect().left)]), 30);
    await new Promise((r) => setTimeout(r, wait)); on = false; clearInterval(iv);
    const d = ts.slice(1).map((t, i) => t - ts[i]);
    return { frames: d.length, worst: +Math.max(...d).toFixed(1), samples: s.map((x) => x.join('/')).join(' ') };
  };
  return { close: await run(), open: await run(), interrupt: await run(120), back: await run() };
}
