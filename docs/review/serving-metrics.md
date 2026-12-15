# serving-metrics · review record

Page: `src/content/topics/zh/serving-metrics.mdx`

## 2026-12-15 · Illustrated atlas

**Question.** Can equal average token intervals hide a stall?

**Answer.** Derive first-token delay, mean interval and worst interval from three request traces. The single-output boundary and the assumed bandwidth limit are separate cases.

**Where.** [**推理性能：首 token 时延、生成间隔与有效吞吐**](../../src/content/topics/zh/serving-metrics.mdx) · **平均值相同，最慢间隔不同** and `#python-example`. Trace: `serving-metrics`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
