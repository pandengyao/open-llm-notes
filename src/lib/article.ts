import { t } from '../i18n';
import { HINT_ICON, trackOverflow } from './scroll-state';

type ArticleText = ReturnType<typeof t>['article'];

// Adds keyboard-operable reading tools to the static MDX output, keeping the original headings, formulas and code text intact.
export function enhanceArticle(article: HTMLElement, text: ArticleText = t('zh').article) {
  article.querySelectorAll<HTMLHeadingElement>(':is(h2[id], h3[id]):not(astro-island *, [data-experiment] *)').forEach((heading) => {
    const link = document.createElement('a');
    link.className = 'heading-link';
    link.href = '#' + encodeURIComponent(heading.id);
    link.setAttribute('aria-label', `定位到“${heading.textContent?.trim()}”`);
    link.textContent = '#';
    heading.append(link);
  });

  const tables = [...article.querySelectorAll<HTMLTableElement>('table:not(astro-island table, figure table)')];
  let measured = false;
  tables.forEach((table, index) => {
    const scroll = document.createElement('div');
    scroll.className = 'table-scroll scroll-fade';
    scroll.setAttribute('role', 'region');
    const caption = table.previousElementSibling;
    if (caption?.classList.contains('table-caption')) {
      caption.id ||= `table-${index + 1}`;
      scroll.setAttribute('aria-labelledby', caption.id);
      table.setAttribute('aria-labelledby', caption.id);
    } else {
      scroll.setAttribute('aria-label', text.tableRegion);
    }
    table.before(scroll);
    scroll.append(table);
    prepareTable(table, scroll, text);
    trackOverflow(scroll, {
      focusable: true,
      // The extra space for the final snap is not part of the table itself.
      overflows: () => table.offsetWidth > scroll.clientWidth + 1,
      // Snapping to provisional widths can pan a newly loaded table sideways.
      onResize: () => { if (measured) alignTableEnd(table, scroll); },
    });
  });
  // Column widths depend on the web fonts, so they are measured once the fonts are in
  document.fonts.ready.then(() => {
    measured = true;
    tables.forEach((table) => {
      measureColumns(table);
      if (table.parentElement) alignTableEnd(table, table.parentElement);
    });
  });

  article.querySelectorAll<HTMLElement>('[data-capture] .scan').forEach((element) => {
    trackOverflow(element, { focusable: true });
  });
  article.querySelectorAll<HTMLElement>('.katex-display:not(astro-island *), [data-trace] .plot').forEach((element) => {
    const hint = document.createElement('span');
    hint.className = 'scroll-hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.innerHTML = HINT_ICON;
    hint.append(element.classList.contains('plot') ? text.figureHint : text.formulaHint);
    element.after(hint);
    trackOverflow(element, { focusable: true });
  });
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
    const languageName = ({ js: 'JavaScript', ts: 'TypeScript', json: 'JSON', py: 'Python', python: 'Python', bash: 'Shell', text: '纯文本' } as Record<string, string>)[language ?? ''] ?? language ?? '代码';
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
    trackOverflow(block, { focusable: true });
  });
}

// Approximate rendered width in em: CJK characters fill the em box, Latin letters and digits take about half of it.
const textEm = (value: string) => [...value].reduce((sum, ch) => sum + (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(ch) ? 1 : 0.5), 0);

