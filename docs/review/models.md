# Model navigation · local review, 2026-12-16

**Status: Open for discussion. TODO: human review and release approval.** This change does not publish anything, approve model claims or reopen the text of the overview. It builds on the uncommitted visual and knowledge passes. The prior [**knowledge review**](knowledge.md), QSA boundary, [**KV cache**](kv-cache.md) and [**VLM**](vlm.md) questions remain independent and open.

## How can readers start from a name without knowing an attention family?

**Answer.** The Chinese tabs now read “热门模型 / 模型结构 / 工程实现 / 后训练” on every screen. Learning paths and comparison keep their existing secondary links. The English edition has no new sections. In the model directory, the first open disclosure after the overview lists the featured names. A separate “按架构查找” button skips the entire list and moves focus to the first family without changing the URL or scrolling the page underneath. There is one scroll container and no hidden tail. The four model families start folded unless active or the reader chose otherwise. **Where:** `src/data/nav.ts`, `Base.astro`, `Sidebar.astro`, `src/i18n/zh.ts`. **Status: Open for discussion.** On a phone the closed drawer still does not advertise the shortcuts. A models-only trigger label rather than another overview panel is a possible follow-up, not implemented.

## Does this create a second model or overwrite my fold state?

**Answer.** No. `featuredModels()` projects existing objects; `modelItem()` formats both destinations. Shortcuts never enter `sections[].groups`, the route generator, previous/next, the model count or the search index. The archive link alone marks the page; when the reader deliberately folds its branch, the summary carries the name and the single `aria-current` instead. Old arrays and explicit open/closed choices remain readable in `llmu-side-fold2`. Saving a fold does not replace other groups' preferences. **Status: Resolved locally.**

## Which releases belong here?

**Answer.** [**Version checks, exact source links, field reports and decisions**](model-selection.md) cover every stored profile, the retained seven and the proposed addition from the archive. The original DeepSeek profile stays separate from its 1017 and 1214 successors even when config and reference code agree. No new model profile or automatic leaderboard. **Where:** `AGENTS.md`, `src/data/models.ts`, `scripts/check-new-models.py`. **Status: Pending verification** for missing evaluations, community generalization, new candidate profiles and human selection approval.

## Can a reader follow the mechanism both ways?

**Answer.** From a fresh directory, open DeepSeek-V4.1-Flash, check its sparse/compressed family and read the CSA2 note. The CSA card lands on the visible `#csa` heading of `sparse-compressed`, not just the article URL. The worked example is V4-Pro; the profile-specific note distinguishes CSA2. The article’s model list leads back to the same archive entry. The comparison link preserves the selected pair. On desktop, a real first-card → mechanism → model round trip also passed for each of the 22 profiles. **Status: Resolved locally.** No article or review flag changed.

## What was exercised, and what broke?

**Local Chrome, 1440, 1024, 375 and 320 CSS pixels, both themes.** Exercised first visit, keyboard and emulated taps, disclosure persistence, current entry, return navigation, jump target, focus wrap, model selection, search, comparison, the other domains and English. Verified all 22 model pages and adjacent links at all eight combinations. Tested the legacy fold array, 200 and 420 px sidebar widths, the desktop/drawer breakpoint and the real theme switch separately. `scripts/check-model-navigation.py` accepts the base URL, `--channel chrome`, optional `--screenshots` and `--expect-count` for isolated builds. Three temporary copies used no featured flags, the last two profiles in reverse order, and all profiles in reverse order. All kept the same 22-profile archive. The empty build also passed the reading check at 375 px in both themes.

**Repairs.** The general details marker added a second triangle and displaced the heading. It now excludes the shared `data-fold` disclosures. A reopened active group could place the selected link below the viewport (375 × 812: bottom at 841 px for Flash, 1061 px for ERNIE). Reposition after the disclosure finishes: the new bottoms are 532 and 713 px. The 1024 px picker initially wrapped the long name in an uneven six-plus-four grid; the larger minimum cell width now fits two even rows without tying selection to layout.

**Pending verification.** One intermediate concurrent run at 320 px reported a cross-document `ViewTransition opt-in disabled` browser error. No console filter or assertion was removed. Three traced runs, six rapid navigation cycles and two complete subsequent browser sweeps including the restored page passed. Root cause not isolated; retain this as a watch item. Tests use Chrome viewports and emulated touch, not physical devices, Safari, Firefox or a deployment.

## 2026-12-16 · Profile-to-mechanism review

**Question.** Do all featured card labels, diagrams and destinations describe the selected model?

**Answer.** The previous successful link checks did not establish that the target taught the right mechanism. Reviewed every one of the 80 rendered cards. Shared articles retain their controls, but named variants now carry their own mechanisms, diagram scopes and section links. The archive stores DSpark as a comparison with MTP, not as MTP adoption. The dated DeepSeek repos were not substituted.

