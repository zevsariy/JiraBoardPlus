---
name: jbp-jira-ui
description: Design, implement and visually verify Jira Board Plus controls embedded in Jira or extension pages. Use for JBP forms, board tools, dialogs, previews and AUI integration. Skip backend-only or unrelated Jira work.
---

# Jira Board Plus UI

1. Inspect the host page and current flow before editing. Compare with adjacent Jira buttons, fields, header and table. Record the frequent action, uncommon settings, persistence scope and network cost. If live access is unavailable use the repository browser fixtures and identify that limitation.
2. Keep the single JBP header entry. For contextual admin tools use one inline bar with a concise state, secondary settings actions and one primary action. Put complex options in separate named dialogs. Avoid floating action stacks, large permanent panels and duplicate confirmations.
3. Reuse src/jira-ui.js for injected components. Register it before each consumer in src/background.js and account for previously registered scripts. Scope CSS to the component. Use Jira semantic --ds-* variables, inherited typography, 4/8/16/24px spacing and AUI-compatible controls. For extension pages reuse src/ui-theme.js and its generator. Never style host controls globally.
4. Use JbpJiraUI.dialog for focus containment and Escape. Return focus to the trigger. Close the JBP modal before a native Jira confirmation. Keep status updates accessible and avoid animation when reduced motion is requested.
5. Explain the effect in the user's language. Show changes first, technical IDs and query text on demand. Put the affected scope and selected count next to the commit action. Provide clear loading, empty, error, conflict, cancel and retry states. Render Jira strings as text.
6. Read profiles locally. Opening a dialog or closing it without committing must not write options or fetch Jira data. Keep scheduled operations independent of visible UI. Preserve manual names, existing storage keys and defaults.
7. Test a real keyboard sequence and Escape, narrow and wide layouts, light and dark themes, long values, actual requests and persistence. Capture and inspect screenshots in a mocked browser before shipping. For swimlanes run node tests/swimlanes-browser.cjs and node tests/swimlanes-schedule-browser.cjs plus the unit suite. Report what was checked live versus offline.
