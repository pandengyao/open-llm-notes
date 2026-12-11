// Links arXiv IDs written out explicitly in the article text to the paper, keeping the original citation text and section numbers.
const citation = /arXiv(?:\s*:\s*|\s+)(\d{4}\.\d{4,5}(?:v\d+)?)/gi;
const ignored = new Set(['a', 'code', 'pre', 'script', 'style', 'math', 'svg', 'h1', 'h2', 'h3', 'h4']);

export default function rehypeArxiv() {
  return function transform(tree) {
    visit(tree);
  };
}

function visit(node) {
  if (!node.children || ignored.has(node.tagName) || node.properties?.className?.includes('katex')) return;
  node.children = node.children.flatMap((child) => {
    if (child.type !== 'text') {
      visit(child);
      return [child];
    }
    const parts = [];
    let index = 0;
    for (const match of child.value.matchAll(citation)) {
      if (match.index > index) parts.push({ type: 'text', value: child.value.slice(index, match.index) });
      parts.push({
        type: 'element', tagName: 'a', properties: { href: `https://arxiv.org/abs/${match[1]}` },
        children: [{ type: 'text', value: match[0] }],
      });
      index = match.index + match[0].length;
    }
    if (!index) return [child];
    if (index < child.value.length) parts.push({ type: 'text', value: child.value.slice(index) });
    return parts;
  });
}
