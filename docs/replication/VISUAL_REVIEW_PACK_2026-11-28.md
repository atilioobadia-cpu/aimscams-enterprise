# Visual review pack — 2026-11-28

This record describes freshly captured browser images for human visual review.
It is not visual acceptance. No human or vision-capable reviewer has inspected
the images, and no owner visual approval has been recorded.

## Scope and method

- Harness: `scripts/capture-visual-review.mjs`.
- Application: locally running Vite dev server at `127.0.0.1:4178`. Port 4178 was
  used for this recapture because the full browser gate was concurrently using
  port 4177.
- Browser: Chromium through Playwright, desktop and 320px viewports.
- Data: synthetic fixtures fulfilled through `/api/` route mocking. No real
  member, staff, customer, tenant, financial, production or Wakandi data was
  used or accessed.
- Scripts and module assets were served by Vite; the route mock matched only
  `/api/` requests so that JavaScript module responses were not replaced with
  JSON.
- Each page capture waited for a non-empty `#root`. The corrected chart and
  online-transaction captures additionally waited for the corrected DOM text or
  dialog before the screenshot.
- The dev server listener was stopped after capture.

## Capture result

| Measure | Result |
|---|---:|
| Captured images | 27 |
| Failed captures | 0 |
| Console errors | 0 |
| Minimum `#root` text length | 321 |
| Capture exit code | 0 |
| Generated at UTC | 2026-11-28T08:15:55.374Z |

Exact console summary:

```text
captured=27 failed=0 console_errors=0
desktop dashboard captured
desktop teller captured
desktop all-transactions captured
desktop requests captured
desktop online-transaction captured
desktop import-transaction captured
desktop chart-of-accounts captured
desktop accounting-entries captured
desktop accounting-ledger-entries captured
desktop accounting-journal-book captured
desktop accounting-reconciliation captured
desktop journal-entry-dialog captured
desktop transaction-detail-dialog captured
desktop approval-dialog captured
desktop ledger-statement-unavailable captured
desktop online-transaction-dialog captured
mobile dashboard captured
mobile teller captured
mobile all-transactions captured
mobile requests captured
mobile online-transaction captured
mobile import-transaction captured
mobile chart-of-accounts captured
mobile accounting-entries captured
mobile accounting-ledger-entries captured
mobile accounting-journal-book captured
mobile accounting-reconciliation captured
CAPTURE_EXIT=0
```

Manifest verification after capture:

```text
captured=27
failed=0
console_errors=0
min_root_text=321
generated_at=2026-11-28T08:15:55.374Z
STOPPED_PIDS=4544
```

## Artifacts

- Directory: `evidence/visual-review-2026-11-28/`
- Manifest: `evidence/visual-review-2026-11-28/manifest.json`
- Harness: `scripts/capture-visual-review.mjs`

Desktop images:

- `desktop-dashboard.png`
- `desktop-teller.png`
- `desktop-all-transactions.png`
- `desktop-requests.png`
- `desktop-online-transaction.png`
- `desktop-import-transaction.png`
- `desktop-chart-of-accounts.png`
- `desktop-accounting-entries.png`
- `desktop-accounting-ledger-entries.png`
- `desktop-accounting-journal-book.png`
- `desktop-accounting-reconciliation.png`
- `desktop-journal-entry-dialog.png`
- `desktop-transaction-detail-dialog.png`
- `desktop-approval-dialog.png`
- `desktop-ledger-statement-unavailable.png`
- `desktop-online-transaction-dialog.png`

Mobile 320px images:

- `mobile-dashboard.png`
- `mobile-teller.png`
- `mobile-all-transactions.png`
- `mobile-requests.png`
- `mobile-online-transaction.png`
- `mobile-import-transaction.png`
- `mobile-chart-of-accounts.png`
- `mobile-accounting-entries.png`
- `mobile-accounting-ledger-entries.png`
- `mobile-accounting-journal-book.png`
- `mobile-accounting-reconciliation.png`

## Corrections covered

The pack was recaptured after these UI copy corrections:

- `src/accounts/ChartOfAccountsPage.tsx`: `Statement unavailable.` and
  `Category management is unavailable.`
- `src/accounts/OnlineTransactionsPage.tsx`: `Online transaction initiation is
  unavailable.` and the final wizard step changed from explanatory preview copy
  to the concise status `Submission unavailable.`.
- `src/ui/ui.css`: shared status text changed from `--color-text-dim` to the
  higher-contrast `--color-text-muted` after the mobile axe gate found 3.93:1
  contrast on the loading state. The axe assertion was not changed.

The harness asserts the corrected statement text before capturing the statement
image and opens the corrected online-transaction dialog before capturing that
image. It does not step through the disabled online-transaction wizard, so the
`Submission unavailable.` status is verified from source rather than asserted in
the captured dialog image.

## Limits

- Mock-API browser evidence does not prove backend persistence, PostgreSQL
  behavior, permissions, journal correctness, production configuration or
  business acceptance.
- The images were not pixel-inspected by this orchestrator. Technical capture
  success and DOM text assertions are not visual review.
- Human or vision-capable review remains an open final-acceptance gate. The
  reviewer identity, date, findings and approval decision remain UNKNOWN.

## Disposition

The pack is accepted as reproducible browser-evidence capture only. It does not
change **FAIL for final acceptance** or production **NO-GO**.
