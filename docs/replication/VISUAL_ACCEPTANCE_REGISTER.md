# Visual acceptance register

Acceptance run: 2026-11-18. This register records captured and technically
checked images. It does **not** claim human-style visual review.

## Review capability

The analyzing model and its subagent both reported that image input is not
supported. The primary reference image
`C:\Users\atili\Downloads\system_reference_UI.png` exists (628,283 bytes) but
could not be opened and inspected by this model. Therefore:

| Measure | Count |
|---|---:|
| Images captured and technically checked | 100 |
| Images visually inspected by a vision-capable reviewer | 0 |
| Images accepted as visually matching the reference | 0 |

## Image inventory

| Set | Location | Images | Technical checks |
|---|---|---:|---|
| Historical visual audit | `evidence/visual-audit-2026-11-18T05-43-31-539Z/` | 83 | 42 desktop, 41 mobile plus one dialog capture; files exist, expected dimensions, non-flat sampled content |
| New acceptance captures | `evidence/acceptance-2026-11-18/` | 15 | 5 successful screen captures and 10 preserved failed/timeout captures |
| Sidebar footer check | `C:\Users\atili\AppData\Local\Temp\opencode\footer-check-*.png` | 2 | Desktop and mobile captures with geometry and DOM checks |
| **Total** |  | **100** | No visual inspection |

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
| All transactions | No new successful capture | Exact headers asserted in `tests/system-workspaces.spec.ts:43-100` and 110/110 frontend suite |

`*-server-unavailable.png` and `*-preview-timeout.png` files in the same
directory record earlier failed capture attempts and are not acceptance
evidence.

## Corrections

No correction was made as a result of visual inspection, because no visual
inspection occurred. Source-aligned header changes and the A-06 read-only label
change were made from live source observations and DOM/browser checks.

## Required closure

A human or vision-capable reviewer must open all 100 images, compare the
Enterprise screens with the live Wakandi screens and the reference image, and
record findings here. Until then section E of the final report must report zero
visually inspected screenshots.
