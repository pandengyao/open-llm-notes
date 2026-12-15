# training-memory · review record

Page: `src/content/topics/zh/training-memory.mdx`

## 2026-12-15 · Illustrated atlas

**Question.** What does a ZeRO state estimate omit?

**Answer.** Apply successive sharding factors to parameters, gradients and optimizer state; activations, gathers and allocator peaks are not part of that persistent-state count.

**Where.** [**训练显存：ZeRO 状态分片与激活重计算**](../../src/content/topics/zh/training-memory.mdx) · **分片后仍需聚合一层** and `#python-example`. Trace: `training-memory`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