// Narrow-screen layouts for article tables (the CSS in global.css applies them only below 40–44rem):
// - Text-heavy tables with two or three columns (a method and its result, a file and what it holds) stack on phones:
//   each row becomes a block, its first cell the row's title, the other cells under the name of their column.
//   Explicit ARIA roles keep them announced as tables after their display type changes.
// - All other tables keep the grid. Each column gets a minimum width (measureColumns) so Chinese text does not wrap
//   one or two characters per line; a table still wider than the screen scrolls, its first column stays pinned
//   and a hint above it says how many columns there are.
function prepareTable(table: HTMLTableElement, scroll: HTMLElement, text: ArticleText) {
  const headers = [...table.querySelectorAll<HTMLTableCellElement>('thead th')];
  const rows = [...table.querySelectorAll<HTMLTableRowElement>('tbody tr')];
  const lengths = rows.map((row) => [...row.cells].map((cell) => textEm(cell.textContent?.trim() ?? '')));
  const rest = lengths.flatMap((row) => row.slice(1));
  const average = rest.reduce((sum, n) => sum + n, 0) / Math.max(rest.length, 1);
  const longest = Math.max(0, ...lengths.flat());
  if (headers.length >= 2 && headers.length <= 3 && (average >= 14 || longest >= 36)) {
    table.dataset.layout = 'stack';
    table.setAttribute('role', 'table');
    table.querySelectorAll('thead, tbody').forEach((group) => group.setAttribute('role', 'rowgroup'));
    table.querySelectorAll('tr').forEach((row) => row.setAttribute('role', 'row'));
    headers.forEach((th) => th.setAttribute('role', 'columnheader'));
    rows.forEach((row) => [...row.cells].forEach((cell, i) => {
      cell.setAttribute('role', 'cell');
      const name = headers[i];
      if (i === 0 || !name?.textContent?.trim()) return;
      // The column name is repeated visually in stacked rows only; assistive technology already gets it from the table
      const label = document.createElement('span');
      label.className = 'cell-label';
      label.setAttribute('aria-hidden', 'true');
      label.append(...[...name.childNodes].map((node) => node.cloneNode(true)));
      cell.prepend(label);
    }));
    return;
  }
  const hint = document.createElement('div');
  hint.className = 'scroll-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = HINT_ICON;
  hint.append(text.tableHint(headers.length));
  scroll.prepend(hint);
}

// Each column's minimum width on narrow screens: its widest cell on one line, capped (8rem of text; 7rem for the
// pinned first column, so it never takes over the screen). Short columns stay as narrow as their content.
function measureColumns(table: HTMLTableElement) {
  if (table.dataset.layout === 'stack') return;
  const headers = [...table.querySelectorAll<HTMLTableCellElement>('thead th')];
  if (!headers.length) return;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  table.classList.add('measuring');
  const widths = headers.map((th) => th.getBoundingClientRect().width);
  table.classList.remove('measuring');
  headers.forEach((th, i) => {
    const style = getComputedStyle(th);
    const pad = parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd);
    const cap = (i === 0 ? 7 : 8) * rem + pad;
    th.style.setProperty('--col-min', `${Math.ceil(Math.min(widths[i], cap))}px`);
  });
}

// Align the last complete set of columns with the pinned label. The remaining
// space belongs outside the table: padding a cell changes its intrinsic width,
// rewraps rows and feeds a different width back to the next ResizeObserver.
function alignTableEnd(table: HTMLTableElement, scroll: HTMLElement) {
  const headers = [...table.querySelectorAll<HTMLTableCellElement>('thead th')];
  const widths = headers.map((th) => th.getBoundingClientRect().width);
  const view = scroll.clientWidth - widths[0];
  // Mandatory snapping can make the end of a column wider than this space
  // unreachable. Keep the row label pinned but allow free panning in that case.
  const snap = scroll.hasAttribute('data-overflow') && widths.length > 1 && widths.slice(1).every(w => w <= view + 0.5);
  scroll.toggleAttribute('data-snap', snap);
  if (!snap) {
    scroll.style.removeProperty('--pin');
    table.style.removeProperty('--tail-space');
    return;
  }
  let fit = 0;
  for (let i = widths.length - 1; i >= 1 && fit + widths[i] <= view + 0.5; i--) fit += widths[i];
  const space = fit > 0 ? Math.max(0, view - fit) : 0;
  scroll.style.setProperty('--pin', `${widths[0]}px`);
  table.style.setProperty('--tail-space', `${space}px`);
}
