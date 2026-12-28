import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import svelte from '@astrojs/svelte';
import { readFile } from 'node:fs/promises';
import { parseFrontmatter, unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// Build-time gating is independent of NODE_ENV and Vite's import.meta.env.DEV.
// A non-public manuscript must not even pull its components or CSS into a static build.
const manuscriptBoundary = {
  name: 'notes:manuscript-boundary',
  hooks: {
    'astro:config:setup'({ command, updateConfig }) {
      const preview = command === 'dev' && process.env.NOTES_PREVIEW === '1';
      updateConfig({
        vite: {
          define: { __NOTES_DEV_PREVIEW__: JSON.stringify(preview) },
          plugins: preview
            ? []
            : [
                {
                  name: 'notes:omit-unpublished',
                  enforce: 'pre',
                  async load(id) {
                    if (!/\/src\/content\/topics\/[^/]+\/[^/]+\.mdx$/.test(id)) return null;
                    const source = await readFile(id, 'utf8');
                    const { state } = parseFrontmatter(source).frontmatter;
                    if (state === 'draft' || state === 'review') return `---\nstate: ${state}\n---\n`;
                    return source;
                  },
                },
              ],
        },
      });
    },
  },
};

export default defineConfig({
  site: 'https://pandengyao.github.io',
  base: '/open-llm-notes',
  trailingSlash: 'always',
  integrations: [manuscriptBoundary, mdx(), svelte()],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, { strict: 'error' }]],
      shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' } },
    }),
  },
});
