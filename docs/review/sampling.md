# Order-sensitive temperature and nucleus filtering · review record

Page: `src/content/topics/zh/sampling.mdx`

## 2026-12-15 · Reader edition

**Question.** Do temperature and nucleus filtering commute?

**Answer.** The threshold lies between the original and cooled top probabilities. One order retains two candidates, the other just one.

**Where.** [**解码采样：温度缩放与概率截断**](https://pandengyao.github.io/open-llm-notes/sampling/#worked-example), **温度与 top-p 的执行顺序**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Are model stop IDs and the generation defaults interchangeable?

**Answer.** Compare both files and the actual emitted ID list. The teaching calculation separately checks that temperature and truncation do not commute.

**Where.** [**解码采样：温度缩放与概率截断**](../../src/content/topics/zh/sampling.mdx) · **温度与 top-p 的执行顺序** and `#python-example`. Trace: `sampling`; upstream replay: `scripts/observations/generation.py`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
