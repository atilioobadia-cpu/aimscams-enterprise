# UI modernization baseline (Phase 0)

## Scope
- Source of truth for functionality/branding: existing repository and running app.
- Source of truth for visual direction: user-provided modernization spec in conversation.

## Existing foundation (inspected)
- Frontend: React + TypeScript + Vite (`src/`).
- Tokens: `src/tokens.css` already centralizes AIMSCAMS colors, typography, control sizes, spacing, radius.
- Global base styles: `src/main.css`.
- Navigation shell: `src/shell/AppShell.tsx` / `AppShell.css`.
- Report reference candidate: `src/accounts/AllLoanReportPage.tsx` uses shared `ReportPage`.

## Baseline notes
- Brand colors and Roboto tokens already exist in `tokens.css`; no palette change required.
- Spacing scale exists but is incomplete vs spec (missing 20/32/40 tokens). Additive tokens can be introduced without visual change.
- Shared report pages already use common `ReportPage` structure (good base for Phase 2 reference).

## Immediate implementation (this pass)
- Add additive spacing/radius tokens to `tokens.css` for the modernization scale.
- Create modernization docs folder for phased evidence.

## Risks / constraints
- Do not alter business logic, routes, API contracts, permissions, or calculations.
- Full systemwide modernization is multi-phase; requires incremental verified passes.
