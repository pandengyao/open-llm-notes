async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await sleep(800);
  const key = (k, o = {}) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...o }));
  document.querySelector('.trigger').focus();
  key('k', { metaKey: true });
  await sleep(40);
  const d = document.querySelector('.dialog');
  const mid = { op: getComputedStyle(d).opacity, tf: getComputedStyle(d).transform };
  await sleep(300);
  const end = { op: getComputedStyle(d).opacity, overflow: document.documentElement.style.overflow, active: document.activeElement?.tagName };
  const hl = document.querySelector('.hl');
  const y0 = hl.style.transform;
  document.querySelector('.dialog input').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await sleep(40);
  const yMid = getComputedStyle(hl).transform;
  await sleep(200);
  const y1 = hl.style.transform;
  const ad = document.querySelector('.dialog input').getAttribute('aria-activedescendant');
  key('Escape');
  await sleep(40);
  const closing = { present: !!document.querySelector('.dialog'), op: document.querySelector('.dialog') ? getComputedStyle(document.querySelector('.dialog')).opacity : null };
  await sleep(250);
  return { mid, end, y0, yMid, y1, ad, closing, gone: !document.querySelector('.dialog'), overflowAfter: document.documentElement.style.overflow, focusBack: document.activeElement?.className };
}
