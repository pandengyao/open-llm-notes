import { modelDirectory } from './profiles';
import type { MDXInstance } from 'astro';
import { entries, sections, type Entry, type SectionId } from '../data/catalog';
import type { Locale } from '../i18n';
import ledger from '../data/reviews.json';
import { reviewed, type Reviews } from './review';

declare const __NOTES_DEV_PREVIEW__: boolean;

export type Source = { title: string; url: string };
type Manuscript = { state: 'draft' | 'review' | 'published'; title?: string; sources?: Source[] };
type Document = MDXInstance<Manuscript>;
const drafts = import.meta.glob<Document>('../content/topics/*/*.mdx', { eager: true });
const text = import.meta.glob<string>('../content/topics/*/*.mdx', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const reviews: Reviews = ledger;
const available = new Map<string, Document>();
for (const [path, doc] of Object.entries(drafts)) {
  const key = path.split('/topics/')[1].slice(0, -4);
  const [locale, id] = key.split('/');
  if (!['zh', 'en'].includes(locale) || !entries.some((e) => e.id === id))
    throw new Error(`Unknown manuscript ${key}`);
  const fm = doc.frontmatter;
  if (fm.title && locale === 'zh') throw new Error(`Use the catalog title for ${key}`);
  const live = reviewed(key, fm.state, text[path], reviews);
  if (live || __NOTES_DEV_PREVIEW__) {
    if (locale === 'en' && !fm.title?.trim()) throw new Error(`Missing English title for ${key}`);
    if (live && !fm.sources?.length) throw new Error(`A published manuscript needs sources: ${key}`);
    if ((fm.sources ?? []).some((link) => !link.title?.trim() || new URL(link.url).protocol !== 'https:'))
      throw new Error(`Invalid source for ${key}`);
    available.set(key, doc);
  }
}
export const documentFor = (id: string, locale: Locale = 'zh') => available.get(`${locale}/${id}`);
export const isLive = (id: string, locale: Locale = 'zh') =>
  documentFor(id, locale)?.frontmatter.state === 'published';
export const {
  profiles,
  featured,
  directory: modelTopics,
} = modelDirectory(
  entries.filter((entry) => entry.section === 'models'),
  isLive,
);
export const topicsFor = (section: SectionId): Entry[] =>
  section === 'models' ? modelTopics : entries.filter((entry) => entry.section === section);
export const directory = sections.flatMap((section) => topicsFor(section.id));
export function outline(id: SectionId) {
  const section = sections.find((s) => s.id === id)!;
  return section.groups.map((group) => ({
    ...group,
    items: topicsFor(id).filter((e) => e.group === group.id),
  }));
}
export function library(locale: Locale) {
  return entries
    .filter((e) => isLive(e.id, locale))
    .map((e) => {
      const doc = documentFor(e.id, locale)!;
      return {
        id: e.id,
        title: doc.frontmatter.title ?? e.title,
        section: e.section,
        path: (locale === 'en' ? 'en/' : '') + e.path,
        sources: doc.frontmatter.sources,
        verified: reviews[`${locale}/${e.id}`]?.verified === true,
        headings: doc
          .getHeadings()
          .filter((h) => h.depth === 2 || h.depth === 3)
          .map((h) => ({ title: h.text, id: h.slug })),
      };
    });
}
