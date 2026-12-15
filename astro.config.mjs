// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import svelte from '@astrojs/svelte';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeMathTail from './src/lib/rehype-math-tail.mjs';
import { unified } from '@astrojs/markdown-remark';
import rehypeSqrt from './src/lib/rehype-sqrt.mjs';
import rehypeArxiv from './src/lib/rehype-arxiv.mjs';
import rehypePartAnchors from './src/lib/rehype-part-anchors.mjs';

// Deployed at https://pandengyao.github.io/open-llm-notes/ , so every internal link must include base.
export default defineConfig({
  site: 'https://pandengyao.github.io',
  base: '/open-llm-notes',
  trailingSlash: 'always',
  integrations: [mdx(), svelte()],
  // Math needs remark-math and rehype-katex, which run on the unified processor (Sätteri, the Astro 7 default, does not support remark plugins).
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex, rehypeMathTail, rehypeSqrt, rehypeArxiv, rehypePartAnchors],
    }),
    shikiConfig: { theme: 'github-dark-default' },
  },
});
