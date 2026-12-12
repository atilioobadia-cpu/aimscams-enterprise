# A-04 — Accounting comparison and approval

Acceptance run: 2026-11-18. Branch: `feature/staff-access`. Original audited
tree: `b5c774e542796c011a29f201b66752be71f70d19`. Independent audit remediation:
`092b731a158249b88063fef33212cd38575701a8`.

## Status matrix

| Status | Result | Evidence |
|---|---|---|
| SOURCE VERIFIED | Partial — page structure only | Live Wakandi chart-of-accounts and entries headers were captured. Codes, values, category hierarchy, financial-year rules, tax and inter-branch mappings were not exported. |
| IMPLEMENTED | Partial — source-aligned synthetic UI | `src/ui/systemWorkspaces.tsx` now renders the observed COA and entries headers and explicit `TSh minor units` balances. `backend/Program.cs:532-590` exposes read endpoints for financial years, categories, cash/bank accounts, tax rates and accounting settings, plus narrowly scoped configuration writes. |
| AUTOMATED TESTED | Yes, presentation only | `tests/system-workspaces.spec.ts:43-100` asserts the exact source-aligned headers and pagination. Fresh audit suites: 116/116 frontend and 114/114 backend. |
| BROWSER VERIFIED | Yes, presentation only | Existing Chrome session `pageId 6` rendered expected headings with 0 console errors and no document-level horizontal overflow. Successful captures: `evidence/acceptance-2026-11-18/coa-desktop.png`, `entries-desktop.png`. Failed attempts were preserved separately. |
| VISUALLY REVIEWED | No | No vision-capable review of the captured images was performed. |
| BUSINESS APPROVED | No | No authoritative export, finance sign-off or decision whether Enterprise reuses the live COA. |
| PRODUCTION CONFIGURATION VERIFIED | No | No production accounting dataset or approval exists. |

## Source-aligned headers

| Workspace | Headers implemented |
|---|---|
| Chart of accounts | Account Name, Code, Type, O/P Balance (TSh minor units), C/L Balance (TSh minor units), Category, Status |
| Entries | Date, Entry ID, Details, Entry Type, Status, Ledger Code, Ledger Name, Debit (TSh minor units), Credit (TSh minor units) |

The source showed `O/P Balance (TSh)` and `C/L Balance (TSh)`. Enterprise keeps
the integer-money rule by storing and displaying minor units explicitly; no
value conversion or financial meaning was invented.

## Verified facts

- The synthetic COA contains 11 records and paginates at 10 rows per page.
- The accounting workspaces remain `interactive` and synthetic; no authoritative
  live COA was imported.
- Read endpoints exist, but the chart itself is not generated from a live export.
- `docs/replication/PAGE_INSPECTION_EVIDENCE.md:219-243` records that the live
  accounting settings page is schema-driven and depends on accounting modules;
  full rule behavior was not captured.

## Remaining dependencies

1. Authoritative live COA export or approved code list.
2. Financial-year rules, category hierarchy, tax and inter-branch mappings.
3. Decision whether Enterprise reuses the live Wakandi COA (Q-004).
4. Written finance/accounting sign-off.

## Determination

**Not accepted.** Structure and presentation match the observed source pages,
but accounting data and rules are unapproved.
