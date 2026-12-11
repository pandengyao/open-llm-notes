<!-- Thanks for the pull request. Keep it focused on one change. -->

## What changed

<!-- One or two sentences. For a content change, name the page. -->

## Why

<!-- The problem this solves. For a factual correction, what was wrong. -->

## Sources

<!-- For any new or changed number: the config, official code or paper it comes from, with a section, table or revision.
     Write “not applicable” for layout or wording changes. -->

## Checks

Files edited in the browser run the same checks in CI; leave the boxes unticked until CI reports. With a local checkout, run them yourself first:

- [ ] `npm test` passes (unit tests and content consistency)
- [ ] `npm run check` passes
- [ ] `npm run build` passes and `python3 scripts/check-pages.py` reports no broken links
- [ ] For layout or interaction changes: looked at the real page at desktop width and at 375 px
- [ ] I read [AGENTS.md](https://github.com/pandengyao/open-llm-notes/blob/main/AGENTS.md), and the change follows its writing rules

## Screenshots

<!-- Only for visual changes: before and after, desktop and 375 px. -->
