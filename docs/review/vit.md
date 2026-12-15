# Patch projection and sequence scaling · review record

Page: `src/content/topics/zh/vit.mdx`

## 2026-12-15 · Reader edition

**Question.** What changes if both image axes double?

**Answer.** The shared patch projection still acts on four pixels per patch; six patches become twenty-four and the dense score count increases sixteenfold.

**Where.** [**ViT：图像分块与视觉 token 投影**](https://pandengyao.github.io/open-llm-notes/vit/#worked-example), **分块投影与序列长度**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Does doubling the width of an input always double the patch count?

**Answer.** No. Run the CLIP and Qwen image processors on the same two synthetic inputs. One crops to a fixed square; the other returns two different spatial grids.

**Where.** [**ViT：图像分块、共享投影与空间位置**](../../src/content/topics/zh/vit.mdx) · **分块投影与序列长度** and `#python-example`. Trace: `vit`; upstream replay: `scripts/observations/grid.py`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
