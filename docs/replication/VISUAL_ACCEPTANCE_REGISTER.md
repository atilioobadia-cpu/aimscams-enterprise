# Visual acceptance register

Acceptance run: 2026-11-18. This register records captured and technically
checked images. It does **not** claim human-style visual review.

## Current visual evidence note — 2026-11-28

A fresh 27-image desktop/320px mock-API review pack was recaptured after the
latest UI copy and status-text contrast corrections. It is recorded in
`VISUAL_REVIEW_PACK_2026-11-28.md`, with manifest and harness in
`evidence/visual-review-2026-11-28/` and `scripts/capture-visual-review.mjs`.
The capture reported `captured=27 failed=0 console_errors=0` and exit code 0.
It is separate from the historical 106-image inventory below and is not human
or visually approved.

## Review capability

No vision-capable reviewer inspected the captured images. A fresh attempt in
the final-closure phase to read
`evidence/visual-audit-2026-11-18T05-43-31-539Z/desktop-accounting-chart-of-accounts.png`
returned: `this model does not support image input`. The primary reference image
`C:\Users\atili\Downloads\system_reference_UI.png` exists (628,283 bytes) but was
not opened or inspected. Therefore:

| Measure | Count |
|---|---:|
| Images captured and technically checked | 106 |
| Images visually inspected by a vision-capable reviewer | 0 |
| Images accepted as visually matching the reference | 0 |

## Image inventory

| Set | Location | Images | Technical checks |
|---|---|---:|---|
| Historical visual audit | `evidence/visual-audit-2026-11-18T05-43-31-539Z/` | 83 | 42 desktop, 41 mobile plus one dialog capture; files exist, expected dimensions, non-flat sampled content |
| New acceptance captures | `evidence/acceptance-2026-11-18/` | 15 | 5 successful screen captures and 10 preserved failed/timeout captures |
| Sidebar footer check | `evidence/acceptance-2026-11-18/footer-check-desktop.png`, `footer-check-mobile.png`, `footer-browser-check.json` | 2 | Desktop and mobile captures with geometry and DOM checks |
| Row actions and pagination | `evidence/acceptance-2026-11-18/ui-controls/` | 6 | Desktop and mobile closed menu, open menu and `500 per page` captures with menu bounds, computed colors, item count, selected size and row-count checks |
| **Total** |  | **106** | No visual inspection |

Failed and interrupted captures were kept separate. They were not overwritten
by later passing runs.

## Objective route checks

`evidence/visual-audit-2026-11-18T05-43-31-539Z/visual-audit-results.json`
contains 82 route results:

| Check | Result |
|---|---|
| Routes visited | 41 (37 top-level plus 4 product-form child routes) |
| Expected `h1` matches | 82 of 82 |
| Active navigation present | 82 of 82 |
| Denied routes | 0 |
| Routes with "unavailable" wording | 0 |
| Document-level horizontal overflow | 0 |
| Console errors, page errors, failed requests, HTTP >= 400 | 0 |
| Policies dialog within viewport | Yes, rect 440,284 to 1000,616 |
| Mobile table actions outside initial viewport | 31 routes, reachable inside `overflow-x: auto`, not clipped |
| Missing screenshot files | 0 |
| Flat/single-color screenshots | 0 |

These are DOM, layout and file-integrity checks, not visual judgments about
color, typography, alignment or branding fidelity.

## New source-alignment captures

The following screens were rendered in the existing Chrome session `pageId 6`
against `http://127.0.0.1:4177`. Temporary servers were stopped afterward.

| Screen | Capture | DOM result |
|---|---|---|
| Chart of accounts | `evidence/acceptance-2026-11-18/coa-desktop.png` | Expected heading and source-aligned headers visible; 0 console errors; no horizontal overflow |
| Entries | `evidence/acceptance-2026-11-18/entries-desktop.png` | Expected heading and source-aligned headers visible; 0 console errors; no horizontal overflow |
| Teller transactions | `evidence/acceptance-2026-11-18/teller-desktop.png` | Expected heading and source-aligned headers visible; 0 console errors; no horizontal overflow |
| Online transactions | `evidence/acceptance-2026-11-18/online-desktop.png` | Expected heading and source-aligned headers visible; 0 console errors; no horizontal overflow |
| Transaction import | `evidence/acceptance-2026-11-18/import-desktop.jpeg` | Expected heading and read-only source label visible; 0 console errors; no horizontal overflow |
| All transactions | No new successful capture | Exact headers asserted in `tests/system-workspaces.spec.ts:43-100` and the 116/116 fresh audit frontend suite |

`*-server-unavailable.png` and `*-preview-timeout.png` files in the same
directory record earlier failed capture attempts and are not acceptance
evidence.

## Corrections

No correction was made as a result of visual inspection, because no visual
inspection occurred. Source-aligned header changes and the A-06 read-only label
change were made from live source observations and DOM/browser checks.

## Row action and pagination captures

`evidence/acceptance-2026-11-18/ui-controls/ui-controls-check.json` records six
synthetic-data captures at 1440 x 900 and 320 x 720. In both viewports the open
menu measured 184 x 100 px, stayed inside the viewport and exposed three items.
Its computed background was `rgb(51, 51, 51)` with item text `rgb(245, 245,
245)`. Choosing `500` updated the selector and left 12 synthetic rows visible.
No console or page errors occurred. A single `net::ERR_ABORTED` was recorded per
viewport for a locally fulfilled `savings-accounts` request; the table data
rendered and no server error occurred. A second attempt to open
`desktop-row-actions-open.png` could not load the image, so these images are
captured and technically checked only.

## Technical verification, not visual review

`scripts/verify-screenshot-evidence.py` was run against the preserved evidence
tree. Fresh output: `image_count=106 readable_count=106 unreadable_count=0
manifest_matches=83/83 visual_review_performed=False`. The result is preserved in
`evidence/acceptance-2026-11-18/logs/audit-final-screenshot-integrity.json`.
The verifier confirms presence, readability and hash stability only. It does not
open or judge image content.

## Required closure

A human or vision-capable reviewer must open all 106 images, compare the
Enterprise screens with the live Wakandi screens and the reference image, and
record findings here. Until then section E of the final report must report zero
visually inspected screenshots.
