# Navigation destinations audit — 2026-12-07

Problem: the Jira workspace mixed embedded section buttons and actions opening extension tabs under topic headings, without disclosing their different behavior.

Changed the workspace navigation to two destination groups: inside Jira and new tab. External actions have a visible arrow, accessible destination labels and tooltips. The current-section separate-tab action has an explicit label. Both routing and grouping use the same externalSections list. Existing routes, settings and storage are unchanged.

Validation: tests/embedded-browser.cjs passed with mocked Jira: six embedded destinations, three external destinations, correct outgoing messages, active section retained, current section opening separately, existing embedded workflow and cleanup. Wide and 390px screenshots inspected; no horizontal navigation overflow. No live Jira, AI or user settings accessed. Live verification after update remains pending.
