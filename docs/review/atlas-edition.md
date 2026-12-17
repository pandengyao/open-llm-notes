# Illustrated atlas · 2026-12-15

## Editorial audit

The starting revision for this pass is `59e29f91d2d6c90219982bb4e398c6b6f9153dc3`. Its 42 articles already had the [reader edition](reader-edition.md) calculations; the gaps were discoverability, runnable code, several missing prerequisite chains and the distance from toy examples to actual files. Release was explicitly requested after testing. Release authorization is **not** verification of the essence sentences. New entries remain pending human review. No automatic English translations, model ranking changes or replacement of historical measurements.

| Area | Articles | Component IDs | Rationale |
|---|---:|---:|---|
| Architecture | 23 → 25 | 32 → 34 | Separate attention foundations from state reduction. Learn positions before multi-axis examples; follow ViT with sequence fusion, then audio/video synchronization and output. |
| Systems | 15 → 17 | 15 → 18 | Add measurement, distributed partitions and training memory. Combine admission and chunk budgeting while preserving the two component links and both examples. |
| Post-training | 4 → 10 | 4 → 10 | Separate fitting a reward from optimizing a policy. Teach critic estimates, leave-one-out and relative advantages, then outcome/step supervision and tool trajectories. Contrast teacher traces with student prefixes. Keep LoRA with SFT rather than making an extra page for the parameterization. |

Eight paths now cross the three sections. The 22 existing comparison profiles are independent of the checkpoints selected for file inspection. The five grouped articles cover fifteen component IDs whose old routes are retained. `MovedPage.astro` preserves the query and disambiguates the two scheduling articles’ shared anchors with JavaScript. Without JavaScript the static fallback targets the corresponding component heading, not an arbitrary old subheading.

**Implementation.** The reading route, formal and short titles, preview choice, question, takeaway, prerequisites and search terms come from the MDX collection. The catalog owns ordering, components own architectural identity, and `articles.ts` maps component IDs to reading routes. The graph checker rejects missing prerequisites and cycles. Diagram geometry, numerical trace data, locale labels and captions have separate owners. Phone screenshots retain their original aspect ratio and have touch, keyboard and full-resolution access. The technical screenshots retain upstream text; Chinese alt text and captions supply the explanation outside the pixels.

## File evidence and reproduction

**Sources:** [snapshot manifest](../../src/data/snapshots.json), [source and capture hashes](../../public/observations/sources.json), [recorded tensors, versions and stdout](../../public/observations/records.json), [attribution](../../public/observations/NOTICE.txt), all collected on 2026-12-15. Each source has a full commit, license pointer, host and retrieval date. The 20 checked-in JSON files from seven checkpoints are a subset of the 47 hashed paths in fifteen repositories, not an additional 20 sources. Screenshots were captured in Chrome from Hugging Face's revision-specific tree or blob view at 2× density, cropped to the directory or specified source lines and saved losslessly. The crop is not a reconstruction; line references and supporting evidence live outside the pixels. Refresh screenshots manually if a pin or covered line changes.

- **Text.** The Qwen3-0.6B chat checkpoint is not the Base model used by earlier experiments. Compare both BPE representations, a user message, exact round-trip encoding, tensor names, head counts and generation defaults. Missing sidecars are not synthesized.
- **Multimodal.** Qwen2.5-VL and the LLaVA checkpoint use different processors. Read the shard index for filenames and the JSON header for shape and dtype. For Qwen2.5-Omni, process synthetic audio and frames, then derive the number of slots. The model output was not generated. Transformers v4.53.3 is a **source reading** pin, not the local processor version.
- **Storage and runtime.** The DeepSeek-V3 examples distinguish code licensing from model licensing. Qwen2.5 GPTQ and AWQ compare physical axes; the other examples examine a GPTQ sidecar, a BitsAndBytes config and a GGUF directory and quantizer source. The serving example parses argument declarations in vLLM and SGLang instead of launching engines or reporting benchmarks.
- **Metadata boundary.** Five Safetensors headers are accessed with two bounded HTTP 206 requests per shard. Only the eight-byte little-endian length and the declared JSON region are read, 276,039 bytes in total including prefixes. Reject unexpected ranges, lengths or digests; never read the tensor region. No GGUF data, model loader, repository-supplied Python execution, GPU inference or training is involved. The nine small local scripts run in isolation with a temporary working directory containing verified source data. `@records.json` is the intermediate metadata, not a model file.

