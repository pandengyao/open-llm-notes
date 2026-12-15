import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// One MDX file per topic, e.g. src/content/topics/zh/attention.mdx.
// Topics have no chapter order; they are organized by prerequisites.
const topics = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/topics' }),
  schema: z.object({
    title: z.string().min(1),
    navTitle: z.string().trim().min(1),
    // Non-title search terms such as the source files reproduced in the article.
    keywords: z.array(z.string().trim().min(1)).default([]),
    // Optional representative diagram from one of the article’s components.
    preview: z.string().optional(),
    // The question this page answers, shown on its card and at the top of the page.
    question: z.string(),
    // The one-sentence answer, revealed at the bottom of the page after reading.
    takeaway: z.string(),
    // Topics worth reading before this one.
    prerequisites: z.array(reference('topics')).default([]),
  }),
});

export const collections = { topics };
