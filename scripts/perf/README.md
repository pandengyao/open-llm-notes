# Motion acceptance scripts

Each `.js` file is a measurement that runs inside the page: it triggers a state change and records every frame interval and the positions of key elements.

| Script | Page | What it measures |
|---|---|---|
| **suite.js** | kv-cache/ | **Runs through the main state changes in one go and asserts on them** (frames and positions while collapsing/expanding the sidebar, real mouse drag to resize, double-click to restore, the step-through figure, the calculator, collapsible asides in the text). Exits with 1 on any failure |
| **lab-playback.js** | any lab under labs/ | Changes an input, steps to the end, and checks that replay keeps the parameters, that pause works, and that reset restores the defaults |
| **picker.js** | home page | **Model picker, with assertions**: frames when opening "all models", focus, search, keyboard selection, the selection staying in the featured row, closing with Esc and by clicking outside |
| **thumbs.js** | home page | **Card thumbnails**: text out of bounds or overlapping other text is a failure; text sitting on a shape edge is only noted. Run after adding a new illustration (1280 wide) |
| toggle2.js | kv-cache/ | Sidebar collapse, expand, and interruption midway: positions of content and sidebar, longest frame |
| resize.js | kv-cache/ | Whether dragging the sidebar width follows the pointer, saves only on release, and double-click restores |
| fold.js | mla/ | Height changes when folding sidebar groups, interruption midway, persistence |
| search.js | gqa/ | Search dialog entrance, highlight movement, exit, focus returning to where it was |
| toc2.js | kv-cache/ | After clicking the on-page table of contents, the highlight stays on the clicked item |
| kvsteps.js | kv-cache/ | Frames in the step-through figure when changing steps, changing modes, and clicking rapidly |
| calc.js | kv-cache/ | Calculator bars sliding when switching models, slider following the pointer while dragging |
| gqa.js | gqa/ | K and V moving together when the group count halves |
| merge.js | gqa/ | Reveal, tab switching, focus |
| home3.js | home page | Longest frame when switching models |
| details.js | kv-cache/ | Expanding and collapsing asides in the text, interruption midway |
| predict.js | kv-cache/ | Expanding and collapsing the "guess first" explanation, focus |
| reduce2.js | kv-cache/ | No translate animations with reduced motion (use with REDUCE=1) |
| **frames2.js** | any component page | **Frame check for every interactive figure on the page**: clicks each button and drags sliders back and forth, warming up once before measuring; anything over 20ms is measured again and fails only if both runs exceed it. With REDUCE=1 it also checks for translate and scale animations. Exits with 1 on any failure |
| **hydrate.js** | any page | All interactive figures are hydrated and no content overflows the right edge of the page (KaTeX radical SVGs excluded) |

`wshot.mjs` is not a measurement script but a screenshot tool: `node scripts/perf/wshot.mjs <page url> <output.png> [widget index=0] [width=1440] [dark]` captures just that one interactive figure; pass the last argument for dark mode.

`run.mjs` collects errors thrown in the page; a measurement script may return `{ fail: [...] }`, and if it has any entry, or the page throws, the process exits with 1. Inside the page you can call `await window.__drag(x0, y, x1, steps)`, which goes through the browser's real mouse input rather than script-synthesized events.

Pass bar: no dropped frames after the page has loaded (16.7ms per frame at 60 Hz). In headless Chrome the idle frame interval itself jitters up to about 17.7ms (measured 2026-11-27, median 16.7ms), and a real dropped frame lands around 33ms, so frames2.js uses a 20ms threshold; a few older checks in suite.js still use 17ms and re-measure when exceeded. On the dev server the first interaction may cost an extra frame because components are still loading or font subsets are still downloading, so measure the production build with `npx astro preview`.

When checking all component pages in bulk, open only one Chrome at a time and run page by page (about half a minute per page); don't launch many in parallel.
