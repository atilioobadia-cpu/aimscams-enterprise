# Systemwide route code audit update

Current disposition: **UNVERIFIED**. This audit is a route inventory and source-trace checkpoint. It does not certify route contracts, data behavior, security scope, accessibility, or UI acceptance.

## Inventory and test coverage

- The registered route table contains 52 primary patterns and 82 child patterns. The separate full route inventory contains 139 entries, including `/access` and four `/dev/ui-v2` routes.
- The central Playwright route expectation set has 37 primary routes and 9 child examples. It does not assert every inventory entry. Other workflow specs test selected behaviors, but no single acceptance test covers all 139 routes and their applicable states.
- The route-level CSV records the route registry label, module, permission and registered status, App component where a direct map exists, and explicit gaps. `ExistingTestFiles` is a literal source match only and must not be read as proof that the route contract passes.
- `/account/loan-application/edit/:id` has a dedicated valid-record workflow spec using a synthetic application fixture. A missing/invalid record-ID matrix and full denial, error-recovery, responsive and visible acceptance still need evidence.

## Confirmed report findings

- Financial Position (`src/accounts/FinancialPositionPage.tsx`) sends one `asOfDate`. Its UI exposes `Between`, `On`, `Before`, and `After`, but the API accepts only an as-of date. A between range is reduced to one date, an after condition becomes today, and the start of the range is discarded. These controls do not currently implement distinct complete filter semantics.
- Financial Position exposes PDF, Excel and CSV menu items, but each handler only closes the menu. No export occurs.
- The Financial Position service (`backend/Reporting/FinancialPositionService.cs`) combines opening balance and journal net through the as-of date, then compares assets against liabilities plus equity. The recorded synthetic-data difference of Cr 337,637.49 requires finance review of the authoritative balance-sheet basis, including treatment of current-period income/expense and any unposted or excluded records. This report does not infer a financial rule.
- The Financial Position ledger rows use `onClick` on table rows without an equivalent keyboard-operable control. Keyboard behavior is unverified and the current row interaction is an accessibility issue candidate.
- Teller and Inter-Branch reconciliation pages have `finally` logic that clears loading, retry controls, denied states and empty states in source. Their endpoints and service implementations exist, but no focused frontend/backend test references were found for these routes. Prior visible observations saw loading text. Current request completion/retry behavior has not been visibly accepted.
- Inter-Branch reconciliation service returns every institution transaction with a branch and sets target branch fields to null. It labels the view as branch reconciliation, but no receiving-branch data or branch-specific filter exists in this handler. Product/security owners must confirm whether source-branch listing is the intended report contract.
- Teller and Inter-Branch reconciliation endpoints authorize `reports.view` and pass only institution ID to the service. They return institution-wide rows and have no branch filter in these handlers. Confirm this against the approved branch-permission model before acceptance.

## Checks performed in this audit session

- `npm run typecheck`: PASS after the route-test fixture and visible-text normalization adjustments already present in the working tree.
- `npm run build`: PASS.
- The corrected desktop route-render/child-route Playwright sweep passed earlier in this session lineage. A fresh complete system suite is not confirmed here.
- A mobile navigation sweep was attempted using a temporary config. It did not produce a completed result before the runner stalled and was interrupted. Status remains UNVERIFIED.
- Vite reports ready on port 5173, but the visible in-app browser timed out on both `localhost` and `127.0.0.1`. No current visible acceptance evidence was collected.

## Decisions and evidence still required

1. Reconcile existing product/finance decisions with the Financial Position basis and formalize date-range semantics, report columns, and export formats.
2. Confirm whether branch-scoped users may access institution-wide teller and inter-branch data and whether Inter-Branch needs target-branch records.
3. Add route-specific assertions for exact API calls, scope and authorization, invalid IDs, empty/error/retry paths, export contents, and pagination where applicable. Start with the three report findings above and the loan-application edit path.
4. Complete current visible in-app browser acceptance route by route across all 139 inventory entries, including applicable nested paths, dialogs, wizard states, keyboard behavior and narrow/desktop viewports. Record screenshots or live AX evidence and console findings.
5. Review and accept each route contract with product, finance, security and regulatory owners where source facts cannot settle it.

## Scope warning

The CSV is intentionally marked DRAFT/UNVERIFIED throughout. Static code inspection and automated tests are not visible-browser acceptance. No phase or system completion is claimed.

## Static API-source index

The route CSV now includes a literal scan of each mapped page component and exact `backend/Program.cs` route-table string matches. This found direct API literals in 110 of 139 routes and exact handler-string matches for 99. These counts are discovery metrics only. The remaining routes may use shared components, constants, or dynamic paths. The scan does not follow imported services/hooks or verify authorization, institution/branch scope, API data contracts, or negative paths. The `ApiTraceStatus` field therefore remains a discovery label and is never a PASS.

## Additional automated test attempt

The report workflow suite was launched with an isolated Playwright config and an external output directory. It stopped in `tests/global-setup.ts` before test cases ran because navigation to the configured local Vite URL timed out after 30 seconds. This is a test-server/browser connectivity failure, not a passing report suite and not evidence of a product defect. The earlier mobile sidebar attempt also did not complete. Full test results remain unconfirmed.
A second static pass linked the same 99 exact handler matches to visible authorization helper calls. The report CSV records permission names and whether the handler passes institution or branch scope where the handler text exposes that information. This remains code-discovery evidence. It does not establish effective role grants, denial behavior, branch filtering inside called services, or database isolation.