**Commands.** Run `npm test`, `npm run check`, `npm run build`, `python3 scripts/check-pages.py` before release. For the optional replay use Python 3.12 with requests, Transformers 5.17.0, tokenizers 0.23.2, PyTorch 2.11.0, torchvision 0.26.0, NumPy 2.3.5 and Pillow 10.4.0. These checks do not change the default offline CI dependencies.

```bash
python3 -I scripts/check-examples.py --torch
python3 -I scripts/model-snapshots.py --upstream
python3 -I scripts/inspect-model-files.py --upstream
python3 scripts/check-reading.py http://localhost:4321/open-llm-notes/ --channel chrome --widths 375 390 1024 1440
```

Use the actual port of the local production preview. The last command requires Playwright Python and Chrome. Replace the site root for production verification. To refresh the run record after a reviewed script change, explicitly add `--record` to the inspection command and then replay without it. Do not relabel a paper measurement as a local run. The browser test compares the free-input Web Worker result with the pinned Python run and checks the code and stdout visible in the reader, not a separate summary.

## Review and rollback

**Question.** Can passing unit tests still leave the site unreadable or misleading?

**Answer.** Yes. Local review identified an overflowing sampling label, a tokenizer edge, closing punctuation detached from inline math in explicit MDX tags, ambiguous projection geometry, stale dev metadata, long source path breaks and two-digit hex bytes wrapping in expanded state. Fixes are in the shared figure, prose and evidence components. Recheck the rendered site in both themes, including expanded details, article jumps, redirects, the mobile drawer and experiment resets. Keep independent HTTP/DOM checks separate from the action tests. Per-article questions are recorded beside this file; the articles themselves remain the review source of truth.

**Status: Resolved** for the implementation changes. Human verification of new essence sentences is not implied.

**Release path.** The existing main-branch workflow builds from the lockfile, runs the required checks and deploys the static artifact. Keep the previous successful revision available. If rollback is needed, revert only the release commits in reverse order, run the same gates and publish the revert through the same workflow; do not reset or force-push a shared branch. Recheck the published paths and anchors after rollback.

## 2026-12-17 · Article groups versus mechanism groups

**Question.** Why did a diagram change width or switch to a side caption when a neighboring family had a different number of entries?

**Answer.** The old `data-count` rules sized each segment independently. `Catalog.astro` and `ArticleAtlas.astro` now use ordinary ordered grid placement and inherited tracks: item count limits a group's span, not the size of a cell. No dense placement. The subject catalog expands the components of merged articles. `sectionCaptions` reads their actual MDX headings by stable slug; model-specific names, comparison scopes and notes are a separate `PartCard` path. `Thumb` retains the viewBox and makes better use of small mats.

**Verification.** On a local production build, followed every home group, article and merged section (19 + 52 + 15) to its rendered heading, returning after each. The 62 subject entries matched the expanded home links. Checked six viewport widths (1440, 1280, 1024, 768, 375, 320), both themes and both desktop sidebar states. Across 48 subject layouts, frame width spread was at most 0.016 CSS px; no label intersections or clipped text were detected by bounding-box checks. The 1280 px subject catalog uses two side-caption columns with the rail open and four stacked-caption columns with it closed. These are observations, not breakpoints based on viewport width.

**Status: Resolved** for the layout and linked headings. A live dev process temporarily retained stale MDX metadata; a fresh dev start and static build were checked separately. Browser checks must use an immutable copy of the build if another build is running: an intermediate rebuild briefly removed the profile under test. No inherited article findings or editorial flags were changed.
