// √d in UI text: in Songti and some sans-serif fonts the bar of √ does not extend over the following letters, so it looks broken.
// Rewrite “√x” with an overline so it stays connected in any font. Outputs HTML, rendered with set:html.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function rich(s: string): string {
  return esc(s).replace(/√\s?([a-zA-Z0-9]+)/g, '<span class="sqrt"><span class="sqrt-sign">√</span><span class="sqrt-arg">$1</span></span>');
}
