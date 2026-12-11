// English UI strings. The site content is written page by page; the shell can be English before the
// first English article exists, so the entry point reads as intentional rather than a broken switch.
export default {
  siteTitle: 'Open LLM Notes',
  siteTagline: 'Notes that explain how large language models actually work',
  predictPrompt: 'Guess first',
  reset: 'Try again',
  nav: {
    structure: 'Architecture',
    models: 'Models',
    systems: 'Infrastructure',
    'post-training': 'Post-training',
  },
  shell: {
    skip: 'Skip to content',
    homeLabel: 'Open LLM Notes home',
    navLabel: 'Sections',
    githubLabel: 'GitHub repository',
    themeLabel: 'Toggle light and dark',
    langLabel: '切换到中文',
    langText: '中文',
    knowledge: 'Contents',
    tocLabel: 'On this page',
    toTop: 'Back to top',
    closeSidebar: 'Close contents',
    expandSidebar: 'Expand contents',
    collapseSidebar: 'Collapse contents',
    resizeLabel: 'Resize the contents panel',
    resizeHint: 'Drag to resize; double-click to reset',
    footerData: 'Model data comes from public configuration files on Hugging Face.',
    footerJoin: 'Contribute on GitHub',
    contribute: 'Contribute',
  },
} as const;
