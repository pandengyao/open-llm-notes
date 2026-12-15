// Inline equations are scrollable boxes. Browsers can break a line immediately
// after such a box, even before a Chinese full stop. Bind only closing marks to
// the box, keeping the punctuation out of KaTeX's HTML and accessible MathML.
export default function rehypeMathTail() {
  function visit(node) {
    if (!node.children || node.properties?.className?.includes('katex')) return;
    const prose = ['p', 'li', 'td'].includes(node.tagName ?? node.name);
    const out = [];
    for (const child of node.children) {
      const previous = out.at(-1);
      if (prose && child.type === 'text' && previous?.properties?.className?.includes('katex')) {
        const tail = child.value.match(/^[，。、：；！？）】》”’]+/)?.[0];
        if (tail) {
          out.pop();
          out.push({
            type: 'element', tagName: 'span', properties: { className: ['math-tail'] },
            children: [previous, { type: 'text', value: tail }],
          });
          if (tail.length < child.value.length) out.push({ type: 'text', value: child.value.slice(tail.length) });
          continue;
        }
      }
      visit(child);
      out.push(child);
    }
    node.children = out;
  }
  return visit;
}
