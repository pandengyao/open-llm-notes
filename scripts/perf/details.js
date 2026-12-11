async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const d = document.querySelector('.prose details.aside'); d.scrollIntoView({ block: 'center' }); await sleep(800);
  const h = () => Math.round(d.getBoundingClientRect().height);
  const s = d.querySelector('summary'); const h0 = h();
  s.click(); await sleep(80); const mid = h(); await sleep(250); const open = { h: h(), open: d.open };
  s.click(); await sleep(60); const back = h(); s.click(); await sleep(300); const reopened = { h: h(), open: d.open };
  s.click(); await sleep(300);
  const how = document.querySelector('.how'); how.scrollIntoView({ block: 'center' }); await sleep(300); how.querySelector('summary').click(); await sleep(300);
  return { h0, mid, open, back, reopened, closed: { h: h(), open: d.open }, how: how.open };
}
