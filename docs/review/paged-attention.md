# Two page boundaries and a partial block · review record

Page: `src/content/topics/zh/paged-attention.mdx`

## 2026-12-15 · Reader edition

**Question.** How does a logical boundary change the physical address?

**Answer.** Neighboring positions seven and eight map to nonconsecutive physical blocks. Two remaining tail slots can be consumed without another allocation.

**Where.** [**PagedAttention：逻辑块映射与显存碎片**](https://pandengyao.github.io/open-llm-notes/paged-attention/#worked-example), **跨块寻址与尾块空位**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
