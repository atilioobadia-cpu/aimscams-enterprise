# Approval authority evidence — 2026-11-28

This record preserves the read-only discovery result for A-02/A-04 approval
authority and reversal authority. It does not create policy or approve an
implementation. Final acceptance remains `FAIL for final acceptance`; production
acceptance remains `NO-GO`.

## Scope and method

A read-only `general` discovery agent inspected governed records, financial and
access rules, implementation files, role-management code, backend and frontend
tests, prior evidence records, and source defaults under the read-only reference
repository. The orchestrator spot-checked the decisive files. No production
system was accessed, no workflow was executed, and Wakandi was not mutated.

Evidence classes follow `.opencode/reference/concepts.md`. Source defaults and
local templates are treated as candidate patterns only, never as Enterprise
authority.

## Findings

| Finding | Evidence class | Evidence | Outcome |
|---|---|---|---|
| No authoritative numeric A-02/A-04 approval threshold matrix exists. | VERIFIED absence; status UNKNOWN | `financial-rules.md:13-18`, `:154-156`; `A02_A06_RULE_RECONCILIATION_2026-11-27.md:38`; `FINAL_EVIDENCE_VERIFICATION_2026-11-28.md:91` | `OWNER DECISION REQUIRED` |
| The approved no-limit role rule applies only to loan approval, not A-02/A-04 transaction posting or escalation bands. | VERIFIED | `financial-rules.md:13-18` | Do not transfer to transaction approval. |
| No escalation band names, ordering, currency/boundary rules, or role-to-band mapping exists. | VERIFIED absence; status UNKNOWN | `financial-rules.md:154-156`; governed final package `:140` | `OWNER DECISION REQUIRED` |
| Reversal requires an authorized manager or administrator different from the creator and requester, but the named roles and grants are not identified. | VERIFIED rule; mapping UNKNOWN | `financial-rules.md:125-135`; `TRANSACTION_IMPORT_VERIFICATION_2026-11-27.md:318-324` | `OWNER DECISION REQUIRED` |
| The backend exposes generic permissions only: create, approve, reverse, view, and import permissions. | VERIFIED | `backend/Transactions/TransactionModels.cs:292-300` | No dedicated reversal-approval permission is enforced. |
| The frontend role catalogue offers `transactions.reversal.approve`, while backend approval enforcement uses `transactions.approve`. | VERIFIED inconsistency | `src/settings/RoleManagementPage.tsx:88-96`; `PERMISSION_MAPPING.md:105-109`; `backend/Program.cs:1816-1844` | Permission-contract decision required. |
| Approval logic has no amount, band, escalation, or role-to-band enforcement. | VERIFIED | `backend/Transactions/TransactionPostingService.cs:136-278` | Implementation matches the governed gap; no threshold was invented. |
| Reversal request logic has no manager/administrator role mapping. | VERIFIED | `backend/Transactions/TransactionPostingService.cs:324-426` | Role-name inference must not be added. |
| Source defaults provide candidate mappings only and are prohibited as copied Enterprise policy. | VERIFIED governance | `access-rules.md:43-51`, `:57-62`; `SEED_CONFIGURATION_PROVENANCE.md:285-305`; source `packages/domain/src/permissions.ts:83-88`, `:134-147` | Not used. |
| Approved seed configuration contains role names but no permission grants. | VERIFIED | `SEED_CONFIGURATION_PROVENANCE.md:285-305` | No approved configuration supplies thresholds or reversal grants. |
| Backend and browser tests prove generic permissions, maker-checker separation, two-step reversal, branch scope, and mocked UI request shapes. | VERIFIED | `backend.tests/TransactionEndpointTests.cs:145-181`, `:198-224`; `tests/transactions-workflow.spec.ts:128-171` | Tests do not establish business authority. |

## Missing values

- Numeric approval thresholds for normal transactions, import-created
  transactions, reversals, and A-04/manual GL entries.
- Currency and minor-unit interpretation, and inclusive/exclusive boundary
  rules for each threshold.
- Band names, ordering, and escalation triggers.
- Role or roles authorized at each band, plus any no-approval band.
- Branch-scope and institution-wide behavior for each band.
- Exact named roles that count as manager and administrator for reversals.
- Exact role grants for `transactions.reverse`, `transactions.approve`, and any
  replacement reversal-approval permission.
- Whether reversal approval uses `transactions.approve` or a dedicated enforced
  `transactions.reversal.approve`.
- Effective date and named approval authority for the matrix.
- Closed-period and reversal-date treatment noted as unconfirmed in
  `financial-rules.md:133-135`.

## Required owner decision

Management must issue one governed approval matrix. It must state:

1. Each covered operation: normal approval, import-created approval, reversal
   approval, and GL/manual entry approval.
2. Amount bands with currency, minimum, maximum, and boundary inclusivity.
3. Authorized role or roles for each band.
4. Escalation sequence between bands.
5. Whether approval is waived below a band and which roles may process it.
6. Branch-scope behavior for each band.
7. Exact reversal request and reversal approval grants.
8. Which named roles count as manager and administrator for reversals.
9. Whether reversal approval reuses `transactions.approve` or uses an enforced
   `transactions.reversal.approve`.
10. Approver identity rules in addition to the approved prohibition on
    approving as creator or reversal requester.
11. Effective date and named approval authority.

## Safe implementation boundary

No threshold, band, role grant, or permission contract may be added to the
implementation until that governed matrix exists. When it does, enforcement
belongs in `TransactionPostingService` and API authorization, not only in UI
visibility. Maker-checker and requester-approver separation must be preserved.

## Disposition

`Q-009` remains open. This record changes no acceptance disposition.
