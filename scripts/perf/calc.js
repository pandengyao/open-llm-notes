async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fig = document.getElementById('kv-calc'); fig.scrollIntoView({ block: 'start' }); await sleep(1500);
  const bar = fig.querySelector('.bar.main'); const inp = fig.querySelector('#kv-len');
  const sx = () => +(getComputedStyle(bar).transform.match(/matrix\(([^,]+)/)?.[1] ?? 1);
  const out = { s0: sx() };
  // click a model: bar should glide
  [...fig.querySelectorAll('.picker .row > .m-btn')].find((b) => b.textContent.includes('Qwen3.8-27B')).click(); await sleep(80); out.sMid = sx(); await sleep(400); out.sEnd = sx();
  out.ghost = !!fig.querySelector('.ghost');
  // drag: pointerdown then change value; bar should be instant
  inp.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  inp.value = '3'; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(30); out.dragS = sx();
  inp.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(50);
  const ts = []; let on = true; const loop = (t) => { ts.push(t); if (on) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  for (const id of ['DeepSeek-V4.1-Flash', 'Kimi K3.1 Pro', 'gpt-oss-120b', 'Qwen3.8-27B']) { [...fig.querySelectorAll('.picker .row > .m-btn')].find((b) => b.textContent.includes(id)).click(); await sleep(120); }
  await sleep(400); on = false; const d = ts.slice(1).map((t, i) => t - ts[i]);
  out.worst = +Math.max(...d).toFixed(1); out.fitLabel = fig.querySelectorAll('.stat .k')[2].textContent;
  return out;
}
