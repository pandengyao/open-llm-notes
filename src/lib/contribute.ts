// Links for the two contribution paths: edit the file on GitHub, or report a correction without
// touching it. The issue link prefills the issue-form fields by their `id`, which GitHub documents
// as the canonical identifier for URL query-parameter prefills, so the reader never copies the
// page title or URL by hand.

const REPO = 'https://github.com/pandengyao/open-llm-notes';

/** GitHub's web editor for one article. `contentId` is the collection id, e.g. "zh/tokenizer". */
export function editFileUrl(contentId: string): string {
  return `${REPO}/edit/main/src/content/topics/${contentId}.mdx`;
}

/** The correction form, prefilled with the page it is about. */
export function correctionUrl({ title, url, quote }: { title: string; url: string; quote?: string }): string {
  const params = new URLSearchParams({
    template: 'correction.yml',
    title: `[correction] ${title}`,
    page_title: title,
    page_url: url,
  });
  if (quote) params.set('quote', quote);
  return `${REPO}/issues/new?${params.toString()}`;
}
