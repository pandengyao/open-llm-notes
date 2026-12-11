// Runs through the main state changes on the KV cache page in one go and checks the results. Returns { fail: [...], ... }; passes only if fail is empty.
// Usage: node scripts/perf/run.mjs http://localhost:4321/open-llm-notes/kv-cache/ scripts/perf/suite.js
async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fail = [];
  const check = (ok, msg) => { if (!ok) fail.push(msg); };
  // Frame check: if over 17ms, measure the same action again; fail only if both exceed (headless Chrome's compositor occasionally adds a frame, unrelated to the page).
  // Use frameCheck(label, fn, undo?): fn performs one state change, undo reverts it so it can be measured again
  const retried = [];
  const frameCheck = async (label, fn, undo) => {
    let w = await frames(fn);
    if (w > 17 && undo) { await undo(); await sleep(300); retried.push(`${label} ${w.toFixed(1)}ms`); w = await frames(fn); }
    check(w <= 17, `${label}: longest frame ${w.toFixed(1)}ms`);
  };
  const frames = async (fn, wait = 450) => {
    const ts = []; let on = true; const loop = (t) => { ts.push(t); if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    await sleep(80); const start = ts.length; await fn(); await sleep(wait); on = false;
    const d = ts.slice(start).map((t, i) => t - ts[start + i - 1]); return Math.max(...d);
  };
  await sleep(1500);
  // pick a model via the model picker: click it directly if it is in the featured row, otherwise open "all models" first
  const pickIn = async (root, name) => {
    const b = [...root.querySelectorAll('.picker .row > .m-btn')].find((x) => x.textContent.trim() === name);
    if (b) { b.click(); return; }
    root.querySelector('.picker .more').click(); await new Promise((r) => setTimeout(r, 260));
    [...root.querySelectorAll('.picker .opt')].find((x) => x.textContent.trim() === name).click(); await new Promise((r) => setTimeout(r, 160));
  };
  const page = () => document.querySelector('.content .page');
  const side = document.getElementById('sidebar');
  const x = () => Math.round(page().getBoundingClientRect().left);

  // sidebar collapse and expand: full frame rate, continuous position (no more than 60px between consecutive frames), ending in the right place
  const x0 = x();
  const track = []; let tr = true; const tl = () => { track.push(x()); if (tr) requestAnimationFrame(tl); };
  let w = await frames(async () => { requestAnimationFrame(tl); document.getElementById('side-toggle').click(); });
  tr = false;
  check(w <= 17, `collapse sidebar: longest frame ${w.toFixed(1)}ms`);
  const jumps = track.slice(1).map((v, i) => Math.abs(v - track[i]));
  check(Math.max(...jumps) <= 60, `content jumped ${Math.max(...jumps)}px in one frame while collapsing`);
  check(document.documentElement.dataset.side === 'closed' && x() < x0, `content did not shift left after collapsing (${x0} → ${x()})`);
  w = await frames(async () => document.getElementById('side-toggle').click());
  check(w <= 17, `expand sidebar: longest frame ${w.toFixed(1)}ms`);
  check(Math.abs(x() - x0) <= 1, `content did not return to its original position after expanding (${x()} vs ${x0})`);

  // real drag of the sidebar width: follows the pointer, saved only on release
  localStorage.removeItem('llmu-side-w');
  const rz = side.querySelector('.resizer').getBoundingClientRect();
  const sw0 = side.getBoundingClientRect().width;
  w = await frames(() => window.__drag(rz.left + 4, 300, rz.left + 4 + 100, 20), 200);
  const sw1 = side.getBoundingClientRect().width;
  check(Math.abs(sw1 - sw0 - 100) <= 2, `width changed by ${Math.round(sw1 - sw0)}px after a 100px drag`);
  check(localStorage.getItem('llmu-side-w') === String(Math.round(sw1)), 'width not saved after release');
  check(w <= 17, `drag width: longest frame ${w.toFixed(1)}ms`);
  side.querySelector('.resizer').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await sleep(400);
  check(Math.abs(side.getBoundingClientRect().width - sw0) <= 1, 'double-click did not restore the default width');

  // step-through figure, rapid clicks: full frame rate, correct step count
  const fig = document.querySelector('figure.kv'); fig.scrollIntoView({ block: 'start' }); await sleep(600);
  w = await frames(async () => { for (let i = 0; i < 4; i++) { fig.querySelector('.next-btn').click(); await sleep(80); } });
  check(w <= 17, `step figure rapid clicks: longest frame ${w.toFixed(1)}ms`);
  check(fig.querySelectorAll('.row.redo').length === 7, `step 4 should have 7 recomputed rows, got ${fig.querySelectorAll('.row.redo').length}`);

  // calculator model switch: full frame rate; small values shown in their real units
  const calc = document.getElementById('kv-calc'); calc.scrollIntoView({ block: 'start' }); await sleep(600);
  w = await frames(async () => { for (const n of ['DeepSeek-V4.1-Flash', 'Kimi K3.1 Pro']) { await pickIn(calc, n); await sleep(120); } });
  check(w <= 17, `calculator model switch: longest frame ${w.toFixed(1)}ms`);
  await frameCheck('calculator: pick model from "all models"', () => pickIn(calc, 'DeepSeek-V4-Pro'), () => pickIn(calc, 'Kimi K3.1 Pro'));
  // V4.1-Flash is now a featured model: click it directly and check that small values are shown in their real units
  await pickIn(calc, 'DeepSeek-V4.1-Flash'); await sleep(400);
  check([...calc.querySelectorAll('.legend li')].some((l) => /24\.0\s*KiB/.test(l.textContent)), 'V4.1-Flash compressor buffer should show 24.0 KiB');

  // collapsible aside in the text: can expand and collapse
  const d = document.querySelector('.prose details.aside'); d.scrollIntoView({ block: 'center' }); await sleep(300);
  d.querySelector('summary').click(); await sleep(300); check(d.open, 'collapsible aside did not expand');
  d.querySelector('summary').click(); await sleep(300); check(!d.open, 'collapsible aside did not collapse');

  return { fail, retried };
}
