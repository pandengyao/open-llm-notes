async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fig = document.querySelector('.diagram'); await sleep(1500);
  const btn = (n) => [...fig.querySelectorAll('.picker .row > .m-btn')].find((b) => b.textContent.trim() === n);
  const res = [];
  for (const n of ['DeepSeek-V4.1-Flash', 'Qwen3.8-27B', 'Kimi K3.1 Pro']) {
    const ts = []; let on = true; const loop = (t) => { ts.push(t); if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop); await sleep(50);
    btn(n).click(); await sleep(450); on = false; const d = ts.slice(1).map((t, i) => t - ts[i]);
    res.push(+Math.max(...d).toFixed(1));
    btn('通用结构').click(); await sleep(500);
  }
  return res;
}
