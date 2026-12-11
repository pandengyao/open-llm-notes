async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fig = document.querySelector('figure.merge'); fig.scrollIntoView({ block: 'start' }); await sleep(1500);
  const out = {};
  fig.querySelector('.reveal').click(); await sleep(60);
  const bar = fig.querySelector('.bar'); out.growMid = bar && getComputedStyle(bar).transform;
  out.coverOp = fig.querySelector('.cover') ? getComputedStyle(fig.querySelector('.cover')).opacity : 'gone';
  await sleep(500); out.focus = document.activeElement?.className; out.bars = fig.querySelectorAll('.bar').length;
  const tabs = fig.querySelectorAll('[role=tab]'); tabs[0].focus();
  tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await sleep(60);
  out.tabNow = document.activeElement?.textContent; out.rowsetOp = getComputedStyle(fig.querySelector('.rowset')).opacity;
  const b2 = fig.querySelector('.bar'); out.growAfterTab = b2 && getComputedStyle(b2).animationName;
  const h0 = fig.getBoundingClientRect().height; await sleep(300); out.heightStable = Math.round(h0) === Math.round(fig.getBoundingClientRect().height);
  return out;
}
