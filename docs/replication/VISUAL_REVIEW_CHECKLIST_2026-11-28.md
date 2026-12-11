# Visual review checklist — 2026-11-28

This checklist prepares the 27-image mock-API pack for human or vision-capable
review. It is not visual acceptance. No reviewer identity, review date, findings,
or approval decision was supplied, so human review remains `NOT TESTED`.

## Capture basis

- Manifest: `evidence/visual-review-2026-11-28/manifest.json`.
- Generated at UTC: `2026-11-28T08:15:55.374Z`.
- Base URL: `http://127.0.0.1:4178`.
- Harness: `scripts/capture-visual-review.mjs`.
- Data: synthetic fixtures fulfilled by Playwright route mocking; the harness
  returns synthetic JSON for all `/api/` requests and makes no backend calls.
- Viewports: desktop `1366x768` and mobile `320x720`.
- Result: `captured=27`, `failed=0`, `console_errors=0`, minimum `#root` text
  length `321`, `CAPTURE_EXIT=0`.
- File integrity check at preparation time: `27` manifest entries, `0` missing
  files, `0` invalid PNG signatures, total `1,707,883` bytes.
- The manifest records no console events or page errors.

## Assertions executed by the harness

| Check | Scope | Evidence |
|---|---|---|
| Non-empty `#root` text | All 11 route captures in each viewport | `scripts/capture-visual-review.mjs:218-228`; `manifest.json` `rootTextLength` values |
| Full-page screenshot | All route captures | `scripts/capture-visual-review.mjs:224-225` |
| Dialog visible | Journal entry, transaction detail, approval, online transaction wizard | `scripts/capture-visual-review.mjs:236-262`, `:279-286` |
| Exact synthetic text `Statement unavailable.` | Ledger statement state | `scripts/capture-visual-review.mjs:267-274` |
| Console/page error capture | All pages | `scripts/capture-visual-review.mjs:210-213`; manifest `consoleEvents: []` |

The harness does **not** step through the disabled online-transaction wizard to
the final step. `Submission unavailable.` is verified from source
(`src/accounts/OnlineTransactionsPage.tsx:183`), not asserted in the captured
dialog image. S/N continuity, pagination controls, and keyboard/focus states
were not pixel-inspected by this orchestrator.

## Per-artifact checklist

Each row has technical capture evidence only. The reviewer column is deliberately
`NOT TESTED` until a named reviewer supplies findings and a decision.

