# A collision in one hash table only · review record

Page: `src/content/topics/zh/ngram-embedding.mdx`

## 2026-12-15 · Reader edition

**Question.** Does a single collision erase the distinction?

**Answer.** Two different bigrams collide in one table but separate in the other. This shows what concatenation preserves, not a production collision rate.

**Where.** [**N-gram 嵌入：多路哈希与上下文查表**](https://pandengyao.github.io/open-llm-notes/ngram-embedding/#worked-example), **一次碰撞与多路寻址**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.

## 2026-12-15 · Illustrated atlas

**Question.** Does one hash collision imply identical lookups?

**Answer.** The two histories collide in one table and separate in the second. No collision-free guarantee is implied.

**Where.** [**N-gram 嵌入：多路哈希与上下文查表**](../../src/content/topics/zh/ngram-embedding.mdx) · **一次碰撞与多路寻址** and `#python-example`. Trace: `ngram-embedding`.

**Status: Resolved.** [Shared checks and scope](atlas-edition.md). This is not an essence verification.
