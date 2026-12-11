async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  localStorage.removeItem('llmu-side-w'); document.documentElement.style.removeProperty('--sidebar');
  const rz = document.querySelector('.resizer'); const side = document.getElementById('sidebar');
  const r = rz.getBoundingClientRect(); const x0 = r.left + 6, y = 300;
  const ev = (type, x) => rz.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, isPrimary: true, button: 0, buttons: 1 }));
  const w0 = side.getBoundingClientRect().width;
  const ts = []; let on = true; const loop = (t) => { ts.push(t); if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  ev('pointerdown', x0); await sleep(16);
  const wDown = side.getBoundingClientRect().width;
  const track = [];
  for (let i = 1; i <= 20; i++) { ev('pointermove', x0 + i * 6); await sleep(16); track.push(Math.round(side.getBoundingClientRect().width)); }
  ev('pointerup', x0 + 120); await sleep(30);
  const saved = localStorage.getItem('llmu-side-w');
  rz.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  await sleep(400); on = false;
  const d = ts.slice(1).map((t, i) => t - ts[i]);
  return { w0, wDown, track: track.join(','), saved, after: side.getBoundingClientRect().width, worst: +Math.max(...d).toFixed(1) };
}
