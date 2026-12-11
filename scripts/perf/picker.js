// Home page model picker: featured buttons, opening the "all models" panel, search, keyboard selection, focus after closing, and the featured row. Returns { fail: [...] }
async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
  const frames = async (fn, wait = 400) => { const ts = []; let on = true; const loop = (t) => { ts.push(t); if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop); await sleep(80); const s0 = ts.length; await fn(); await sleep(wait); on = false; const d = ts.slice(s0).map((t, i) => t - ts[s0 + i - 1]); return Math.max(...d); };
  await sleep(1500);
  // Frame check: if over 17ms, measure the same action again; fail only if both exceed (headless Chrome's compositor occasionally adds a frame, unrelated to the page)
  const retried = [];
  const frameCheck = async (label, fn, undo) => {
    let w = await frames(fn);
    if (w > 17 && undo) { await undo(); await sleep(300); retried.push(`${label} ${w.toFixed(1)}ms`); w = await frames(fn); }
    check(w <= 17, `${label}: longest frame ${w.toFixed(1)}ms`);
  };
  const root = document.querySelector('.diagram .picker');
  const more = root.querySelector('.more');
  const h0 = document.querySelector('.diagram').getBoundingClientRect().height;
  await frameCheck('open panel', async () => more.click(), async () => { root.querySelector('.panel')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  const panel = root.querySelector('.panel');
  check(!!panel, 'panel did not open');
  check(document.activeElement === panel?.querySelector('input'), 'focus is not in the search box after opening');
  check(Math.abs(document.querySelector('.diagram').getBoundingClientRect().height - h0) < 1, 'opening the panel made the diagram taller');
  const input = panel.querySelector('input');
  input.value = 'mistral'; input.dispatchEvent(new Event('input', { bubbles: true })); await sleep(60);
  const opts = [...panel.querySelectorAll('.opt')].map((o) => o.textContent.trim());
  check(opts.length === 1 && opts[0] === 'Mistral Large 4', `search for mistral returned ${opts.join(',')}`);
  input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); await sleep(60);
  const key = (k) => panel.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  key('ArrowDown'); key('ArrowDown'); await sleep(30);
  const act = panel.querySelector('.opt.act')?.textContent.trim();
  key('Enter'); await sleep(350);
  check(!root.querySelector('.panel'), 'panel did not close after Enter');
  check(document.activeElement === more, 'focus did not return to the "all models" button after closing');
  const sel = root.querySelector('.m-btn[aria-checked="true"]')?.textContent.trim();
  check(sel === act, `selected ${sel}, but keyboard was on ${act}`);
  // pick one that isn't featured: it is appended to the end of the featured row
  more.click(); await sleep(250);
  [...root.querySelectorAll('.opt')].find((o) => o.textContent.trim() === 'Hy4').click(); await sleep(350);
  const rowNames = [...root.querySelectorAll('.row > .m-btn')].map((b) => b.textContent.trim());
  check(rowNames.includes('Hy4'), 'Hy4 not visible in the featured row after selecting it');
  check(document.querySelector('.diagram .detail') !== null, 'no layer strip below the diagram after selecting a model');
  // Esc closes it
  more.click(); await sleep(250); panel && root.querySelector('.panel').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(250);
  check(!root.querySelector('.panel'), 'Esc did not close the panel');
  // clicking outside closes it
  more.click(); await sleep(250); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await sleep(250);
  check(!root.querySelector('.panel'), 'clicking outside the panel did not close it');
  return { fail, retried, act, rowNames };
}
