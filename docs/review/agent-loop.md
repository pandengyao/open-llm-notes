# Agent Loop · Chinese preview · 2026-12-20

**Question.** With no second user message, what sends a test failure back to the model? Does the test's exit status control the loop?

**Resolved for the example.** The [**preview**](../../src/pages/agent/agent-loop.mdx) follows a request from the model endpoint to the client and back. In this version, a tool call sets the follow-up flag before the test finishes. A result changes what the next request can contain. Completing a response, completing an interaction and fixing the task are separate events. The [**sequence drawing**](../../src/components/common/AgentSequence.astro) marks the simulated endpoint explicitly. Keep the surrounding text readable without an animation, a live service or an open disclosure.

**Evidence checked on 2026-12-20.** The official [**App Server reference**](https://developers.openai.com/codex/app-server/) describes the client lifecycle. The [**function-calling guide**](https://developers.openai.com/api/docs/guides/function-calling/) describes model-facing calls and outputs. Implementation references use [**openai/codex, rust-v0.165.0, commit 360319d8**](https://github.com/openai/codex/commit/360319d8dee62d87e2d59fc0c21805d79519cfed), not a moving branch:

| Question | Pinned implementation |
| --- | --- |
| Where is the tool declared? | [**ThreadStartParams.dynamic_tools**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/app-server-protocol/src/protocol/v2/thread.rs#L145-L151), [**append_dynamic_tool_runtimes**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/core/src/tools/spec_plan.rs#L1588-L1602), [**build_prompt**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/core/src/session/turn.rs#L1688-L1704) |
| What asks for another step? | [**handle_output_item_done**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/core/src/stream_events_utils.rs#L317-L370), [**follow-up aggregation**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/core/src/session/turn.rs#L3004-L3019) |
| Which process runs the test? | [**DynamicToolHandler::handle_call**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/core/src/tools/handlers/dynamic.rs#L123-L173) parses arguments, [**item/tool/call**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/app-server-protocol/src/protocol/common.rs#L1852-L1856) requests client execution, and [**on_call_response**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/app-server/src/dynamic_tools.rs#L18-L55) submits the reply. Our Python client runs the toy test, not the built-in shell. |
| How does the result reach the next request? | [**drain_in_flight**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/core/src/session/turn.rs#L2601-L2624), [**history for_prompt**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/core/src/context_manager/history.rs#L600-L618), [**run_turn**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/core/src/session/turn.rs#L569-L622) and [**stop hooks**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/core/src/session/turn.rs#L735-L783) |

## Reproduction

**Resolved.** Two distinct checks share the same allowed operations and prewritten replies. The [**offline replay**](../../public/examples/agent_loop.py) needs only Python. It creates a temporary project, runs a child Python process for each test, and prints the accumulated tool outputs, not the full prompts. The [**regression suite**](../../scripts/tests/agent-loop.test.mjs) also substitutes the wrong fix: the partial-page test fails while the canned answer still claims success.

**Optional integration run.** With Python 3.12 and the pinned Codex CLI on PATH, run `python3 -I scripts/agent/codex_probe.py` from the repository root. The [**probe**](../../scripts/agent/codex_probe.py) follows the upstream [**dynamic tool test**](https://github.com/openai/codex/blob/360319d8dee62d87e2d59fc0c21805d79519cfed/codex-rs/app-server/tests/suite/v2/dynamic_tools.rs#L342-L370). It launches a real app-server with a fresh home and ephemeral thread, declares three direct tools, and serves scripted Responses events on loopback. The client only executes exact fixture operations; it never evaluates model-supplied code. No account, API key, private history or hosted inference is needed. The CLI may warn that it cannot create helper aliases under the temporary home; these tools do not use those aliases.

**Observed locally on macOS arm64.** Two independent runs matched the [**published projection**](../../public/examples/agent_loop.json) byte for byte. Each input entry lists only prior tool outputs keyed by call ID; `{}` is not an empty model input. The main run also preserves the paired fields from request two. No headers, environment instructions, generated session IDs or reasoning are included.

| Script | User turns | Requests to the local endpoint | Client tools | Observation |
| --- | ---: | ---: | ---: | --- |
| Repair | 1 | 4 | 3 | Failure, edit, passing retest, scripted reply |
| Empty result | 1 | 2 | 1 | The same failed client event but an empty output list, not an absent reply |
| Paired calls | 1 | 2 | 2 | Both outputs arrive in one follow-up; this does not measure parallelism |
| Reply only | 1 | 1 | 0 | The turn completes without running a test |

**Resolved during review.** The first desktop draft inherited no centering rule across the layout slot; scope the reading measure to this preview. Keep Chinese title phrases together and bring the second request into the first 812 px on phones. Keep the full payload excerpt in a disclosure, not on the main reading path.

**Pending verification.** Editorial review and a future navigation decision remain open. This is a Chinese-only TODO, `noindex`, outside the homepage, component lists and default recommendations. The experiment does not establish how a real model would choose an edit, remote validation of empty outputs, tool latency, billing or the behavior of other Codex versions.

## Editorial scope · open for discussion

**Proposal, not a public directory.** Organize by observable questions: who executes an action (local tool versus MCP), what influences it (project instructions, skills and hooks), what survives the next request (context, summaries, memory and cache), and who can act (permissions, sandbox and delegated agents). Pair a pinned implementation or protocol with a small counterexample in each case. Compare products only on matched tasks and evidence. Treat a harness as the composition of those mechanisms, not as another framework tutorial. Defer self-improvement questions until repeatable evaluation and isolation are established. No additional pages or product changes are part of this preview.
