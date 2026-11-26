# A-02 — Transaction posting, approval and ledger

Acceptance run: 2026-11-18. Branch: `feature/staff-access`. Original audited
tree: `b5c774e542796c011a29f201b66752be71f70d19`. Independent audit remediation:
`092b731a158249b88063fef33212cd38575701a8`.

## Status matrix

| Status | Result | Evidence |
|---|---|---|
| SOURCE VERIFIED | Partial — page structure only | Live Wakandi headers were captured for teller transactions, online transactions and all transactions. No live posting, approval, reversal, ledger effect or calculation was captured. |
| IMPLEMENTED | Partial — read-only presentation only | `src/ui/systemWorkspaces.tsx` now exposes source-aligned headers and `readOnlySource` for all three transaction workspaces. `backend/Program.cs` has no transaction-posting endpoint, approval endpoint, transaction entity, ledger-entry write, journal, posting service or idempotency key. |
| AUTOMATED TESTED | Yes, presentation only | `tests/system-workspaces.spec.ts:43-100` asserts read-only labels and the exact source-aligned headers at desktop and 320px. Fresh audit suites: 116/116 frontend and 114/114 backend, but no lifecycle behavior exists to test. |
| BROWSER VERIFIED | Yes, presentation only | Existing Chrome session `pageId 6` rendered expected headings and source labels with 0 console errors and no document-level horizontal overflow. Successful captures: `evidence/acceptance-2026-11-18/teller-desktop.png`, `online-desktop.png`. Earlier failed captures were preserved separately. |
| VISUALLY REVIEWED | No | Captured images were not opened and inspected by a vision-capable reviewer. |
| BUSINESS APPROVED | No | No source rules or finance decision for maker-checker, thresholds, reversals, posting mappings or ledger policy. |
| PRODUCTION CONFIGURATION VERIFIED | No | No production financial workflow or posting configuration exists. |

## Verified facts

- Backend endpoint inventory contains no `POST`, `PUT`, `PATCH` or `DELETE`
  route that posts, approves or reverses a transaction.
- The only `/approve` route is the loan-application string-status update at
  `backend/Program.cs:801-813`; it is not a financial posting path.
- `GET /api/accounting/ledgers` at `backend/Program.cs:524-530` is read-only.
- All three transaction workspaces are labeled synthetic/read-only, and
  `src/ui/ResourceWorkspace.tsx` suppresses create, edit and delete controls.
- Amounts are displayed with explicit `TSh minor units` labels, preserving the
  integer-money rule without inventing calculations.

## Source-aligned headers

| Workspace | Headers implemented |
|---|---|
| Teller transactions | Transaction Id, Transaction Date, Transaction Type, Product Name, Client Name, Account Name, Account Number, Ledger, Debit (TSh minor units), Credit (TSh minor units), Balance (TSh minor units), Status |
| Online transactions | Creation Date, Client Name, Account Number, TransactionReferenceID, External Id, Payment Provider, Transaction Type, Status, Reconciled, Amount (TSh minor units) |
| All transactions | Date, Session Date, Member Name, Transaction Number, Account Number, Type, Amount (TSh minor units), Transaction Status, Transaction Reference ID, Product Name, Source, Comment, User |

## Remaining dependencies

1. Live Wakandi screen and network evidence for a posted transaction.
2. Approved rules for approval/rejection/reversal, fees, balances and totals.
3. Approved ledger accounts, debit/credit mapping and double-entry invariants.
4. Idempotency, authorization and audit requirements for a write endpoint.
5. Implementation and tests only after the rules are supplied.

## Determination

**Not accepted.** The grid presentation now matches the observed source
structure, but no transaction lifecycle behavior exists and no financial rule
was invented.
