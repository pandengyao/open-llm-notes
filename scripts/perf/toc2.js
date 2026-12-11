async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const links = [...document.querySelectorAll('.toc a')];
  links[4].click(); await sleep(1800);
  const tk = document.getElementById('takeaway');
  return { y: scrollY, max: document.documentElement.scrollHeight - innerHeight, tkTop: tk ? Math.round(tk.getBoundingClientRect().top) : null, ids: [...document.querySelectorAll('.prose h2')].map(h => h.id), cur: document.querySelector('.toc a[aria-current]')?.textContent };
}
