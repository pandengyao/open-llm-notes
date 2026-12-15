# Norm drift and unequal learned gains · review record

Page: `src/content/topics/zh/qk-norm.mdx`

## 2026-12-15 · Reader edition

**Question.** Can learned gains reverse the key ranking?

**Answer.** A common positive query scale disappears with ideal RMS normalization. Unequal channel gains change relative scores even if both keys were normalized.

**Where.** [**QK-Norm：逐头归一化与注意力分数尺度**](https://pandengyao.github.io/open-llm-notes/qk-norm/#worked-example), **范数漂移与方向重加权**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Does normalization remove all control over attention scale?

**Answer.** The example separates a common input rescaling from an unequal learned coordinate gain.

**Where.** [**QK-Norm：逐头归一化与注意力分数尺度**](../../src/content/topics/zh/qk-norm.mdx) · **范数漂移与方向重加权** and `#python-example`. Trace: `qk-norm`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
