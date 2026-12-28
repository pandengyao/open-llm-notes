import type { APIRoute } from 'astro';
import { library } from '../lib/edition';
import { href } from '../lib/url';
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      schemaVersion: 1,
      base: href(),
      articles: ['zh', 'en'].flatMap((lang) =>
        library(lang as 'zh' | 'en').map(({ path, ...article }) => ({
          ...article,
          lang,
          url: href(path),
        })),
      ),
    }),
    { headers: { 'Content-Type': 'application/json; charset=utf-8' } },
  );
