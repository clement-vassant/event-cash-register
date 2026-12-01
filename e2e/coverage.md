# End-to-end coverage

What each use case's e2e spec covers, and what is deliberately left to lower-level tests.
Maintained by the `qa` agent (`.claude/agents/qa.md`).

Source of truth: `docs/acceptance/<uc>.md`, one file per use case.

| Use case | Criterion | Spec file | E2E test | Status |
|---|---|---|---|---|
| — | smoke | `smoke.spec.ts` | `the backend reports itself healthy`, `the cash register web app loads` | passing |
| PrepareAnEvent (UC1) | A1.1 – A1.5 | — | — | use case not implemented yet |
| ComposeTheMenu (UC2) | A2.1 – A2.3 | — | — | use case not implemented yet |
| ComposeTheMenu (UC2) | A2.4 | — | — | pending: needs UC4 (open the stand) |
