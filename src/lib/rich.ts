// √d in UI text: in Songti and some sans-serif fonts the bar of √ does not extend over the following letters, so it looks broken.
// Rewrite “√x” with an overline so it stays connected in any font. Outputs HTML, rendered with set:html.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const sqrt = (html: string) => html.replace(/√\s?([a-zA-Z0-9]+)/g, '<span class="sqrt"><span class="sqrt-sign">√</span><span class="sqrt-arg">$1</span></span>');

export function rich(s: string): string {
  return sqrt(esc(s));
}

// Page titles: browsers may break a line after the hyphen in names like “Mamba-2” or “QK-Norm”, leaving
// “Mamba-” at the end of a line; keep each hyphenated Latin name on one line.
// Keep short clauses intact in balanced headings. The max width lets a long
// clause break naturally instead of overflowing a phone or a zoomed viewport.
export function headingTitle(s: string): string {
  return s.split(/(?<=[：、])|(?=与)/u).map(part =>
    `<span class="title-phrase">${richTitle(part)}</span>`).join('');
}

export function richTitle(s: string): string {
  return sqrt(esc(s).replace(/Q、K|token ID|KV cache|[A-Za-z0-9.]+(?:-[A-Za-z0-9.]+)+/g, '<span class="nobr">$&</span>'));
}
