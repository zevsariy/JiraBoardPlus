# Settings with token audit — 2026-12-07

Request: reinstalling the extension required re-entering Jira connection and AI credentials. Ordinary archives deliberately excluded the API key.

Added an explicit settings-with-secrets archive and download action, linked from AI settings. It includes the validated AI key and activation alongside the existing supported settings. Ordinary and legacy archive behavior stays unchanged. Preview masks credentials and explicitly describes token replacement, including token-only changes. Selected import preserves unrelated settings, checks current values and permissions, and atomically saves a rollback archive including the previous token when replacing credentials.

Validation: node --test tests/*.test.cjs — 300/300 passed. node tests/restore-browser.cjs — passed in an isolated extension profile: download/upload roundtrip with synthetic token, no token in preview DOM, selected restore, backup/recovery, conflicting edits, failed writes, narrow viewport and zero HTTPS requests. Mobile screenshot inspected. No real settings or credentials were accessed or changed. Live verification after installing the accumulated 0.54.24 remains pending; no release published.


Correction after user review: removed the separate token export button and AI settings link. The existing general local-data export now always includes AI configuration and optionally its token in the SAME archive as reports, plans, snapshots and settings. Version 2 explicitly signals credentials; legacy v1 keeps the previous key on import. Existing private settings archives remain readable. Expanded general export to include board workspaces, native dashboard layouts, templates/drafts and assistant/navigation records. Settings restoration still imports only supported settings, not all archived data collections.

Regression: general export download with and without token, full report data retained, masked preview, AI restored from the general file; unit tests for v2 credentials and legacy v1. No user storage changes or real Jira/AI traffic.
