async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const box = document.querySelector('.predict'); box.scrollIntoView(); await sleep(1500);
  const next = box.closest('astro-island').nextElementSibling; const y0 = Math.round(next.getBoundingClientRect().top);
  box.querySelectorAll('.options button')[0].click(); await sleep(80);
  const yMid = Math.round(next.getBoundingClientRect().top); await sleep(250);
  const y1 = Math.round(next.getBoundingClientRect().top);
  const tags = [...box.querySelectorAll('.tag')].map((t) => t.textContent);
  box.querySelector('.again').click(); await sleep(80); const yBack = Math.round(next.getBoundingClientRect().top); await sleep(250);
  return { y0, yMid, y1, tags, yBack, y2: Math.round(next.getBoundingClientRect().top), focus: document.activeElement?.textContent?.trim().slice(0, 12) };
}
