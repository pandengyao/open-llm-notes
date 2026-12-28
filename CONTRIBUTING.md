# Contributing

Start with [the project rules](AGENTS.md). Choose an existing topic or explain why a new, independent question needs one. Open a focused issue or pull request; do not mix a content review with a general redesign.

## One topic, one entry

[The catalog](src/data/catalog.ts) defines the Chinese title, short navigation name, group, search terms, route and legacy slugs. Topic IDs are unique across the site. Keep aliases on the destination rather than adding duplicate entries. Add a topic's small, decorative SVG motif in [the cover library](src/lib/plates.ts). Use the shared [tokens](src/styles/tokens.css) and check the whole drawing at narrow widths. An illustration isn't evidence.

Routing uses `/open-llm-notes/` as the base. For a new link use the `href` helper and the catalog path, not a root-relative URL. A topic named `moe` uses the file `src/content/topics/zh/moe.mdx` and route `/open-llm-notes/moe/`; a topic in Agent or Models also has its section in the URL but not in the filename.

## First manuscript

Use Node.js 24+, npm and Python 3.10+. Start from this frontmatter, replacing the indicated values. Add the body below the final delimiter. No article belongs in `public/`; everything there is copied verbatim.

```yaml
---
state: draft
sources:
  - title: "<primary source, revision and access date>"
    url: "<absolute HTTPS URL>"
---
```

Chinese titles come from the catalog. For an independent English manuscript in `src/content/topics/en/`, include the English `title` in the frontmatter. Write the article in its own language. A second-level or third-level heading creates a link in the page outline. Use Markdown math delimiters, fenced Python blocks and a `figure` with localized alternative text and a `figcaption`. Use a Svelte island only where interaction changes the explanation. Keep sources adjacent to claims as well as in frontmatter. Verify the exact version, dimensions, units, scope and non-degenerate worked example.

```sh
npm ci
NOTES_PREVIEW=1 npm run dev -- --host 127.0.0.1 --port 4491
```

View [the local site](http://127.0.0.1:4491/open-llm-notes/). Use a direct route for an English draft, e.g. `/open-llm-notes/en/moe/`. Stop any background server with `npm run dev -- stop` before switching modes. Preview mode is for local, trusted MDX only. Drafts are not confidential if you commit them to a public repository. Never expose the development server on an untrusted network.

## Review and withdrawal

| State | Local development with preview | Static build |
| --- | --- | --- |
| No manuscript | Chinese `ToDo` | Chinese `ToDo`, no English route |
| `draft` or `review` | Manuscript, `noindex`, not indexed | Same as no manuscript |
| `published` without matching review | Rejected | Rejected |
| `published` with matching review and sources | Article | Article and `knowledge.json` entry |

1. Move to `review` and read the real page together. Record questions and decisions in [the ledger](docs/review.md). Address comments in the article itself.
2. A human reviewer must approve the final locale-specific revision. Prepare `state: published` and hash the **entire final UTF-8 file**, including frontmatter and line endings, with `shasum -a 256 src/content/topics/zh/moe.mdx` or `sha256sum` on Linux. Do not publish a partial change. The reviewer records `reviewer`, `date` (`YYYY-MM-DD`) and `sha256` under the key `zh/moe` in [reviews.json](src/data/reviews.json). `verified: true` is a separate, explicit human judgment; omit it otherwise. A file digest detects edits, not reviewer identity. Check authorship and imported code in review.
3. A change to the MDX invalidates its approval. To withdraw, change the state back to `review` or remove the file, remove its active approval and preserve the decision in the ledger. Keep the title and link. Review each language separately.

## Model profiles

Reserve a model title and stable ID in the single `profiles` group in [the catalog](src/data/catalog.ts). Use a distinctive cover, not a diagram that implies unverified architecture. A title can be browsed and searched before publication but cannot be featured or compared. For a sourced profile add a record with the same ID in [models.ts](src/data/models.ts) and an independently reviewed Chinese manuscript. Supply an official Hugging Face config URL pinned to the full revision, the license, capture date and sourced dimensions. Do not add weights. Only published profiles can appear in the comparison. A unique positive `featured` value places an eligible model first in editorial order, not by score or quota. Remaining titles follow in catalog order. The grid, sidebar, neighbors and search share this sequence without a second list. Document the evidence and reasons for entering or leaving the selection.

## Before requesting a merge

```sh
git diff --check
npm run check
npm test
npm run build
python3 scripts/check-pages.py
```

Use `npm run format` for the TypeScript, Astro and CSS sources. `npm test` uses a temporary copy for its draft-isolation test and removes it afterward. The static checker validates the generated route set, local links, fragments, SVG view boxes, placeholders, search targets and publication state. It does not approve content or test external sites.

For the optional browser pass, run `npm run preview -- --host 127.0.0.1 --port 4492`, then use a separate terminal with Playwright for Python and Chromium installed:

```sh
python3 scripts/check-browser.py --base http://127.0.0.1:4492/open-llm-notes/
```

Use `--channel chrome` for a locally installed Chrome. Check desktop, tablet, 375 px and 320 px in both themes. Exercise keyboard focus, touch, search, drawer, history, deep links and reduced motion. Review screenshots for alignment and semantic accuracy. Include relevant evidence in the pull request. Deployment is separate from review and requires maintainer authorization.
