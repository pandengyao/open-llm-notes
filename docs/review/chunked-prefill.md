# Changing decode load and a partial last chunk · review record

Page: `src/content/topics/zh/chunked-prefill.mdx`

## 2026-12-15 · Reader edition

**Question.** What if the decode load changes at each iteration?

**Answer.** With a budget of eight, the final chunk uses only two slots. Filling every step with decode work instead can starve prefill.

**Where.** [**分块预填充：token 预算与解码间隔**](https://pandengyao.github.io/open-llm-notes/chunked-prefill/#worked-example), **解码负载变化时的分块预算**. See the [edition ledger](reader-edition.md) for title history and shared browser checks.

**Status: Resolved.** The revised essence remains pending human review.
