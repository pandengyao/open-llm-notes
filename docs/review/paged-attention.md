# Two page boundaries and a partial block · review record

Page: `src/content/topics/zh/paged-attention.mdx`

## 2026-12-15 · Reader edition

**Question.** How does a logical boundary change the physical address?

**Answer.** Neighboring positions seven and eight map to nonconsecutive physical blocks. Two remaining tail slots can be consumed without another allocation.

**Where.** [**PagedAttention：逻辑块映射与显存碎片**](https://pandengyao.github.io/open-llm-notes/paged-attention/#worked-example), **跨块寻址与尾块空位**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Which logical positions cross a physical block boundary?

**Answer.** Use ten tokens and four-token blocks to exercise both the boundary and a partially occupied final block.

**Where.** [**PagedAttention：逻辑块映射与显存碎片**](../../src/content/topics/zh/paged-attention.mdx) · **跨块寻址与尾块空位** and `#python-example`. Trace: `paged-attention`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
