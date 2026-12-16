// Each figure island registers its reset once hydration finishes. The figure itself still owns its initial state.
export function experimentReset(figure: HTMLElement, reset: () => void) {
  const experiment = figure.closest('[data-experiment]');
  const button = experiment?.querySelector<HTMLButtonElement>('[data-experiment-reset]');
  const feedback = experiment?.querySelector<HTMLElement>('[data-experiment-feedback]');
  if (!button || !feedback) return;

  const label = button.textContent;
  let timer = 0;
  const clearFeedback = () => {
    window.clearTimeout(timer);
    timer = 0;
    button.textContent = label;
    feedback.textContent = '';
  };
  // A new selection invalidates "restored" immediately, even during the feedback timeout.
  const changed = () => { if (timer) clearFeedback(); };
  const restore = () => {
    reset();
    button.textContent = '已恢复';
    feedback.textContent = '已恢复默认设置。';
    window.clearTimeout(timer);
    timer = window.setTimeout(clearFeedback, 1800);
  };

  button.hidden = false;
  button.addEventListener('click', restore);
  figure.addEventListener('click', changed);
  figure.addEventListener('input', changed);
  return {
    destroy() {
      figure.removeEventListener('click', changed);
      figure.removeEventListener('input', changed);
      button.removeEventListener('click', restore);
      button.hidden = true;
      clearFeedback();
    },
  };
}
