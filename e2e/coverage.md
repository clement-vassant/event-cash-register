# End-to-end coverage

What each use case's e2e spec covers, and what is deliberately left to lower-level tests.
Maintained by the `qa` agent (`.claude/agents/qa.md`).

Source of truth: `docs/acceptance/<uc>.md`, one file per use case.

| Use case | Criterion | Spec file | E2E test | Status |
|---|---|---|---|---|
| — | smoke | `smoke.spec.ts` | `the backend reports itself healthy`, `the cash register web app loads` | passing |
| — | theme (Material redesign, batch 1) | `theme.spec.ts` | `the organizer can switch to dark mode and keeps it after a reload` | passing |
| PrepareAnEvent (UC1) | A1.1 – A1.5 | — | — | use case not implemented yet |
| ComposeTheMenu (UC2) | A2.1 – A2.3 | — | — | use case not implemented yet |
| ComposeTheMenu (UC2) | A2.4 | — | — | pending: needs UC4 (open the stand) |

Out of e2e scope for the theme (covered by the Vitest screen tests of `frontend/src/theme/`):
switching back to light mode, an unreadable or throwing `localStorage` falling back to the
light theme, touch target sizes, colour tokens.
