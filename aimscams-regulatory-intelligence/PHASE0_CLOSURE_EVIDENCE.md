# Phase 0 closure evidence (2026-12-11)

Status: IN PROGRESS -> not signed off. Critical evidence gaps remain.

## 1. Checkout and worktree status (verified)

- Branch: `codex/aimscams-ui-redesign`
- HEAD: `645e38d`
- Working tree: large pre-existing modified/untracked set (19+ paths). Preserved; no reset, clean, commit or push performed.
- Tracked checkout: `/mnt/c/Users/atili/aimscams-enterprise` (Git metadata present)
- WSL copy: `/home/atilio/aimscams-enterprise` (no Git metadata; used only for runtime, not development)

## 2. Runtime verification (read-only, verified)

- API `/health/live` and `/health/ready`: HTTP 200, Healthy
- Database: `aimscams_enterprise_dev` on PostgreSQL port 55441 (confirmed via `current_database()` and `inet_server_port()` using the API runtime connection)
- EF migrations: 66 applied; latest `20261210123850_RestoreLoanServicingSchema`
- Financial years: 2 (1 active and open)
- COA groups: 39; active ledgers: 94
  - Group types: `Asset` (1 group, 0 ledgers), `Assets` (9, 24), `Capital Account` (5, 10), `Expenses` (10, 34), `Incomes` (6, 13), `Liabilities and Owners Equity` (8, 13)
  - Note: singular `Asset` group has zero ledgers; plural `Assets` has 24. This variation needs review in the COA contract slice (Phase 1).
- Cash-bank accounts: 4
- Branches: 0
- Accounting settings: 0; Organization settings: 0; Tax rates: 0; Tax components: 0
- Clients, membership policies, loan applications, loan accounts: 0
- Financial transactions and journal entries: 0
- Loan products (active): 5

## 3. Loan product verification (read-only, verified)

All five active products share identical terms except tenure:

| Field | Value (all 5 products) |
|---|---|
| InterestRate | 3.5 |
| InterestRatePeriod | NULL (unset) |
| InterestRateType | Fixed |
| InterestRateCalculationMethod | Reducing Balance With Equal Installment |
| RepaymentStrategy | Charges, Interest and Principal |
| ManagementFeeLedgerId | NULL (unset) |
| Status | Active |
| InterestOnGracePeriod | false |
| GracePeriod | 0 |
| RecalculateInterestOnRepayment | false |
| RecalculateInterestOnAccrual | false |
| InterestCompoundingOn | NULL (unset) |
| AdvancePaymentStrategy | NULL (unset) |
| PreClosureInterestCalculation | NULL (unset) |

Products: STAFF LOAN (1-24 months), ASSET FINANCING (4-96 months), BUSINESS LOAN (4-96 weeks), EMERGENCY LOAN (1-24 months), HOUSING LOAN (1-180 months).

Blocking gap: `InterestRatePeriod` is unset on all five products. The schedule engine (`LoanScheduleCalculator`) rejects an unset rate period. No rate period or cadence default may be inferred (owner decision OD-003: saved product terms are authoritative). `ManagementFeeLedgerId` is also unset, so management-fee posting cannot be verified.

## 4. Vite / UI runtime mismatch (resolved)

- The running WSL Vite process (port 5173) executed from `/home/atilio/aimscams-enterprise`, which lacks `node_modules/@fontsource-variable/roboto/wght.css`, causing a Vite import-resolution error overlay even though the root returned HTTP 200.
- The tracked checkout at `/mnt/c/Users/atili/aimscams-enterprise` declares the package in `package.json` and `package-lock.json` and has the file installed.
- Resolution: synced Linux native dependencies and the Roboto package into both copies; started a second Vite instance on port 5174 from the tracked checkout. Both 5173 (original, untouched) and 5174 (tracked checkout) are healthy.
- The API `/api/auth/me` proxy returns 401 while unauthenticated (expected).

## 5. Phase 0 exit checklist assessment

