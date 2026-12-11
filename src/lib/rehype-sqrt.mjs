// A √d typed directly into article text (headings, paragraphs) renders in Songti and PingFang with a bar too short to cover the letter.
// At build time, rewrite “√x” in text nodes into the same markup rich() produces; math is left alone (KaTeX draws its own).
export default function rehypeSqrt() {
  const re = /√\s?([a-zA-Z0-9]+)/g;
  const walk = (node, inMath) => {
    if (!node.children) return;
    const math = inMath || (node.properties?.className ?? []).some?.((c) => String(c).startsWith('katex'));
    const out = [];
    for (const child of node.children) {
      if (child.type === 'text' && !math && re.test(child.value)) {
        re.lastIndex = 0;
        let last = 0, m;
        while ((m = re.exec(child.value))) {
          if (m.index > last) out.push({ type: 'text', value: child.value.slice(last, m.index) });
          out.push({ type: 'element', tagName: 'span', properties: { className: ['sqrt'] }, children: [
            { type: 'element', tagName: 'span', properties: { className: ['sqrt-sign'] }, children: [{ type: 'text', value: '√' }] },
            { type: 'element', tagName: 'span', properties: { className: ['sqrt-arg'] }, children: [{ type: 'text', value: m[1] }] },
          ] });
          last = m.index + m[0].length;
        }
        if (last < child.value.length) out.push({ type: 'text', value: child.value.slice(last) });
      } else {
        walk(child, math);
        out.push(child);
      }
    }
    node.children = out;
  };
  return (tree) => walk(tree, false);
}
