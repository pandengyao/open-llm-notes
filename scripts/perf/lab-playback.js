// Run on any standalone lab page. Replay should keep the reader's chosen parameters; only reset should restore the inputs.
async () => {
  const frame = () => new Promise(requestAnimationFrame);
  const controls = document.querySelector('.lab-buttons');
  const [play, back, next, reset] = controls.querySelectorAll('button');
  const input = document.querySelector('.lab-params select');
  const initial = input.selectedIndex;
  const chosen = (initial + 1) % input.options.length;
  input.selectedIndex = chosen;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await frame();
  let steps = 0;
  while (!next.disabled && steps < 200) {
    next.click();
    await frame();
    steps++;
  }
  const fail = [];
  if (!next.disabled || play.textContent.trim() !== '重播') fail.push('no replay offered at the last step');
  play.click();
  await frame();
  if (!back.disabled || play.textContent.trim() !== '暂停' || input.selectedIndex !== chosen) fail.push('replay did not keep the parameters and play from the start');
  play.click();
  await frame();
  if (play.textContent.trim() !== '播放') fail.push('cannot pause');
  reset.click();
  await frame();
  if (!back.disabled || input.selectedIndex !== initial) fail.push('reset did not restore the inputs and step');
  return { steps, fail };
}