| # | Exit criterion | Status | Evidence / gap |
|---|---|---|---|
| 1 | Every enabled module and financial event mapped to a Fineract reference and an AIMSCAMS source path or explicitly marked missing/not applicable | Partial | Domain-level comparison table in 11_FINERACT_PARITY_MATRIX.md covers institution, accounting, members, savings, loan product, application, account/disbursement, schedule/interest, repayment, charges/penalties, arrears, regulatory, provisions/write-off/recovery, restructuring, standing instructions, imports/teller/cash/bank, reporting, documents/audit/security, UI. Per-event enumeration not yet complete. |
| 2 | All material entries have an evidence status; historical "done" claims are not carried forward as runtime verification | Mostly satisfied | Matrix uses Source present / Partial / Missing / Runtime unverified / AIMSCAMS-specific. sync-plan.md authoritative roadmap explicitly supersedes historical "done" labels. |
| 3 | Each financial operation maps to product/config inputs, value date, rounding/allocation, authorization, ledger components, rollback, and report/subledger consequences | Partial | "Gate/proof still required" column exists per row, but the full 8-element parity record (sync-plan "Required parity record for each feature") is not populated for every operation. |
| 4 | Current migration status, actual product values and actual COA identities verified read-only in the intended WSL database | Partial | Migrations (66, latest confirmed). COA (39 groups, 94 ledgers, group type variation noted). Product values verified but rate period and management-fee ledger are unset on all 5 (configuration gap, not code). Branches, accounting settings, organization settings and tax mappings are absent. |
| 5 | Each Phase 0 row has an owner for the next implementation slice and clear acceptance evidence; no unresolved technical gap misreported as an approval request | Partial | "Gate/proof still required" provides acceptance evidence. No named owner per row. Configuration gaps are documented as technical/evidence gaps, not approval requests. |

## 6. Configuration gaps blocking Phase 0 sign-off (not code defects)

These are authentic missing runtime values. They must be established by the institution/owner. They are not seeded, invented or defaulted.

1. **Branches table is empty (0 rows).** Institution/branch scope cannot be verified. No branch-scoped API/UI paths can be exercised.
2. **Accounting settings, organization settings, tax rates and tax components: 0.** No accounting mode, tax mapping, inter-branch or organization configuration exists. Event-to-ledger contracts cannot be verified against real settings.
3. **Loan products: `InterestRatePeriod` unset on all 5.** The schedule engine (`LoanScheduleCalculator.BuildSchedule`) rejects an unset rate period. No schedule can be generated until the approved rate period is recorded per product.
4. **Loan products: `ManagementFeeLedgerId` unset on all 5.** Management-fee posting cannot be verified.
5. **No clients, membership policies, loan applications, loan accounts, transactions or journals exist.** No operational workflow can be exercised end-to-end.

## 7. Phase 0 verdict

Phase 0 is **NOT signed off**. The critical evidence gaps (items 4 and 5 above, plus item 1's per-event mapping) remain open. The configuration gaps in section 6 are the primary blockers and require owner/Finance input -- they cannot be resolved by code changes.

## 8. Recommended next actions

1. **Owner/Finance:** Provide the authentic branch, accounting, organization, tax and loan-product configuration values (rate periods, management-fee ledger mappings, cadence, charges, allocation strategy). These are recorded institutional decisions, not new approvals.
2. **Phase 0 completion (read-only):** Once the above values are available, verify them read-only and finalize the per-event parity record and named owners.
3. **Phase 1 (read-only first):** COA/journal contract inventory -- enumerate all 94 ledgers, resolve the singular/plural `Asset`/`Assets` group variation, and trace each financial event to its journal components. No account creation or duplication.
4. **Phase 3 (after Phase 1):** Schedule-aware interest recalculation to replace the simplistic `LoanInterestRecalculationService` formula; monthly aggregation/rounding per owner decisions (OD-008).
5. **Repayment/reversal verification (optional):** Restart the API on the rebuilt Release DLL to exercise the new reversal code path against the migrated database. Requires owner approval to restart the service.

No financial code, schema or business data was changed as part of this Phase 0 evidence pass.
