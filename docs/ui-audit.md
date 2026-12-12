# UI Audit — AIMS CAMS (Mafanikio)

Phase 0 audit. No app code edited. Generated from source inspection.

## A. Modals, dialogs, wizards, popups

| Component / file | Title(s) | Shared header? | Notes |
|---|---|---|---|
| Modal (src/ui/Modal.tsx) | caller title | Yes (ui-modal-header) | Generic modal; fixed, non-draggable, focus trap, Escape closes |
| ModalHeader (src/ui/ModalHeader.tsx) | caller title | Yes | Header bar with title + close |
| ClientDetailDialog (src/ClientDetailDialog.tsx) | "Client details" / edit | No (own header) | 12 tabs; masking on list, full on detail |
| ClientPreviewDialog (src/ClientPreviewDialog.tsx) | varies | No (own header) | Preview popup |
| LoanApplicationEditPage (src/accounts/LoanApplicationEditPage.tsx) | "Loan application" | Own header (black title box added) | Review popup; tabs, stage approval, documents |
| LoanApplicationsPage wizard (src/accounts/LoanApplicationsPage.tsx) | "New/Edit loan application" | Own header (black title box) | 8-step wizard, black title box |
| GroupPreviewDialog (src/ui/GroupPreviewDialog.tsx) | varies | No | Group preview |
| CoaDialog (src/ui/CoaDialog.tsx) | varies | No | Chart of accounts dialog |
| TransactionDialog (src/ui/TransactionDialog.tsx) | varies | No | Transaction entry |
| TransactionActionDialog (src/ui/TransactionActionDialog.tsx) | varies | No | Transaction action |
| SharesDepositDialog (src/ui/SharesDepositDialog.tsx) | varies | No | Shares deposit |
| BranchWizardPage (src/branches/BranchWizardPage.tsx) | wizard | Own header | Branch wizard |
| LoanEditPage (src/accounts/LoanEditPage.tsx) | varies | Own header | Loan edit |
| LoanDetailPage (src/accounts/LoanDetailPage.tsx) | varies | Own header | Loan detail |
| SessionLockOverlay (src/ui/SessionLockOverlay.tsx) | "Session locked" | Own | Lock overlay |
| Toast (src/ui/Toast.tsx) | n/a | n/a | Toast notifications |

Note: Most dialogs use individual header implementations, not the shared ModalHeader. The shared black-title-box header (ModalHeader) is used inconsistently.

## B. Notification mechanisms

| Location | Trigger | Mechanism |
|---|---|---|
| src/ui/Toast.tsx | show() calls | Toast snackbar (success/error/info) |
| window.alert/confirm/prompt | none found | 0 occurrences (already clean) |
| Inline banners | form errors | `<p className="form-error">` inline error text |
| ErrorState / ForbiddenState / LoadingState | data load | Inline state components |
| Loan wizard | save/update | Toast via useToast |

No window.alert/confirm/prompt calls exist in frontend source (verified by scan).

## C. Data-changing calls (summary)

All mutations route through fetch() to /api/access/* and /api/* endpoints. Triggers: form submits (handleSubmit), button onClick (approve, reject, assign, upload, delete), advanceStep validation. Destructive actions: delete guarantor/collateral/document, reject application, write-off. Money actions: disbursement, repayment, deposit, withdrawal, fee posting. Current confirmation: NONE — mutations fire directly on click with no confirm dialog (except unsaved-changes handling via closeApplicationForm). This is the Phase 6 gap.

## D. Dashboard widgets (src/DashboardPreview.tsx)

| Widget | File | Data source | Action |
|---|---|---|---|
| Members Growth (Cumulative) | DashboardPreview.tsx | report API | REMOVE (per Phase 5) |
| New vs Recurring Members | DashboardPreview.tsx | report API | REMOVE (per Phase 5) |
| Churned Users Over Time | DashboardPreview.tsx | report API | REMOVE (per Phase 5) |
| Members by Gender | DashboardPreview.tsx | report API | REMOVE (per Phase 5) |
| Members by Age Bands | DashboardPreview.tsx | report API | REMOVE (per Phase 5) |
| Members by Disability Status | DashboardPreview.tsx | report API | REMOVE (per Phase 5) |
| Members by Impairment Type | DashboardPreview.tsx | report API | REMOVE (per Phase 5) |
| "Unavailable in current data model" card | DashboardPreview.tsx | n/a | REMOVE (move to docs/discovery) |
| Metric cards (title + big number) | DashboardPreview.tsx | report API | KEEP |

Phase 5 target: Overview = O1/O2/O3; Members = M1/M2/M3; Loans = L1/L2/L3.

## E. Loan application popup (LoanApplicationEditPage.tsx)

Already exists: header card (avatar, name, member no), stepper with check marks, Review stages table, KYC & Documentation panel, tabs (Application details, Notes, Approval history, Score history, History, Documents). Gaps vs Phase 4 target: Application details tab as two-column label/value lists, credit report button/table (no integration exists — report gap), assignment dropdown (exists, wired), Edit/Download buttons (Edit exists; Download exists via downloadLoanApplicationPdf). Need to verify tab order and empty states.

## F. Currency, date, enum helpers and garbled text

- Currency: mixed "TSh"/"TZS" usage; formatCurrency used in some places; minor-units note shown to users in places. Need single formatter "TZS 700,000.00".
- Date: new Date().toLocaleDateString() used ad hoc; DatePicker exists. "Created" shows garbled "â€—" due to UTF-8 mojibake (already partially fixed in LoanApplicationsPage).
- Enum labels: raw codes shown (REDUCING_BALANCE_EQUAL_INSTALLMENT). Need shared helper.
- Garbled text "â€—" root cause: double-encoded UTF-8 in source files (already fixed in two files; audit should scan all).
- Interest rate: shown as "3.5" without period in some places; needs "3.5% per month".

## Notes
- No window.alert/confirm/prompt in frontend source (verified).
- Toast (useToast) is the main notification mechanism, used in 67 files.
- Shared Modal/ModalHeader exist but underused; most dialogs implement own headers.
- No confirmation wrapper exists yet (Phase 6 gap).
- Dashboard has "Workspace" label and "records" under numbers (banned text).
