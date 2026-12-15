# on-policy-distillation · review record

Page: `src/content/topics/zh/on-policy-distillation.mdx`

## 2026-12-15 · Illustrated atlas

**Question.** Is a shift in sampled prefixes equivalent to reversing KL?

**Answer.** No. Hold both conditional KL values fixed and reweight them with teacher and student visits; the divergence direction is unchanged.

**Where.** [**推理蒸馏：学生前缀分布与教师轨迹监督**](../../src/content/topics/zh/on-policy-distillation.mdx) · **固定两条分支的误差，只改变采样权重** and `#python-example`. Trace: `on-policy-distillation`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
