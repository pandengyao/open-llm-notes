# Contributing to Open LLM Notes

Thanks for helping. There are three ways in, depending on how much you want to change. None of them requires cloning the repository unless you want to run the site locally.

- [Fix a mistake](#fix-a-mistake) — a typo, a wrong number, a broken link. A few minutes, entirely in the browser.
- [Write a page](#write-a-page) — a new component page or a substantial section. Needs MDX: Markdown, LaTeX and a few components.
- [Change the code](#change-the-code) — a layout, a component, a script. Needs a local checkout.

Please read [AGENTS.md](AGENTS.md) first: it describes what the site is for and the standards every page is held to (sources for numbers, terminology, figure and table conventions). It is written for AI agents working in this repository, but the rules are the same for people.

## Fix a mistake

Every article ends with a link to edit that page on GitHub. Click it, edit, and use the “Propose changes” button: GitHub forks the repository and opens a pull request for you. No local setup.

A pull request that only fixes facts or wording is reviewed quickly. It still runs the same automated checks as everything else (see [Checks](#checks)).

## Write a page

Start from [`docs/templates/topic.mdx`](docs/templates/topic.mdx), which shows the frontmatter, the section structure and the usual components with their arguments.

A page is one MDX file in `src/content/topics/zh/`. To get it into the site you also add two data entries: `src/data/parts.ts` describes the component itself (id, name, the one-line question, its relations to other components), and `src/data/catalog.ts` says which family it belongs to and where in that family. `scripts/check-content.mjs` names each one that is missing, and fails if the two questions differ.

Use a unique formal `title` and short `navTitle`. The Chinese title separates the technical object and mechanism with `：`. `prerequisites` lists other article IDs (e.g. `zh/mha`), never redirect slugs. Use optional `keywords` for names such as `merges.txt` not in the title. A merged article also sets `preview` to one of its component IDs; add the ordered group to `src/data/articles.ts` and keep old fragment targets. Add an essence pending human review and a thumbnail, not another copy of the article title in a navigation file.

See [the tokenizer page](src/content/topics/zh/tokenizer.mdx) for prose, formulas and file evidence, [GQA](src/content/topics/zh/kv-sharing.mdx) for interactive figures and [RLOO](src/content/topics/zh/rloo.mdx) for a compact derivation. Add a numerical trace with locale resources and a caption; check the displayed numbers independently in `scripts/tests/`. Show a non-degenerate worked example and a runnable Python example with assertions, not bare pseudocode. Mark teaching simplifications. The example checker validates the syntax, math delimiters and allowed operations; keep examples self-contained and review any extensions to that list.

### Correct one claim

Use **查证依据 → 反馈这条依据** on the Chinese page to prefill the specific statement and its permalink. Supply the conflicting paper section or the immutable repository revision, file and field. For an observation, state the input, runtime and whether any weights were loaded. Submitting the form is separate from opening it.

For a PR, change the explanation in its MDX context and the scoped claim in `src/data/topic-evidence.ts`. Cite a primary paper with the `paper` helper, or point `implementation` at a file and line range from `public/observations/sources.json`. The build resolves the revision and digest. If the same configuration is shown twice on one page, give the second `ConfigSample` a stable `anchor`. Keep article prerequisites separate from component relationships and give each edge a specific reason. **[Index and editorial contract](docs/knowledge-system.md)** explains the distinction. Do not edit generated JSON in `dist/`.

### Preview without installing anything

Open the repository in a browser-based environment and run the dev server there:

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/pandengyao/open-llm-notes)

In Codespaces, run `npm ci && npm run dev`, then open the forwarded port 4321 at `/open-llm-notes/`. The `.devcontainer` in this repository installs Node and the Python used by the link checker, so no local setup is needed.

If you prefer your own machine: `npm ci && npm run dev`, then http://localhost:4321/open-llm-notes/.

### Using components

Articles are MDX: Markdown plus components. A component used in an article must be imported at the top of that same file:

```mdx
import Predict from '../../../components/common/Predict.svelte';

<Predict
  client:visible={{ rootMargin: "400px" }}
  prompt="…"
  options={['…', '…']}
  answer={0}
  explain="…"
/>
```

The `/widgets/` page in a running dev server lists every interactive figure with its default state, a minimal example and its props, and is the fastest way to find the right one. Copy the snippet and replace the text.

Two rules that are easy to get wrong:

- Interactive components must be imported and given `client:visible`; a component passed in some other way will not hydrate.
- Write technical terms the way the field writes them (token ID, position index, pre-tokenization); the term checker warns about a few colloquial substitutes.

## Change the code

For layout, component and script changes, work locally:

```bash
npm ci
npm run dev     # http://localhost:4321/open-llm-notes/
npm test        # unit tests plus content consistency checks
npm run check   # type check
npm run build   # static build
python3 scripts/check-pages.py   # broken links and anchors in dist/
```

For a page whose layout or interactions changed, look at the real page in a browser at desktop width and at 375 px: the page must not scroll horizontally, formulas and code scroll inside their containers, controls are clickable, and no text overlaps.

Component work has its own conventions — figure captions go outside the frame, tables get a title above, colours carry fixed meanings, and both desktop and narrow layouts are part of “done”. [AGENTS.md](AGENTS.md) has the details, and [docs/lessons.md](docs/lessons.md) collects the mistakes worth not repeating.

## Checks

Every pull request runs the same checks as the deploy workflow: unit tests, content consistency (`npm test`), type check, build and the link checker. Content checks fail on:

- an article's `question` differing from the same component in `parts.ts`
- a duplicate component id, or a catalog entry with no entry in `parts.ts`
- a catalog entry with no article, an invalid article group or an article missing from the catalog
- a duplicate title, invalid preview, missing worked example or a cycle in prerequisites
- a missing, unknown or unused calculation trace, or a broken Python example
- a `<PartLink>` to an unknown component, or a component used but not imported
- a `<TkFigure>` id that `TkFigure` does not render

The regular tests need Node 24 and Python 3.10+ with no Python packages. Numerical examples run offline except for the optional PyTorch example, which is compiled but requires PyTorch to execute. The built-page checker validates page references, fragments, SVG view boxes, article thumbnails and recorded outputs. For additional checks in appropriate virtual environments:

```bash
python3 -I scripts/check-examples.py --torch
python3 -I scripts/model-snapshots.py --upstream
# Also check the built model profiles against the pinned configs (requires a build).
python3 -I scripts/model-snapshots.py --catalog
python3 -I scripts/inspect-model-files.py --upstream
# After a build, run npm run preview in another terminal. Use the actual port.
python3 scripts/check-reading.py http://localhost:4321/open-llm-notes/ --channel chrome
```

The browser check requires Python Playwright and Chrome (omit `--channel chrome` for bundled Chromium). It exercises both language indexes, SVG and slider labels, search, file viewers, code copy, recorded outputs, JSON excerpts, investigation controls, citation deep links, correction parameters and historical bookmarks at three widths in both themes. Use `--widths 320 375 390 768 1024 1440` for the full visual regression set. See the [evidence and review notes](docs/review/atlas-edition.md) for dependencies, upstream boundaries and the distinction between reading a header and downloading tensor data.

Use `src/styles/tokens.css` for color, type and spacing. Set `data-domain` at the nearest subject boundary; use `--accent` for navigation and `--c-*` for technical objects. Keep a label's ink separate from the corresponding data mark. `scripts/tests/design.test.mjs` checks the two themes against their reading, code and figure backgrounds.

## Pull requests

Describe what changed and why, and for content changes give the source for any new number. The pull request template asks for this. Large edits to an existing page are easier to review when discussed in an issue first.

## Questions

Open an [issue](https://github.com/pandengyao/open-llm-notes/issues). For a factual correction, the issue template for corrections asks for the page, the claim, and the source that contradicts it.
