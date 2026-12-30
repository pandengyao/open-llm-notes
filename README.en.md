# Open LLM Notes

[中文](README.md) · [Contributing](CONTRIBUTING.md) · [Review ledger](docs/review.md)

A technical notebook built around a shared catalog. A diagram, a section link and a search result all lead to one topic. There is no prescribed reading order.

The catalog has **64 topics and 0 published articles**. `ToDo` means there is no public manuscript yet. Cover drawings identify topics; they are not model configurations or experimental results. Only reviewed, published articles appear in `knowledge.json`.

| Section | Topics | Route |
| --- | ---: | --- |
| Featured models | 8 | `models/` |
| Architecture | 18 | `structure/` |
| Systems | 13 | `systems/` |
| Post-training | 7 | `post-training/` |
| Agent | 18 | `agent/` |

The home page shows 56 technical topics in 19 groups, with Transformer first under Architecture. Eight model titles are listed separately under Models, with no published profiles available for comparison yet. Of the 34 redirects, 33 lead to consolidated topics (including `vit/` to `vlm/`) and `models/files/` leads to the model overview. None count as topics. The `/en/` entry lists only independently reviewed English articles.

## Browse and search

Open a section through its icon or name. On smaller screens use the directory button at the top right. Following a home card gives the article a link back to that card. Use `/` or `Ctrl/⌘ + K` for search, arrow keys to select and Enter to open. Only the latest query stays in the tab and can be cleared. Use `EN` / `中文` just left of the theme button at the top right to switch between editions of an article. Without an English counterpart, `EN` opens the English home page. The comparison link appears once at least two model profiles with sourced configuration data are published.

## Run locally

Use Node.js 24 or newer, npm and Python 3.10 or newer. The development server and the static build both use `/open-llm-notes/` as their base.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 4491
```

Open the [local site](http://127.0.0.1:4491/open-llm-notes/). Stop the current server before changing preview mode; use `npm run dev -- stop` if it is running in the background.

## Add a manuscript

Plan the picture and narration together from the first shot. Pair one 2–5 minute video with an article that follows the same reasoning and stands on its own. See the [video guide and Tokenizer evidence check](docs/video.md).

1. Find the topic ID in the [catalog](src/data/catalog.ts). Put Chinese MDX in `src/content/topics/zh/<id>.mdx` and English MDX in `src/content/topics/en/<id>.mdx`. The catalog provides Chinese titles and short navigation names.
2. Use the [template and review instructions](CONTRIBUTING.md), start with `state: draft` and run `NOTES_PREVIEW=1 npm run dev -- --host 127.0.0.1 --port 4491`. The site supports MDX, SVG, Svelte, KaTeX, code, sources and section outlines.
3. Request review with `review`. Publication and indexing require both `published` and a human review for this locale and revision. The preview switch cannot opt drafts into a build. Never put private files under `public/`.

## Verify

```sh
npm run check
npm test
npm run build
python3 scripts/check-pages.py
npm run preview -- --host 127.0.0.1 --port 4492
```

[Preview the static build](http://127.0.0.1:4492/open-llm-notes/) from `dist/`. See [Contributing](CONTRIBUTING.md) for optional browser checks. The [Pages workflow](.github/workflows/deploy.yml) checks and deploys a push to `main` or a manual dispatch. Local commands do not publish anything.

**Attribution:** [Repository](https://github.com/pandengyao/open-llm-notes) · [Assets and third-party notices](NOTICE.md)
