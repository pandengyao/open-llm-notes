# vlm · review record

Page: `src/content/topics/zh/vlm.mdx`

## 2026-12-15 · Illustrated atlas

**Question.** How can an image marker stand for more than one embedding row?

**Answer.** Expand the grid after spatial merging, keep boundary positions separate, then check the merger output width against the shard index and BF16 tensor header.

**Where.** [**视觉语言模型：图像占位展开与跨模态对齐**](../../src/content/topics/zh/vlm.mdx) · **一处占位与六行特征** and `#python-example`. Trace: `vlm`; upstream replay: `scripts/observations/weights.py`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
