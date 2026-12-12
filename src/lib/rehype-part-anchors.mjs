// Stable anchors for merged articles (src/data/articles.ts). In an article that explains several components,
// the first second-level heading that starts with a component's name gets the component id as its id
// (“## DSA：先打分再挑” → id="dsa"), so links of the form `<article>/#<component id>` from model pages,
// cards, search and old URLs keep working however the heading text is reworded.
// Heading text is matched after lowercasing and turning spaces into hyphens, so “Gated DeltaNet：…” matches
// gated-deltanet and “Mamba-2：…” matches mamba. Astro assigns ids after user plugins and keeps ids that are set.
// scripts/check-content.mjs checks that every covered component has such a heading.
import { articleById } from '../data/articles.ts';

const textOf = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join(''));

export default function rehypePartAnchors() {
  return (tree, file) => {
    const match = String(file.path ?? '').match(/[\\/]topics[\\/][a-z-]+[\\/]([^\\/]+)\.mdx?$/);
    const article = match && articleById[match[1]];
    if (!article) return;
    const pending = new Set(article.parts);
    for (const node of tree.children ?? []) {
      if (node.type !== 'element' || node.tagName !== 'h2' || !pending.size) continue;
      const text = textOf(node).trim().toLowerCase().replace(/\s+/g, '-');
      for (const id of pending) {
        if (text.startsWith(id) && !/[a-z0-9]/.test(text.charAt(id.length))) {
          node.properties = { ...node.properties, id };
          pending.delete(id);
          break;
        }
      }
    }
  };
}
