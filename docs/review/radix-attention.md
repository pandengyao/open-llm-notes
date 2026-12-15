# Prefix split and a matching but unusable suffix · review record

Page: `src/content/topics/zh/radix-attention.mdx`

## 2026-12-15 · Reader edition

**Question.** Can an identical suffix extend a cached prefix?

**Answer.** No. The fourth token diverges, invalidating the two matching suffix tokens; whole-block reuse can shorten the hit again.

**Where.** [**RadixAttention：基数树索引与前缀复用**](https://pandengyao.github.io/open-llm-notes/radix-attention/#worked-example), **公共前缀与相同后缀**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
