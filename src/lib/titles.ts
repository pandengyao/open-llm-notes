import { getCollection, getEntry } from 'astro:content';
import { pageOf } from '../data/articles';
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
