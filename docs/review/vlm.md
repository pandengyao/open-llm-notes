# vlm · review record

Page: `src/content/topics/zh/vlm.mdx`

## 2026-12-15 · Illustrated atlas

**Question.** How can an image marker stand for more than one embedding row?

**Answer.** Expand the grid after spatial merging, keep boundary positions separate, then check the merger output width against the shard index and BF16 tensor header.

**Where.** [**视觉语言模型：图像占位展开与跨模态对齐**](../../src/content/topics/zh/vlm.mdx) · **一处占位与六行特征** and `#python-example`. Trace: `vlm`; upstream replay: `scripts/observations/weights.py`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.

## 2026-12-16 · Evidence and change over time

**Question.** What changes if the visual sequence length stays the same?

**Answer.** The encoder can change its attention boundaries and the language model can receive features at additional depths. Matched processor inputs verify row counts only. The paper ablation is a separate internal checkpoint, not the 8B Instruct model.

**Where.** `#vision-evolution`, `#vision-grid`, `#vision-frontier`, `VisionGrid.astro` and `scripts/observations/vision_grid.py`.

**Status: Open for discussion.** See the [**local verification record**](knowledge.md). Release approval and essence verification are separate.
