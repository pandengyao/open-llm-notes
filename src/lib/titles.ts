import { getCollection, getEntry, render } from 'astro:content';
import { articleById, pageOf } from '../data/articles';
import type { Locale } from '../i18n';

// One locale's reviewed MDX, keyed by reading route, not by diagram component.
export async function articleIndex(locale: Locale = 'zh') {
  const prefix = `${locale}/`;
  const topics = await getCollection('topics', (entry) => entry.id.startsWith(prefix));
  return new Map(topics.map(({ id, data }) => [id.slice(prefix.length), data] as const));
}

export async function articleTitles(locale: Locale = 'zh') {
  return new Map(Array.from(await articleIndex(locale), ([id, data]) => [id, data.title] as const));
}

export async function titleForPart(id: string) {
  return (await getEntry('topics', `zh/${pageOf(id)}`))?.data.title;
}

// Use the exact text of the destination heading, including its stable anchor
// from rehype-part-anchors. Render each merged article only once per catalog.
export async function sectionCaptions(ids: string[], locale: Locale) {
  const captions = new Map<string, string>();
  await Promise.all(ids.map(async id => {
    const article = articleById[id];
    if (!article) return;
    const entry = await getEntry('topics', `${locale}/${id}`);
    if (!entry) return;
    const { headings } = await render(entry);
    for (const part of article.parts) {
      const heading = headings.find(h => h.depth === 2 && h.slug === part);
      if (!heading) throw new Error(`Missing mechanism heading: ${entry.id}#${part}`);
      captions.set(part, heading.text);
    }
  }));
  return captions;
}
