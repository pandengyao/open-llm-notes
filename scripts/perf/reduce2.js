async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await sleep(1500);
  const pg = document.querySelector('.content .page');
  const l0 = Math.round(pg.getBoundingClientRect().left); document.getElementById('side-toggle').click();
  const l1 = Math.round(pg.getBoundingClientRect().left); const anims = document.getAnimations().length;
  document.getElementById('side-toggle').click();
  const fig = document.querySelector('figure.kv'); fig.scrollIntoView(); await sleep(500);
  const band = fig.querySelector('.band'); const b0 = getComputedStyle(band).transform;
  fig.querySelector('.next-btn').click(); await sleep(30); const b1 = getComputedStyle(band).transform;
  return { l0, l1, anims, b0, b1 };
}
