# Knowledge system · editorial and engineering decisions

**2026-12-16 · Local review, not a release.** This document records decisions and the data contract, not a parallel edition of any article. **[Review ledger](review/knowledge.md)** · **[Contributor workflow](../CONTRIBUTING.md#correct-one-claim)**

## What to keep

The durable unit is a **claim with a boundary and a way to challenge it**. A definition, a model launch digest or a diagram without quantitative consequences is cheap to regenerate. Keep the input that makes two plausible answers disagree, the derivation, the exact implementation revision, the observation and the reason an apparently similar result may not transfer. Let a reader predict what will change, vary one input, explain the result, then check the source or report a discrepancy.

Keep the existing three subject areas. They answer **where** a mechanism sits. Fundamentals, frontier and evolution answer **how to investigate it**. Do not give each lens a separate article, model list or taxonomy. Use the existing [**learning paths**](../src/data/learning.ts) for ordered study and [**investigations**](../src/data/investigations.ts) to compare a particular claim across sources. A line in the latter must resolve to an actual section, control or calculation. A new checkpoint belongs in an article only when it discriminates between designs, not because its name is new.

## Audit and decision record

**Baseline: `bc4b685` plus the separately reviewed visual working copy.** Inspected the MDX collection, layouts, topic grouping and redirects, figures, model data, source manifests, reading paths, correction form, tests and CI. Structural inventory and offline example checks cover every Chinese article. Editorial sampling concentrated on vision, positional encoding, attention, KV storage, scheduling, SFT, RLOO and GRPO. This is not a line-by-line re-derivation of 52 articles or a human review of their essence statements.

| Subject | Pages / mechanisms | Reading prerequisites | Scoped notes now | Registered experiments / recorded scripts | Editorial decision |
| --- | ---: | ---: | ---: | ---: | --- |
| Model architecture | 25 / 34 | 30 | 55 | 6 / 8 | Compare visual grids and injection paths in VLM. Keep the rotation derivation on M-RoPE and the projector header on VLM. |
| AI infrastructure | 17 / 18 | 20 | 33 | 6 / 2 | Separate retained bytes, candidate count, actual traffic and time. Reuse the calculator, not a second capacity estimator. |
| Post-training | 10 / 10 | 17 | 19 | 1 / 1 | Distinguish label masks from group baselines. Expose the missing-score counterexample before adding another optimizer article. |

**Baseline gaps.** Only 28 reading routes had a structured source panel. The other 24 were not necessarily uncited: much of the evidence was in prose and could not be addressed as a scoped claim. All 52 now have a panel. The 107 entries include teaching assumptions and repeated references with different scope; they are not 107 distinct publications. The 13 registered experiments exclude unregistered widgets and native form controls. All five merged articles retain their component anchors. Article count, featured-model order, stack, deployment and historical redirects are unchanged.

**Evidence ladder.** A paper documents a proposed mechanism or its own evaluation. A checkpoint config describes that artifact; a framework commit shows one implementation. A saved processor run tests shapes, not perception. A PyTorch arithmetic replay is not a trainer run. A byte formula is not a GPU benchmark. The source note and original context must make these distinctions visible. Preserve disagreement rather than silently reconciling different versions. Require human review for interpretation or publication.

**Sampling policy.** Run `python3 -I scripts/check-new-models.py --json`. On 2026-12-16 the 45-day check surfaced, among others, Inkling-2-Small and MiniCPM5-15B-A2.5B. Neither is a drop-in control for the selected within-family grid comparison. The existing Qwen4-35B-A3B profile supplied a recent counterexample: the [**official repository**](https://huggingface.co/Qwen/Qwen4-35B-A3B/tree/c93e56b88723044caa5fb44d752795e41f7a0cc8) had 331,870 downloads and 9,963 likes at sampling. These mutable signals are selection context, not evidence of quality. The [**announcement**](https://github.com/QwenLM/Qwen4/blob/a2d8b7b6ebc9500b13725877f2cefacae5e72e25/README.md#L50) dates availability to December 4, not the December 3 repository creation date. Older models establish controls, not a current recommendation. No popularity ranking change; no new benchmark claim. Never treat a repository creation date as a release or a config field as proof of runtime behavior.

## Static interface, version 1

**[Generator](../src/pages/knowledge.json.ts)** · **[Scoped notes](../src/data/topic-evidence.ts)** · **[Source manifest](../public/observations/sources.json)** · **[Replay records](../public/observations/records.json)**

`GET /open-llm-notes/knowledge.json` is a static build output, also linked in Chinese HTML. It is never fetched on the default reading path. A local preview uses canonical publication URLs in the JSON; map the origin to the local server for staging. `schemaVersion` changes on a breaking change; readers should tolerate new fields. No inferred expert approval, confidence scores, copied article bodies or generated English placeholders.

- `articles`: canonical page IDs, formal and navigation titles, question, conclusion, domain, keywords, component IDs, prerequisite **article** IDs and fragment URLs. `source` is repository-relative. `mdxSha256` covers only MDX bytes, not imported components, the evidence directory or an entire build. Archive the JSON and deployment revision together when citing a historical state.
- `evidence`: `subject` (component or merged page), `type`, scoped `claim`, local citation `url` and external `link.url` where applicable. `arxiv` is a paper identifier, not a version guarantee. For a manifest-backed file use `file.source`, `file.path`, optional inclusive `lines`, `revision`, `fetched`, `licenseUrl` and `sha256`. The note ID is independent of display order. A changed source URL creates a new ID; it is **not** a permanent cross-revision alias. An unsourced teaching assumption is not external evidence.
- `sources`, `configs`, `captures`, `runs`, `experiments`: go from a page to the corresponding pinned repository, local file, original screen crop, script digest or hands-on control. Resolve IDs with `sourceManifest` and `observationRecords`. A source can be used by several claims. The index does not claim to extract every inline citation from prose.
- `components`: each maps to a canonical article and optional exact fragment. A directed relation points from this mechanism to `to`; `needs` is a conceptual dependency, `part_of` a scoped composition, `optimizes` a target cost, `pairs_with` a complementary use, `alternative` a different option and `evolves_from` an earlier design. Read `why`; the reverse direction is not automatically a causal claim. Only the explicit MDX prerequisites define reading order. Do not topologically sort all relations.
- `models`: immutable configuration link and reference dimensions. `contextLayers` counts context-processing blocks, not every MoE-only block. `readingTopics` contains ordinary component IDs. `readingVariants` records a named mechanism, its display name and the absolute URL of the relevant section, not the nearest historical component. A variant may land in a different article (QSA in the cache chapter). Neither collection includes comparison-only readings such as DSpark versus sequential MTP. Links do not establish measured capability. `paths`, `lenses` and `investigations` point back into this same network.

For example, after building, locate a claim rather than quoting the entire page:

```python
import json
from pathlib import Path

index = json.loads(Path('dist/knowledge.json').read_text())
assert index['schemaVersion'] == 1
page = next(p for p in index['articles'] if p['id'] == 'grpo')
for note in page['evidence']:
    if note.get('file', {}).get('source') == 'trl-1':
        print(note['claim'], note['url'], note['link']['url'])
```

## Investment order

Effort estimates are editor/engineer days per focused batch, not delivery commitments. Do not use page counts as a quality score.

| Priority and status | Investment and benefit | Cost | Risk and exit test |
| --- | --- | --- | --- |
| P0 · implemented locally | Share evidence across HTML, direct corrections and static JSON. Validate addressable facts instead of duplicating prose. | Small–medium, 2–4 days | A correct link can still support the wrong claim. Check route ownership, hashes, exact review anchors, scoped content and independent arithmetic. |
| P0 · implemented locally | Three investigations spanning the three domains. Preserve both old and recent counterexamples and pinned Python outputs. | Medium, 3–5 days | Confounding model and library changes. Keep a controlled input, implementation-only comparison and explicit non-claims. |
| P1 · proposed | Add prior-revision aliases for citations and field-level change reports for tokenizer, precision and layer layout. Start with one family. | Medium, 3–5 days | Renamed fields masquerade as architecture changes. Validate one no-op rename and one real semantic change before widening coverage. |
| P1 · proposed | Reproduce a retrieval or serving result with a named hardware/provider owner. Measure prefill and decode separately under fixed prompts, batch policy, precision, warm-up and software revision. | Medium–high, 5–10 days plus compute | Hardware access, weight permissions and variance. Require raw observations, repeated trials, a baseline and a failure case. No weights or jobs authorized in this pass. |
| P2 · conditional | Add an independently edited English investigation and locale-specific index, or a claim diff feed, only when owners and consumers exist. | High, 1–2 weeks per pilot | Translation or stale mirror drift. Require bilingual review or a working client before rollout. |
| Not planned | Generated launch pages, an untyped node graph, a parallel CMS, a ranking bot or a chat layer that obscures original claims. | Avoided | Reconsider only if a measured reader problem cannot be solved with the current static system. |

**Review cadence.** At each model discovery, decide whether it changes a specific question. Before changing the pin, record the old one and run the same observation with both. At release, test a reader’s ability to predict, reproduce and disprove a boundary case and file a precise correction. Track broken citations, unmatched runs and unresolved review questions rather than page views alone.
