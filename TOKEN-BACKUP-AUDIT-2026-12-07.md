# Settings with token audit — 2026-12-07

Request: reinstalling the extension required re-entering Jira connection and AI credentials. Ordinary archives deliberately excluded the API key.

Added an explicit settings-with-secrets archive and download action, linked from AI settings. It includes the validated AI key and activation alongside the existing supported settings. Ordinary and legacy archive behavior stays unchanged. Preview masks credentials and explicitly describes token replacement, including token-only changes. Selected import preserves unrelated settings, checks current values and permissions, and atomically saves a rollback archive including the previous token when replacing credentials.

Validation: node --test tests/*.test.cjs — 300/300 passed. node tests/restore-browser.cjs — passed in an isolated extension profile: download/upload roundtrip with synthetic token, no token in preview DOM, selected restore, backup/recovery, conflicting edits, failed writes, narrow viewport and zero HTTPS requests. Mobile screenshot inspected. No real settings or credentials were accessed or changed. Live verification after installing the accumulated 0.54.24 remains pending; no release published.
