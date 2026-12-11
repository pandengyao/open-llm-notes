async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fig = document.querySelector('figure.gqa'); fig.scrollIntoView({ block: 'start' }); await sleep(1500);
  const btns = fig.querySelectorAll('.pick .chip-btn');
  const slot = () => [...fig.querySelectorAll('.slot')].map((g) => Math.round(new DOMMatrix(getComputedStyle(g).transform).e));
  const a = slot().slice(0, 4).join(',');
  btns[2].click(); await sleep(140); const mid = slot().slice(0, 4).join(','); await sleep(300); const b = slot().slice(0, 4).join(',');
  const leads = fig.querySelectorAll('.slot.lead').length;
  return { a, mid, b, leads, state: fig.querySelector('.state').textContent.trim().slice(0, 30) };
}