| Viewport | Image | Route or state | Root text | SHA-256 | Human review |
|---|---|---|---:|---|---|
| desktop | `desktop-dashboard.png` | `/dashboard` | 422 | `18fa6241da22aaf5d85529e29c1e29a8d9572b6ff97c76e301dae29ad14eefb7` | NOT TESTED |
| desktop | `desktop-teller.png` | `/transaction/teller-transaction` | 321 | `5a749d2790226e49c1db284d4cbe29514f3cf50e036e28a4f116103a985f750c` | NOT TESTED |
| desktop | `desktop-all-transactions.png` | `/transaction/all-transaction` | 924 | `56f03385b61131fafabe4fa59417730b30c46bd30ac7e3c09abae6b1a1d4b080` | NOT TESTED |
| desktop | `desktop-requests.png` | `/requests` | 520 | `9e843e2309dbddeac07eaee97748b2e3c89bae4607d2b77076f06cba0c034767` | NOT TESTED |
| desktop | `desktop-online-transaction.png` | `/transaction/online-transaction` | 725 | `4fab11eb762d8db461d98bd6c23d4842183af4d46ad4ed9333d99e984dbe4315` | NOT TESTED |
| desktop | `desktop-import-transaction.png` | `/import/transaction` | 569 | `c40093a8dd3e7bd859399dbfcf4ff54c1300263bcd0fa504813f94015c6dc337` | NOT TESTED |
| desktop | `desktop-chart-of-accounts.png` | `/accounting/chart-of-accounts` | 354 | `b4b79e56e63cdc96ae6c3fef30383cfe177a3ef08eae969ad3dd150176525066` | NOT TESTED |
| desktop | `desktop-accounting-entries.png` | `/accounting/entries` | 599 | `839e003a6eea54b5770f1af325205ab71250e84fd70392c98b740acd56e3b3a1` | NOT TESTED |
| desktop | `desktop-accounting-ledger-entries.png` | `/accounting/ledger-entries` | 669 | `cd53d2bce58e93ffcc577e688370ff8e00a8e7c7c241def9b572bfb9c4f50e51` | NOT TESTED |
| desktop | `desktop-accounting-journal-book.png` | `/accounting/reports/JournalBook` | 649 | `c715c17cf2a729c74743d36657b771786565a3ff9ab77900fb0b6d4a7a505844` | NOT TESTED |
| desktop | `desktop-accounting-reconciliation.png` | `/accounting/reports/Reconciliation` | 541 | `e86d5b0f5ca6bd55c205f2cda5d8c0b231e7ba441882e5164e0083d216905ce6` | NOT TESTED |
| desktop | `desktop-journal-entry-dialog.png` | Journal Entry dialog from teller | n/a | `d05f22e35adf372b48bcd7d0daacda5107d7ccb8140cee81f1fd02b4a7fb3d3e` | NOT TESTED |
| desktop | `desktop-transaction-detail-dialog.png` | Transaction `TXN-0002` detail dialog | n/a | `acd759736b1266604c730285f6c460527333557e827420a37128780f89b610fa` | NOT TESTED |
| desktop | `desktop-approval-dialog.png` | Approve dialog opened from detail | n/a | `4183b871fdf57300f9756e21d37d6acfe757abcaf9f52476dbbcd0267559491c` | NOT TESTED |
| desktop | `desktop-ledger-statement-unavailable.png` | `Statement unavailable.` state | n/a | `16fe0386f73789db5289300e3d761a3bdf5fcc97203c3d44a448c5c680f8d870` | NOT TESTED |
| desktop | `desktop-online-transaction-dialog.png` | Initiate Online Transaction dialog | n/a | `e461d57fa187c562373dc5dcd96096fdaadb3a980e1a460568dfeaabc1f9ded0` | NOT TESTED |
| mobile | `mobile-dashboard.png` | `/dashboard` | 422 | `2cea80c8d27c07cd6cf47ca11358ac83ae6688f447191054a7774bc70eed7bf5` | NOT TESTED |
| mobile | `mobile-teller.png` | `/transaction/teller-transaction` | 321 | `593e8e70d8264b0a5b55371fdea9f21f99f1d41c99932b930562c3b99d10b201` | NOT TESTED |
| mobile | `mobile-all-transactions.png` | `/transaction/all-transaction` | 924 | `399046af519d81fefb51eb854cba51078a57032814615067041999b5191a20a3` | NOT TESTED |
| mobile | `mobile-requests.png` | `/requests` | 520 | `915023b28ef2282a3423c29ec8252a59fd50a05e499953b62f87e6d00df77b84` | NOT TESTED |
| mobile | `mobile-online-transaction.png` | `/transaction/online-transaction` | 725 | `254cdf04507011c0f91002e968802cbbabf61040c3ce6b3cf9713a19e9c532fa` | NOT TESTED |
| mobile | `mobile-import-transaction.png` | `/import/transaction` | 569 | `a158aa837f9b19ea71e8cd96178c57a7d9f6c3867d7f7ffa8c500ee291c21685` | NOT TESTED |
| mobile | `mobile-chart-of-accounts.png` | `/accounting/chart-of-accounts` | 354 | `743d79a6257bc3756f85e0b9ccd07489399ff1f261447d771126e57aeb2ccbc5` | NOT TESTED |
| mobile | `mobile-accounting-entries.png` | `/accounting/entries` | 599 | `80537539788ea43561a8d30d375a2a79dbc517158c1c93d2e597888b62bcac28` | NOT TESTED |
| mobile | `mobile-accounting-ledger-entries.png` | `/accounting/ledger-entries` | 669 | `454bdb2187bcd31410af248488de68918e1b5e724841504412864b49089b30ea` | NOT TESTED |
| mobile | `mobile-accounting-journal-book.png` | `/accounting/reports/JournalBook` | 649 | `a9c4c5a0a882a2b5ad009cbfa3e909fddee4ac48d487a78f50240968b3ad03f2` | NOT TESTED |
| mobile | `mobile-accounting-reconciliation.png` | `/accounting/reports/Reconciliation` | 541 | `ed2bfad260893a213f20153c924a298ea43de8ff3ec17ec127dcfd18f51f9207` | NOT TESTED |

## What this evidence proves

- The 27 PNG files exist, are readable PNGs, and match the manifest entries.
- The harness captured them from the local Vite app with synthetic API fixtures.
- No console errors or page errors were recorded during capture.
- The named dialogs and the exact ledger-statement unavailable text were present
  at capture time.

## What this evidence does not prove

- Backend persistence, PostgreSQL behavior, permissions, journal correctness, or
  reconciled accounting.
- Finance-approved COA, tax, fee, or inter-branch configuration consumption.
- Production origin, proxy, cookie, TLS, secret-store, or monitoring behavior.
- That the layout matches the owner-directed PDF reference.
- Human visual approval, accessibility review by a person, or final acceptance.

## Required review record

A reviewer must supply, in a governed record:

1. Reviewer name or role and review date.
2. Scope: all 27 images or an explicit subset.
3. Findings per image or per shared component, including AIMSCAMS layout,
   compact 32px controls, S/N column behavior, filters, pagination, dialogs,
   focus states, and 320px behavior.
4. Decision: `PASS`, `FAIL`, or `NEEDS CHANGE`, with evidence references.

Until that record exists, visual review is `HUMAN REVIEW REQUIRED` and final
acceptance remains `FAIL for final acceptance`; production remains `NO-GO`.
