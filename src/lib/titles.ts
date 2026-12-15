import { getCollection, getEntry } from 'astro:content';
import { pageOf } from '../data/articles';

// Reading surfaces use the MDX title. Diagram nodes and inline terms keep their short
// technical names, including when they link to a subsection of a merged article.
export async function articleTitles() {
  const topics = await getCollection('topics', (entry) => entry.id.startsWith('zh/'));
  return new Map(topics.map((entry) => [entry.id.slice(3), entry.data.title] as const));
}

export async function titleForPart(id: string) {
  return (await getEntry('topics', `zh/${pageOf(id)}`))?.data.title;
}
