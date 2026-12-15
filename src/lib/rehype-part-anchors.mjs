// Stable anchors for merged articles (src/data/articles.ts). In an article that explains several components,
// the first second-level heading that starts with a component's name gets the component id as its id
// (“## DSA：先打分再挑” → id="dsa"), so links of the form `<article>/#<component id>` from model pages,
// cards, search and old URLs keep working however the heading text is reworded.
// Heading text is matched after lowercasing and turning spaces into hyphens, against the component id and against
// its name in parts.ts: “Gated DeltaNet：…” matches gated-deltanet, “Mamba-2：…” matches mamba, and “M-RoPE：…”
// matches mrope through its name. Astro assigns ids after user plugins and keeps ids that are set.
// scripts/check-content.mjs checks that every covered component has such a heading.
import { articleById } from '../data/articles.ts';
import { parts } from '../data/parts.ts';

const textOf = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join(''));
const headingKey = (text) => text.trim().toLowerCase().replace(/\s+/g, '-');
const nameOf = new Map(parts.map((p) => [p.id, p.name]));
// The heading starts with the key and the key ends there (“mamba” matches “mamba-2：…” but not “mambax”).
const startsWith = (text, key) => text.startsWith(key) && !/[a-z0-9]/.test(text.charAt(key.length));
const matches = (text, id) => startsWith(text, id) || (nameOf.has(id) && startsWith(text, headingKey(nameOf.get(id))));

export default function rehypePartAnchors() {
  return (tree, file) => {
    const match = String(file.path ?? '').match(/[\\/]topics[\\/][a-z-]+[\\/]([^\\/]+)\.mdx?$/);
    const article = match && articleById[match[1]];
    if (!article) return;
    const pending = new Set(article.parts);
    for (const node of tree.children ?? []) {
      if (node.type !== 'element' || node.tagName !== 'h2' || !pending.size) continue;
      const text = headingKey(textOf(node));
      for (const id of pending) {
        if (matches(text, id)) {
          node.properties = { ...node.properties, id };
          pending.delete(id);
          break;
        }
      }
    }
  };
}
