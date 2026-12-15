// Merged articles: one page that explains several closely related components side by side.
// Components stay the unit of data: parts.ts, layer patterns, KV accounting, essences, gists, tones and
// thumbnails are all keyed by component id. An article is only the unit of reading. A component listed
// here has no page of its own: every link to it goes to `<article>/#<component id>`, its old URL becomes a
// redirect, and the article has one second-level heading per component whose id is the component id.
// Components not listed here keep their own page at `<id>/`.

export interface Article {
  id: string;        // URL slug and MDX file name (src/content/topics/zh/<id>.mdx)
  short: string;     // sidebar label: the component names, so readers still find them in the list
  parts: string[];   // component ids, in the order their sections appear in the article
}

export const articles: Article[] = [
  // No-break spaces keep each “·” with the name before it, and a no-break hyphen keeps “M-RoPE” whole, so the
  // sidebar entry breaks only between names.
  { id: 'position-encoding', short: 'RoPE\u00a0· YaRN\u00a0· M\u2011RoPE\u00a0· NoPE', parts: ['rope', 'yarn', 'mrope', 'nope'] },
  { id: 'kv-sharing', short: 'MQA · GQA · MLA', parts: ['mqa', 'gqa', 'mla'] },
  { id: 'sparse-compressed', short: 'DSA · CSA · HCA', parts: ['dsa', 'csa', 'hca'] },
  // No-break spaces keep “Gated DeltaNet” whole and each “·” with the name before it, so a two-line
  // sidebar entry breaks only between names.
  { id: 'linear-attention', short: 'Mamba-2\u00a0· Gated\u00a0DeltaNet\u00a0· KDA', parts: ['mamba', 'gated-deltanet', 'kda'] },
];

export const articleById: Record<string, Article> = Object.fromEntries(articles.map((a) => [a.id, a]));
export const articleOf: Record<string, Article> = Object.fromEntries(articles.flatMap((a) => a.parts.map((p) => [p, a])));

/** Page id that explains a component: the merged article that covers it, or the component's own page. */
export const pageOf = (id: string): string => articleOf[id]?.id ?? id;

/** Path, relative to the site base, of the place that explains a component. Pass `hash` to point at a
 *  heading inside that page instead (it replaces the component's own section anchor). */
export function pathOf(id: string, hash?: string): string {
  const article = articleOf[id];
  if (!article) return `${id}/${hash ? `#${hash}` : ''}`;
  return `${article.id}/#${hash ?? id}`;
}

/** Component ids covered by a page id: the article's components, or the page's own id. */
export const partsOf = (pageId: string): string[] => articleById[pageId]?.parts ?? [pageId];

/** Expand a list of written page ids (content collection ids) to every component that has a written explanation. */
export function writtenParts(pageIds: Iterable<string>): Set<string> {
  const written = new Set(pageIds);
  for (const article of articles) if (written.has(article.id)) article.parts.forEach((p) => written.add(p));
  return written;
}