**Where.** `model-readings.ts`, `models.ts`, `PartCard.astro`, the profile legend, reverse links, comparison and index. The previous CSA landing described earlier in this record remains the V4-Pro control; V4.1 now lands on `#csa2`. See the [**per-card source ledger**](model-mechanisms.md).

**Status: Open for discussion.** Local evidence only. No release, article approval or essence verification. Earlier review items retain their status.

**Follow-up: did the reader reach the right example and source?** At 1440, 1024, 768, 375 and 320 CSS pixels, light and dark, `scripts/check-model-mechanisms.py --walk-all` activated all 80 cards in each condition and checked headings, figure labels, adoption links and browser errors. The 70 shared principles and 9 named variants are separate from the 1 contrast (DSpark vs sequential MTP). A second walk continued through the source links for QSA, CSA2 and MiniMax in desktop and 375 px Chrome, both themes. All 12 reached the pinned URLs and rendered the target source text. Source fragments ran on synthetic CPU tensors; no checkpoint inference or kernel benchmark was performed.

**Repairs and limits.** The first content check could not see two delegated plate definitions, and the first walk found a missing KPool name in the destination heading. The same gates pass after fixing the definitions and heading. A concurrent navigation run reproduced the earlier transition error. Moved the existing cross-document opt-in to the document head. A separate run timed out while moving to the older CSA control; both headings must now settle at the scroll inset before continuing. Two full navigation sweeps passed without suppressing errors. An initial emulated tap on the external HF source did not navigate; after waiting for layout and checking hit targets, a touch/click trace and the complete source walk passed. **Pending verification:** the intermittent transition and tap behavior on physical devices. These results are not evidence of a deployment or approval.

## 2026-12-16 · White paper and technical colors

**Question.** Does a reader see the same group selection in the archive and in the article?

**Answer.** Yes for the local QSA path. Completed candidates carry a score and only the winner expands. The incomplete tail never competes for that score. Input, selected output and text use related but distinct paints. The tail uses amber, the selected complete block blue, and the skipped group a neutral edge. KPool shares those states, not the pooling algorithm. A prioritized local block in MiniMax is not this tail. Layer-strip shades now remain distinguishable from the canvas even when a category is pale. No model facts, order or links changed.

**Where.** `plates.ts`, `tones.ts`, the shared model picker and legend. The Ergo positional-label question and earlier article reviews are independent.

**Status: Open for discussion.** Local visual evidence only, pending human review. Prior content, approval and release statuses are unchanged.

## 2026-12-17 · One selection, two directory views

**Question.** Can a reader see the same picks in the body and sidebar, then compare all archived layer patterns without losing a bookmark?

**Answer.** Both views use `ModelRows.astro`. The first projects `featuredModels()` in display order; the archive still follows `archGroups`. With no picks the archive is the only view. Native fragments select the archive or one of its four families. A pending smooth history restoration could override a keyboard jump, so directory navigation is instantaneous. The selected underline was initially transparent during the global reduced-motion border transition; it now changes atomically. Layer and legend colors encode context access, not vendors. Window-only layers are half-height. Inkling 2 Mini has 24 sets of layer weights and 48 layer executions; the strip does not triple-count the loop. Nemotron excludes MoE-only blocks and says so explicitly.

**Evidence.** On 2026-12-17, retrieved only the official `config.json` at each [**pinned revision**](../../src/data/model-config-evidence.json). Replaying the [**per-checkpoint derivations**](../../scripts/fetch_layer_patterns.py) reproduced all 22 ordered strips, not just counts. The eight featured configuration objects also matched the [**earlier implementation review**](model-mechanisms.md). The new `distinction` fields use these pins and existing profile notes. The DeepSeek profile remains the generic repository at its recorded commit, not the 1017 variant. No benchmark, selection review or reranking was performed.

**Status: Resolved** for directory access. Checked the real list and isolated empty, one-item and full-archive selections, including a formerly featured model in ordinary search. Tested profile links, archive fragments, back/forward, reload, drawer and keyboard access. Stable-frame sampling is not physical-device testing. The prior Ergo, QSA, KV, VLM and narrow-table issues remain independent.

## 2026-12-17 · Inspect the layer strip without leaving the directory

**Question.** Where does one mechanism occur in the selected checkpoint?

**Answer and location.** `ModelRows.astro` derives buttons, positions and counts from the same [**stored layer patterns**](../../src/data/layer-patterns.json) as the strip. Buttons are siblings of the profile link. A second activation clears the marks. A short visible summary accompanies the marks, with all positions in the live region. Window-only layers retain half height. Positions are one-based storage positions, not loop executions; a filtered context-block strip is explicitly labeled as such. No new ranking, model facts or selection review.

**Resolved locally.** `check-model-navigation.py` compares each archive legend to its actual strip, checks single selection, deselection and the unchanged URL. In the featured view the QSA example marked positions 4 through 40 in steps of four. Tested the profile link, the corresponding principle and the archive separately. The pre-existing technical review items remain open.
