# Per-layer bytes and incremental decode reads · review record

Page: `src/content/topics/zh/kv-cache.mdx`

## 2026-12-15 · Reader edition

**Question.** Are bytes appended equal to bytes accessed?

**Answer.** An additional position adds 64 bytes to a two-layer cache but the query depends on 256 logical bytes, not necessarily the same amount of HBM traffic.

**Where.** [**KV cache：因果复用与显存开销**](https://pandengyao.github.io/open-llm-notes/kv-cache/#worked-example), **追加一个位置的字节账**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
