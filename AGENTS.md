# Repository workflow

- All project changes must be tracked in Git and pushed to origin after appropriate checks. Keep unrelated user files out of the repository.
- RETEST-*.md files are local-only. Never stage or include them in release assets; do not delete the local copies.
- Maintain CHANGELOG.md for every release. For extension changes update manifest.json, package.json and UI version labels consistently.
- Publish releases to GitHub yourself. Do not stop at a local ZIP: use a version tag vX.Y.Z and attach the packaged extension. Do not move an existing tag or overwrite a published release silently.
- Run npm test and relevant browser checks. No requests to the user's corporate Jira: use mocked data.
- Build the distributable with python scripts/package.py; CI publishes it when a v* tag is pushed.
- Preserve the product name Jira Board Plus. Do not reintroduce company branding, corporate Jira URLs or role-specific naming.


## Skills for ongoing fixes

The user explicitly requested active use of relevant skills. Read the installed SKILL.md before first use in a session; use the available-skills catalog to resolve paths (currently under ~/.codex/skills). Apply skills to the affected area, not mechanically to unrelated changes.

- `diagnosing-bugs`: establish a reproducible failing check before fixing a confirmed defect; isolate its cause and verify the original symptom after the fix. Use mocked Jira data and redact diagnostic artifacts.
- `e2e-testing-patterns`: exercise user-visible behavior with isolated storage and intercepted network; prefer role/label locators and event-driven waits. Test failures, delayed replies and concurrent edits where relevant. Keep pure logic in unit tests.
- `chrome-extensions`: review content-script lifecycle, message handling, service-worker restart, persistent storage and permission scope when these are affected. Verify uncertain API claims against official documentation; do not expand permissions or rewrite unrelated code solely to match an example.
- `accessibility-compliance`: for panels, dialogs and JBP actions, check accessible names, keyboard opening/closing, Escape, visible focus and focus return, zoom/narrow layout, and status announcements. Automated checks alone do not establish full accessibility compliance.

For each fixed issue, record reproduction, cause, regression command/result and any remaining live-verification gap in the audit report. Distinguish isolated fixture checks from verification on the user's Jira.

During the current audit: do not send data to AI, publish Jira comments or change the user's current settings. Accumulate fixes for one later update; do not publish another release until the user asks for that update. This overrides the general immediate-release workflow above for this audit.


For UX/UI work, also apply `frontend-design` (clear hierarchy and plain action labels), `interaction-design` (immediate feedback, short non-blocking motion and reduced-motion support), and `design-system-patterns` (reuse existing semantic theme tokens). Keep JBP as one compact header entry; optimize frequent actions without adding floating toolbars or new persistent preferences. Verify the resulting UI visually as well as with keyboard and offline regression checks.
