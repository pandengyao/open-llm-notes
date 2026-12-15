# Nonzero mean and learned gain · review record

Page: `src/content/topics/zh/rmsnorm.mdx`

## 2026-12-15 · Reader edition

**Question.** Does omitting centering preserve the numerical mean?

**Answer.** No. The example separates centering, RMS division and unequal gains; the gain can change both direction and RMS.

**Where.** [**RMSNorm：不做中心化的均方根归一化**](https://pandengyao.github.io/open-llm-notes/rmsnorm/#worked-example), **非零均值与逐维增益**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

**Live review, 2026-12-15.** Can a line start with a full stop after an equation in **非零均值与逐维增益**? The 320 px local rendering showed this. The [**shared equation fix**](reader-edition.md#live-review-and-corrective-pass) keeps the punctuation attached while preserving scrolling inside long equations. **Status: Resolved.**

## 2026-12-15 · Illustrated atlas

**Question.** How can rescaling be distinguished from centering?

**Answer.** Compare a nonzero-mean input with its centered version, RMS-scaled vector and unequal learned gains.

**Where.** [**RMSNorm：不做中心化的均方根归一化**](../../src/content/topics/zh/rmsnorm.mdx) · **非零均值与逐维增益** and `#python-example`. Trace: `rmsnorm`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
