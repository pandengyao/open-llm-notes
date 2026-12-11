// Adds keyboard-operable reading tools to the static MDX output, keeping the original headings, formulas and code text intact.
export function enhanceArticle(article: HTMLElement) {
  article.querySelectorAll<HTMLHeadingElement>(':is(h2[id], h3[id]):not(astro-island *, [data-experiment] *)').forEach((heading) => {
    const link = document.createElement('a');
    link.className = 'heading-link';
    link.href = '#' + encodeURIComponent(heading.id);
    link.setAttribute('aria-label', `定位到“${heading.textContent?.trim()}”`);
    link.textContent = '#';
    heading.append(link);
  });

  article.querySelectorAll('table:not(astro-island table)').forEach((table) => {
    const scroll = document.createElement('div');
    scroll.className = 'table-scroll';
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', '对照表');
    table.before(scroll);
    scroll.append(table);
    setScrollFocus(scroll);
  });

  article.querySelectorAll<HTMLElement>('.katex-display:not(astro-island *), [data-diagram-window]').forEach(setScrollFocus);
  article.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const key = event.key;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return;
    const radio = event.target instanceof HTMLElement ? event.target.closest<HTMLButtonElement>('button[role="radio"]') : null;
    const group = radio?.closest('[role="radiogroup"]');
    if (!radio || !group || radio.closest('astro-island[ssr]')) return;

    const choices = [...group.querySelectorAll<HTMLButtonElement>('button[role="radio"]')].filter((choice) =>
      choice.closest('[role="radiogroup"]') === group &&
      !choice.matches(':disabled, [aria-disabled="true"]') &&
      !choice.closest('[hidden], [aria-hidden="true"], [inert]') &&
      choice.getClientRects().length > 0,
    );
    const current = choices.indexOf(radio);
    if (current < 0) return;
    const shift = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
    const index = key === 'Home' ? 0 : key === 'End' ? choices.length - 1 : (current + shift + choices.length) % choices.length;
    event.preventDefault();
    choices[index].focus();
    if (!group.matches('[data-radio-commit="explicit"]')) choices[index].click();
  });

  article.querySelectorAll<HTMLPreElement>('pre:not(astro-island pre)').forEach((block) => {
    const code = block.querySelector('code');
    if (!code) return;

    const language = block.dataset.language ?? code.className.match(/(?:^|\s)language-(\S+)/)?.[1];
    const languageName = ({ js: 'JavaScript', ts: 'TypeScript', py: 'Python', python: 'Python', bash: 'Shell', text: '纯文本' } as Record<string, string>)[language ?? ''] ?? language ?? '代码';
    const frame = document.createElement('div');
    frame.className = 'code-frame';
    const bar = document.createElement('div');
    bar.className = 'code-bar';
    const label = document.createElement('span');
    label.textContent = languageName;
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = '复制代码';
    const result = document.createElement('span');
    result.className = 'code-result';
    result.setAttribute('role', 'status');
    let reset = 0;
    copy.addEventListener('click', async () => {
      clearTimeout(reset);
      try {
        await navigator.clipboard.writeText(code.textContent ?? '');
        result.textContent = '已复制';
      } catch {
        result.textContent = '请选中代码后复制';
      }
      reset = window.setTimeout(() => { result.textContent = ''; }, 2500);
    });
    bar.append(label, result, copy);
    block.before(frame);
    frame.append(bar, block);
    block.setAttribute('aria-label', `${languageName} 代码示例`);
    setScrollFocus(block);
  });
}

function setScrollFocus(element: HTMLElement) {
  const sync = () => {
    if (element.scrollWidth > element.clientWidth + 1) element.tabIndex = 0;
    else element.removeAttribute('tabindex');
  };
  sync();
  new ResizeObserver(sync).observe(element);
}
