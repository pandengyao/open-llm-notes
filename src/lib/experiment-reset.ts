// Each figure island registers its reset once hydration finishes. The figure itself still owns its initial state.
export function experimentReset(figure: HTMLElement, reset: () => void) {
  const experiment = figure.closest('[data-experiment]');
  const button = experiment?.querySelector<HTMLButtonElement>('[data-experiment-reset]');
  const feedback = experiment?.querySelector<HTMLElement>('[data-experiment-feedback]');
  if (!button || !feedback) return;

  const label = button.textContent;
  const clearFeedback = () => {
    button.textContent = label;
    feedback.textContent = '';
  };
  let timer = 0;
  const restore = () => {
    reset();
    button.textContent = '已恢复';
    feedback.textContent = '已恢复默认设置。';
    window.clearTimeout(timer);
    timer = window.setTimeout(clearFeedback, 1800);
  };

  button.hidden = false;
  button.addEventListener('click', restore);
  return {
    destroy() {
      window.clearTimeout(timer);
      button.removeEventListener('click', restore);
      button.hidden = true;
      clearFeedback();
    },
  };
}
