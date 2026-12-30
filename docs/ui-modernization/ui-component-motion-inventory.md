# UI component and motion inventory

Status: **SOURCE INVENTORY UPDATED; SHARED DIALOG ADOPTION IMPLEMENTED; SYSTEMWIDE VISIBLE INSPECTION STILL OPEN**

This inventory extends the existing [systemwide route code audit](systemwide-route-code-audit.md) without replacing it. The route map is in [route-component-usage.csv](route-component-usage.csv). It carries the canonical route row, mapped page component and source file, direct shared-UI symbol references found in that page source, and the existing visible-acceptance status.

## Scope and method

- Read the 139-row systemwide-route-code-audit.csv and traced its mapped page component files.
- 134 route rows map to a source component file. Five are special access/development routes with no ComponentFile in that audit.
- Scanned mapped page files for direct JSX or hook references to the shared components listed below. Counts are route rows with a source match, not unique pages or visual confirmation. Where multiple routes render one component, each route is counted. Transitive use through a wrapper is not inferred.
- This source inventory has since been used for implementation batches. The shared dialog callsites now use `DialogShell`; the underlying `Modal` implementation remains the rendering and motion engine.

## Route inventory by module

| Module | Route rows |
| --- | ---: |
| Access / Development | 6 |
| Accounting | 29 |
| Accounts | 14 |
| Business account | 1 |
| Campaigns | 2 |
| Clients | 1 |
| Dashboard | 1 |
| Import | 3 |
| Messages | 1 |
| Reports | 61 |
| Requests | 1 |
| Settings | 16 |
| Transactions | 3 |
| **Total** | **139** |

The canonical code audit groups these as 52 primary routes, 82 child patterns, one access route, and four development routes. The CSV is the authoritative per-route mapping for this inventory.

## Direct shared-component references

| Shared component or wrapper | Route rows with direct source reference |
| --- | ---: |
| ActionButton | 63 |
| PopupSelect | 30 |
| DatePicker | 40 |
| DataGrid | 2 |
| Pagination component | 0 |
| PageHeader | 23 |
| FilterBar | 2 |
| ColumnVisibilityMenu | 19 |
| Modal | 0 |
| DialogShell | 21 |
| WizardShell | 2 |
| usePagedRows | 28 |
| ReportPage | 39 |
| ImportWorkspace | 3 |
| PageTabs | 10 |
| RowActionsMenu | 14 |
| SearchableSelect | 12 |

These figures are direct source-reference counts only. A shared primitive appears in the route page source, but this does not prove it is visibly rendered in every state. A zero for a component means no direct JSX tag was found in mapped route components; it does not rule out use through another shared component. usePagedRows is a shared pagination hook, while ReportPage and ImportWorkspace are composition wrappers. The results point to list/grid/filter migration as a high-priority consistency area, while reusable button, date, dropdown, and dialog foundations already have broader adoption.

## Motion and styling findings

- No GSAP, Framer Motion, or other dedicated motion-library references were found in the frontend source or package.json.
- Motion is implemented with CSS across the shell, dashboard, dialogs, menus, validation messages, date picker, and other page styles.
- Reduced-motion handling existed in 23 CSS files and was distributed across modules. `src/ui/motion.css` now adds a shared fallback for page-local animations and a common transition duration for shared controls. Route-level behavior still needs visible acceptance.
- src/ui/dialogMotion.ts uses a shared 220 ms dialog-close duration and shortens the close wait for reduced-motion users.
- Styling is spread across shared UI CSS, dashboard CSS, component CSS, module CSS, reference/adoption CSS, and the ui-v2 area. Selector ownership and overlapping styles need review before consolidation.
- These findings are source-only. No current route appearance or animation has been visually accepted in this inventory step.

## Areas requiring visible inspection

Current route acceptance counts: PASS 38, ISSUE 38, BLOCKED 1, UNVERIFIED 62. Inspect each exact registered route at desktop and required narrow widths; do not infer a route appearance from its sibling.

| Area | Route scope | What to inspect |
| --- | --- | --- |
| App shell and navigation | Dashboard plus every route group | Active navigation, hover/focus transitions, route entry, sidebar expansion/collapse, narrow-screen drawer, content bounds, loading and permission states |
| Clients and accounts | Client, loan application and detail, savings, member exit, guarantor/group, settlement, write-off, overpayment, restructuring | Shared list controls, dialogs/wizards, field focus, validation, step transitions, loading/empty/error/denied states |
| Transactions | Teller, online and all transactions | Filters, grids, pagination, row actions, transaction dialogs, approval and error states |
| Accounting | Chart, entries, ledger entries, fixed assets, asset types and report hub | List/grid consistency, filters, dialogs, table overflow, pagination and empty/denied/error states |
| Accounting reports | All 18 registered report routes | Filter wrapping, toolbar alignment, tables/totals, scroll, exports, reconciliation-specific sections and transitions |
| Reports | All 61 report and hub route rows | Report-specific filters and data shapes, shared wrapper usage, export behavior, pagination and empty/error states |
| Settings | All 16 settings routes | Forms, product flows, role/user editors, date/select controls, dialog and wizard consistency, validation, keyboard focus |
| Other modules | Requests, messages, campaigns, imports, business account, access and development routes | Route-specific controls, state changes, dialogs, responsive layouts and permission/error states |

## Completion criteria for this inventory phase

- The per-route page/component/shared-reference map is recorded in the CSV.
- The existing 139-route list remains the route source of truth.
- Visible inspection is still pending for every route and applicable dialog, wizard, dashboard view, state, and viewport. No PASS status is assigned here.
- Next phase: use the map to identify shared-component migration batches, then perform visible route inspection and record separate evidence. Follow project phase gates in AGENTS.md and phase-1-verification-plan.md.


## Initial visible spot observations

These are current browser observations from the visible in-app browser. They are not persisted screenshots and do not make either route a PASS. Keep the route acceptance status UNVERIFIED until its full route-specific controls, states, and required viewports are checked.

| Route | Viewport | Observed | Inventory disposition |
| --- | --- | --- | --- |
| /dashboard | 959 x 541 | Mafanikio shell and navigation are visible; Overview, Members, and Loans tabs render; after loading, four metric cards and chart/empty-data panels appear. The header includes the descriptive line “Monitor members, loans, and financial activity.” No horizontal page overflow was visible in the screenshot. | UNVERIFIED. Subtitle is an issue candidate against the no-explanatory-tagline direction. Members and Loans views and responsive shell behavior remain to inspect. |
| /clients | 959 x 541 | Add actions and filters are above the grid. The grid has its own horizontal scrollbar; DOM dimensions showed a 959px document viewport with 959px document scroll width and a 686px grid viewport with 1711px scroll width. Pagination is attached below the grid. The first visible data column is Member ID after the selection checkbox; no S/N column is shown. | UNVERIFIED, with an observed S/N issue against the mandatory ordinary-list pattern. |
| /clients | 390 x 844 | The navigation collapses to the menu trigger and the main area remains within the 390px viewport. Filter controls stack vertically and the grid retains its own horizontal scroll. The document scroll width remains 390px. The Next and Last page buttons have a measured bottom edge at 846px, 2px below the viewport. | UNVERIFIED, with a narrow-view pager clipping issue candidate. Confirm whether the user can scroll the main area to reveal the complete controls. |

No implementation changes were made during these observations. Current statuses remain governed by the systemwide route audit; the candidates above need complete route review before final acceptance.

## Additional visible route observations

All observations below are partial visual checks. No form was submitted and no transaction was posted. Route acceptance remains UNVERIFIED pending complete interaction/state checks and the required viewport coverage. No screenshot files were exported.

| Route / surface | Viewport | Observed | Inventory disposition |
| --- | --- | --- | --- |
| /dashboard — Overview, Members, Loans | 1280 x 720 and 390 x 844 | All three tabs opened. At 1280 the tabs fit on one row; at 390 they stack vertically. KPI cards stack vertically at 390. Filter controls wrap/stack and the document has no horizontal overflow. At the earlier 959px browser width, Loans wrapped to a second tab row. The descriptive dashboard subtitle remains visible. | UNVERIFIED. Inspect all chart panels, filter interactions and loading/error states. The subtitle remains an issue candidate. |
| /account/loan-application | 390 x 844 | Pending view loaded with an empty-state message. Status tabs, New application, search, filters, S/N, grid scrollbar and pagination are visible. Pagination fits within the captured viewport. | UNVERIFIED. Approved and All tabs, application wizard, validation and non-empty/error states remain to inspect. |
| /account/loan | 390 x 844 | Active loans list loaded with S/N, filters, Export/Print, internal grid scroll and pagination. One existing row displays a tenure of 4 Weeks. | UNVERIFIED. The 4 Weeks value is an issue candidate against the requested month-based default; confirm whether it is legacy data or a current display/configuration defect. |
| /account/saving | 390 x 844 | Five rows render with S/N, filters, internal grid scroll and visible pagination. | UNVERIFIED. Inspect other account states, creation flow, dialogs, and desktop layout. |
| /transaction/teller-transaction | 390 x 844 | New transaction categories render as a vertically scrollable list. Opening Client transaction reveals the transaction types. Opening Disburse loan shows the account selector and a responsive detail dialog. | UNVERIFIED. History, Requests, other categories and error/permission states remain to inspect. |
| Disburse loan dialog | 390 x 844 and default browser viewport | Detail cards use a two-column label/value arrangement on mobile and three side-by-side information panels at the default wider viewport. The loan charge card displays a 5% management fee and a 25,000 deduction; the calculated amount and balanced-posting note are visible. Account details show Policy as “Individual,” the same value as Member type. The footer actions remain visible after scrolling the dialog. | UNVERIFIED. Policy is an issue candidate for a field-mapping check. No Next or posting action was taken. A 1280 x 720 override did not render the full app canvas in this dialog; confirm desktop behavior using a properly sized visible browser before accepting it. |

These route observations supplement, but do not replace, the 139-row route/component CSV or the project’s visible acceptance evidence log.

## Transaction route observations — 2026-12-29

These are visible, partial observations at the browser's displayed 959 x 541 size. They do not establish complete route acceptance or narrow-screen behavior. No transaction was submitted.

| Route / surface | Viewport | Observed | Inventory disposition |
| --- | --- | --- | --- |
| /account/saving/transactions | 959 x 541 | The account selector spans most of the content width. Type, amount, and reference labels/controls are crammed across one row; the reference input drops below while Submit remains beside it. A large blank gray page surface surrounds a small, lightly styled Accounts table. The table begins below the form and its fifth row is cut by the viewport bottom. | UNVERIFIED, with a clear form-layout and spacing issue. Reproduce by opening Savings transactions at the current desktop width; arrange fields into a consistent responsive grid and give the list area coherent page/card spacing. Narrow viewport and submit validation remain unchecked. |
| /transaction/all-transaction | 959 x 541 | Search, status, type, and start date share the first filter row; End date wraps onto a second row. Clear filters, Refresh, and column controls align at the right. The grid scrolls horizontally inside its own container; visible columns stop at Type. Pagination and rows-per-page controls are inside the grid card and visible. Three records render, including one pending approval. | UNVERIFIED. Filter wrap and contained table scroll are visible; verify at narrow width, inspect row actions and additional columns, and check empty/loading/error states. |
| /transaction/online-transaction | 959 x 541 | The title wraps to two lines and the Initiate and Reconciliation actions are stacked at upper right. Search and both filters stay on the first filter row; Clear filters and column controls align right beneath. The table uses internal horizontal scrolling. Empty-state copy says online records appear when the online transaction service is connected; pagination is visible and disabled for zero rows. | UNVERIFIED. Route-specific controls and empty state are visible; online transaction flow, reconciliation dialog, narrow viewport, and non-empty/error states remain unchecked. The empty service state is a product integration limitation candidate, separate from visual acceptance. |

The 139-route acceptance statuses remain UNVERIFIED. This pass changed documentation only; no product code or tests were changed/run.

## Accounting route observations — 2026-12-29

Partial visible checks at 959 x 541. No account configuration or journal entry was changed.

| Route / surface | Viewport | Observed | Inventory disposition |
| --- | --- | --- | --- |
| /accounting/chart-of-accounts | 959 x 541 | Toolbar actions are grouped at the right. The accounting period selector sits on a second toolbar row. Group hierarchy displays five top-level groups and balances; table content scrolls inside its own horizontal container. The rightmost columns are outside the initial view. | UNVERIFIED. Hierarchy and period control are visible; inspect expanded groups, actions, narrow viewport, and empty/loading/error states. |
| /accounting/entries | 959 x 541 | New journal entry and Download actions align at upper right. Search, entry type, Clear filters, and column chooser sit above the table. S/N, date, entry ID, details, and entry type are visible; remaining columns are reachable by internal horizontal scroll. Four entries display and pagination is visible. | UNVERIFIED. Inspect remaining columns, journal creation/validation, row interactions, narrow viewport, and empty/error states. |

No route was accepted as PASS. These notes supplement the 139-route map; source edits and tests were not performed.

## Account route verification batch — 2026-12-29

Visible routes were checked at 1280 x 720 and 390 x 844 where noted. No account, loan, or member action was submitted. Routes with controls that could change financial/member records remain unverified for workflow behavior.

| Route | Status | Viewport and observed evidence |
| --- | --- | --- |
| /account/arrears | UNVERIFIED | 1280 x 720 showed the Arrears classification heading, Run classification, and “No classification records.” At 390 x 844 the same empty state fit in view and navigation collapsed. Run classification was not triggered. |
| /account/early-settlement | ISSUE | 1280 x 720 showed a full-width loan selector; settlement amount and submit controls collide on the next row. At 390 x 844 the fields stack more clearly. The loan picker opened and showed choices with 0.00 balances. Submit was not activated. |
| /account/groups | ISSUE | 1280 x 720 showed create-group inputs side by side and a group selector. Selecting an existing group revealed one member. At 390 x 844 create fields stack, but the member table’s Actions/Remove column is clipped at the right until the table’s internal horizontal scroll is used. No group/member changes were made. |
| /account/guarantors | ISSUE | At 1280 x 720 the labels and inputs run together across two rows. At 390 x 844 the three fields stack, but the page is a bare form and empty-state text without a clear content card. Add guarantor was not activated. |
| /account/member-exit | ISSUE | At 1280 x 720 and 390 x 844 the action and reason controls run together; the reason textarea overlaps the inline label/control row and Submit sits beside or below it. Suspend, Exit, and Reactivate are available. No member action was submitted. |
| /account/overpayments | BLOCKED | At 390 x 844 an initial visit showed “No pending overpayments.” At 1280 x 720 the page showed “Something went wrong / Could not load overpayments.” Clicking Try again reproduced the same error. This inconsistent data/load result blocks a stable route acceptance. |
| /account/restructuring | UNVERIFIED | At 1280 x 720 and 390 x 844 the page showed “No restructuring records.” No restructuring action was available. Data-backed state and service error behavior remain unverified. |
| /account/write-off | ISSUE | At 1280 x 720 and 390 x 844 the Operation and Loan labels/controls crowd one row; Amount and Reason crowd the next row, and Submit is separated below. Write-off and Recovery are available. No financial action was submitted. |

The route CSV now records ISSUE for the five visible form/layout defects and BLOCKED for the reproducible Overpayments load error. Other routes remain UNVERIFIED until their complete responsive and interaction checks are done. No product files or tests were changed/run.

## Loan route verification batch — 2026-12-29

Read-only inspection used the existing approved E2E demo loan record. No disbursement, repayment, edit, charge, guarantor, collateral, document upload, or recovery notice was submitted.

| Route / state | Status | Viewport and observed evidence |
| --- | --- | --- |
| /account/loan | ISSUE | At 1280 x 720 the list showed Active/New/Closed tabs, search/product/officer/status filters, Export/Print, column chooser, internal horizontal table scrolling, and pagination. The first existing loan shows “4 Weeks,” while the approved application route and current wizard use month-based tenure. This visible legacy/configuration discrepancy needs resolution before acceptance. At the earlier 390 x 844 check, list controls and pagination were visible. |
| /account/loan/:id | ISSUE | Opened the first real loan from the list. At desktop the detail modal showed summary, eight section tabs, balanced card layout, and internal horizontal scrolling for the History grid. Transactions and Repayments tabs show no data; Schedule says it will appear after disbursement; Charges and Guarantors expose add actions; Documents exposes upload; History shows two entries. At 390 x 844 the loan number breaks into one character per line and the Disburse/Edit/Print controls overlap the header. No financial or record-changing actions were activated. |
| /account/loan/edit/:id | UNVERIFIED | Opened through Edit from the existing loan. Mobile layout shows a readable information card and Back action; the page says direct edits are disabled to preserve servicing and audit consistency. A 1280 x 720 viewport override produced a partial black screenshot despite DOM width reporting 1280; after reset, default viewport looked aligned. Route stays UNVERIFIED until a clean desktop capture and full state check. |
| /account/loan-application | ISSUE | At 959 x 541 the Pending tab was empty; Approved and All each showed five rows, S/N, filters, internal table scroll, and pagination. The All list includes one old “4 Weeks” record. New application wizard showed all required section markers and month / per-month controls. At 390 x 844 the stepper overflows horizontally, clipping later steps and exposing a horizontal scrollbar. Clicking Next with empty client/product showed “Complete required fields” and did not advance; the wizard was closed without saving. |
| /account/loan-application/edit/:id | UNVERIFIED | An existing application row was visible, but opening its edit route was not established during this batch. No guessed record ID was used. |

The tracker now records ISSUE for the list, detail, and application routes based on the visible defects above. The loan edit subroute remains UNVERIFIED. No product source or tests were changed/run.
## Accounting report verification batch — 2026-12-29

Visible inspection used 1280 x 720 and 390 x 844. Table horizontal movement remained inside report cards where columns exceeded the narrow viewport. Report actions that could create or post records were not used. Existing report rows and totals were inspected where present.

| Route | Status | Viewport and observed evidence |
| --- | --- | --- |
| /accounting/reports/Assets | PASS | Desktop and narrow view showed date/status filters, Run, Download, column chooser, internal table scrolling, and pagination. Empty state stated no fixed assets match. Column chooser and date control were inspected; Run was activated without changing report records. |
| /accounting/reports/CashBook | PASS | Desktop and narrow view showed date filters, Run, Download, two cash entries/four ledger lines, debit/credit/balance, internal table scrolling, and pagination. Date control was opened. |
| /accounting/reports/CashFlowStatement | ISSUE | At 390 x 844 there is a large blank vertical gap between the title and Download/report toolbar. Statement content remains inside a horizontally scrollable table. Reproduce by opening the route at 390 x 844. |
| /accounting/reports/ComprehensiveTrialBalance | PASS | Desktop and narrow view showed period/date range controls, expandable account groups, totals, and contained horizontal scrolling. Date-range dialog opened. |
| /accounting/reports/CorporateTaxStatement | PASS | Desktop and narrow view showed From/To filters, Download, Run, opening/tax/paid/closing amounts, and a table that scrolls inside the card on narrow view. |
| /accounting/reports/FinancialPosition | ISSUE | At 390 x 844 there is a large blank vertical gap between the title and report toolbar/period. Assets, liabilities, and equity tables remain internally scrollable. Reproduce by opening the route at 390 x 844. |
| /accounting/reports/GeneralLedgerBook | PASS | Desktop and narrow view showed dated ledger sections with particulars, debit, credit, and balance columns. Narrow tables scroll internally; all ledger sections continue vertically. |
| /accounting/reports/GroupLedgerStatement | ISSUE | The route heading renders “Ledger statement” and filter text is generic “Ledger account,” so the Group Ledger Statement route is not identified distinctly. At narrow width there is also a large gap between heading and Download/filter controls. Reproduce by opening the route at 390 x 844 and checking heading/filter labels. |
| /accounting/reports/IncomeStatement | PASS | Desktop and narrow view showed period/date controls, Download, income/expense/summary sections and totals. Table scroll stays inside the report card. |
| /accounting/reports/InterBranchReconciliation | PASS | Desktop and narrow view showed Refresh/Download, branch totals, posted transactions, statuses, and pagination. Narrow table scrolls inside its card. Target branch is explicitly “Not recorded” for current transaction data. |
| /accounting/reports/JournalBook | PASS | Desktop and narrow view showed From/To controls, Run, Download, journal numbers, ledger lines and balances, internal table scrolling, and pagination. |
| /accounting/reports/LedgerStatement | ISSUE | At 390 x 844 a large blank gap separates the title from Download and filters. Filters wrap vertically, the table scrolls inside its card, and pagination remains present. Reproduce at 390 x 844. Desktop Download fits inside page width. |
| /accounting/reports/MonthlyTrialBalance | PASS | Desktop and narrow view showed year/month selectors, grouped debit/credit columns, totals, and pagination. The wide table is contained rather than expanding the document. |
| /accounting/reports/NotesOfAccount | ISSUE | Both viewports show the second account heading as “Notes no. - - [2200] Members savings and deposits,” with its note number missing. Tables remain internally scrollable and controls wrap at narrow width. Reproduce by opening the route; this is visible report data/label output. |
| /accounting/reports/OwnersEquity | PASS | Desktop and narrow view showed the As of date, Run, Download, equity components, and total row. Narrow table scroll is contained and pagination is not present for the three displayed rows. |
| /accounting/reports/Reconciliation | UNVERIFIED | Desktop showed ledger totals and loan/savings/share/branch/bank-teller reconciliation sections. Narrow view showed contained ledger table scrolling and stacked cards. The route has multiple sections and a bank auto-match action; full narrow section and control-state coverage is still incomplete, and auto-match was not activated. |
| /accounting/reports/TellerReconciliation | PASS | Desktop and narrow view showed teller totals, posted cash movement, Refresh/Download, and pagination. The table scrolls within its card at 390 x 844. |
| /accounting/reports/TrialBalanceReport | PASS | Desktop and narrow view showed period, date-range and posting-date filter controls, account groups, debit/credit totals, closing balance, and pagination. Narrow table scroll is contained. |

The tracker statuses were updated only for these opened routes. No product source files or tests were changed/run.
## Loan report verification batch — 2026-12-29

| Route | Status | Viewport and observed evidence |
| --- | --- | --- |
| /reports/loan/AccruedInterest | PASS | At 1280 x 720 and 390 x 844, Start/End, Status, Product, Clear, Columns, Run, Download, five rows and pagination were visible. Filters wrap at narrow width and the wide table scrolls inside its card. Data includes one older 4 Weeks record; no row was changed. |
| /reports/loan/ActiveLoan | PASS | At 1280 x 720 and 390 x 844, Status/Product filters, Clear, Columns, Run, Download and pagination remained visible. The report consistently showed “No active loans found”; no loan was created or changed to populate it. |
| /reports/loan/AllLoan | PASS | At 1280 x 720 and 390 x 844, filters, Clear, Columns, Run, Download, five loan rows, total amount, internal horizontal table scrolling and pagination were visible. Existing records include one 4 Weeks tenure; report data was not altered. |

## Client report verification batch — 2026-12-29

| Route | Status | Viewport and observed evidence |
| --- | --- | --- |
| /reports/client/ClientList | PASS | Desktop and narrow view showed Status/Client type filters, Clear, Columns, Run, Download, 10 of 11 records and page 1 of 2. At 390 x 844 the filters stack and table scroll stays inside its card; pagination continues below the viewport. |
| /reports/client/MemberVerification | PASS | Desktop and narrow view showed verification filter, Clear, Columns, Run, Download, 10 of 11 rows and page 1 of 2. The title wraps at narrow width, filters stack, and table scrolling stays within the card. No verification state was changed. |
| /reports/loan/LoanRepayment | PASS | Desktop and narrow view showed date, branch, officer, product filters, Clear, Columns, Run, Download, and a consistent “No loan repayment data available” empty state. Narrow filters stack and the wide table scroll stays inside the report card. No repayment was created. |

## Loan report verification batch — 2026-12-29 (continued)

| Route | Status | Viewport and observed evidence |
| --- | --- | --- |
| /reports/loan/LoanDisbursement | ISSUE | At 1280 x 720 and 390 x 844, five rows and pagination were visible and the wide table stayed inside its card. Loan Officer, Product, Branch, Group, and Region filters are disabled with “options unavailable” despite rows being present. Each row also renders 0.00 for total loan amount, charges, disbursement amount, and interest; this data output needs investigation. Reproduce at either viewport. |
| /reports/loan/LoanOutstanding | PASS | At 1280 x 720 and 390 x 844, Status/Product filters, Clear, Columns, Run, Download and pagination were visible. The report consistently showed “No outstanding loans found”; no data was created to populate the report. |
| /reports/loan/PortfolioRisk | PASS | At 1280 x 720 and 390 x 844, the five risk categories, all amount/risk columns and pagination were visible. Narrow content stayed within the report page. Run report was activated and the same category rows remained visible. |

## Loan schedule and aging report verification — 2026-12-29

| Route | Status | Viewport and observed evidence |
| --- | --- | --- |
| /reports/loan/LoanRepaymentSchedule | PASS | Desktop and narrow view showed date/account filters, Clear, Columns, Run, Download, and a consistent “No loan repayment schedule data available” empty state. Narrow filters stack and the table scroll stays inside the card. No schedule or payment was created. |
| /reports/loan/LoanAging | ISSUE | Desktop and narrow view showed date, officer, product, branch, group and region filters, Clear, Columns, Run, Download, five rows and pagination. The table stays inside its card, but its Creation date column visibly renders raw timestamp strings such as “2026 12 26t21:00:00+00:00,” instead of a readable date. Reproduce by opening the report and viewing the Creation date column. |

## Arrears and income report verification — 2026-12-29

| Route | Status | Viewport and observed evidence |
| --- | --- | --- |
| /reports/loan/LoanArrears | PASS | Desktop and narrow view showed as-of date, Status/Product filters, Clear, Columns, Run, Download, the “No loan arrears found” empty state and pagination. Wide columns remain inside the report card. |
| /reports/loan/LoanOfficerIncome | ISSUE | At 1280 x 720 and 390 x 844, Loan Officer and Product filters are disabled with “options unavailable,” while rows are present. The first row has no Loan officer value and Branch values show raw IDs. Reproduce at either viewport. |

## Expected repayment report verification — 2026-12-29

| Route | Status | Viewport and observed evidence |
| --- | --- | --- |
| /reports/loan/ExpectedLoanRepayments | PASS | At desktop and 390 x 844, date/branch/officer/product filters, Clear, Columns, Run, Download, empty state and pager were visible. Narrow filters stack and wide columns stay inside the card. |
| /reports/loan/ExpectedPaymentByDate | PASS | At desktop and 390 x 844, date/branch/officer/product filters, Clear, Columns, Run, Download, empty state and pager were visible. Narrow filters stack and table content remains inside the report card. |
| /reports/loan/ExpectedRepayment | PASS | At desktop and 390 x 844, date/branch/product filters, Clear, Columns, Run, Download, empty state and pager were visible. Run was activated and the expected empty state remained. Narrow columns scroll inside the card. |


### Visible verification — loan reports

- /reports/loan/FeeStatus — ISSUE, 1280×720 and 390×844. The page header and Download action fit; filters wrap on desktop and stack on mobile; the result grid scrolls horizontally inside its card and pagination remains visible. The five visible Management fee rows each show Fee amount 0.00, Paid amount 0.00, and Outstanding amount 0.00. Reproduce by opening Fee Status with the current report filters. This is a visible report-data/configuration discrepancy; the UI alone does not identify its cause.
- /reports/loan/AccruedInstallments — PASS, 1280×720 and 390×844. The title and Download action fit; date and branch/group/region/officer/product filters wrap on desktop and stack on mobile; the wide result table stays inside a horizontal scroll region; empty-state and pagination are visible. Clicked Run report with default filters; the report retained its clear No accrued installments report data found state and page 1 of 1.

### Visible verification — loan reports continued

- /reports/loan/DeferredInterest — ISSUE, 1280×720 and 390×844. Filters wrap/stack and remain within the report card; the wide table scrolls horizontally within the card and pagination stays visible. Current rows include a raw UUID in Branch, blank Membership policy values, and one legacy loan tenure displayed as Weeks (4). Reproduce by opening the report with default filters.
- /reports/loan/Guarantors — ISSUE, 1280×720 and 390×844. The table scrolls within its card and pagination stays visible; filter toolbar contains Clear filters, Columns, and Run report. Both visible guarantor rows have blank Guarantor national ID, Relationship, and Status cells. Reproduce by opening the report with default filters and inspecting either row.

### Visible verification — loan reports continued

- /reports/loan/IssuedLoansAndArrears — ISSUE, 1280×720 and 390×844. Filters wrap/stack; the result table uses its own horizontal scroll; desktop pagination fits. At narrow width the pagination text and controls extend beyond the right edge of the report card. Data also shows raw UUID Branch values and Loan amount / Outstanding balance of 0.00 across all five rows, including approved loans. Reproduce at 390×844 by opening the report and observing the bottom pagination; inspect the five default rows for the displayed values.
- /reports/loan/LoanInsurance — ISSUE, 1280×720 and 390×844. Filters wrap/stack, the wide table scrolls inside the card, and pagination is present. All five rows show Loan amount and Insurance premium as 0.00, and Branch values include raw UUIDs. Reproduce by opening with default filters and inspecting the rows.

### Visible verification — loan reports continued

- /reports/loan/MemberChurn — PASS, 1280×720 and 390×844. Date filters and Submit/Clear controls fit in the report card; membership movement summary cards reflow from a desktop grid to a single mobile column. Clicked Submit with default date filters; membership counts remained readable and no page overflow or clipped controls appeared.
- /reports/loan/PaidOffLoans — PASS, 1280×720 and 390×844. Title and Download action fit; date, branch, and product filters wrap/stack; the table stays inside a horizontal scroll container and the empty state and pagination remain visible. Clicked Run report with default filters; the page showed No paid off loans found and page 1 of 1.

### Visible verification — loan reports continued

- /reports/loan/PendingLoanApplications — PASS, 1280×720 and 390×844. Status/stage/product filters wrap or stack; the wide table stays within an internal horizontal scroll region; pagination is visible. Clicked Run report with default filters; one pending application remained visible with member, product, amount, officer, stage, and status populated.
- /reports/loan/RiskClassificationOfAssets — ISSUE, 1280×720 and 390×844. The compact category summary table and pagination fit inside the report card. The Normal (0%) category contains five loans but Total amount and Provision amount both display 0.00; all other categories show zero loans and 0.00 amounts. Reproduce by opening the report with default settings.

### Visible verification — loan reports continued

- /reports/loan/SummarizedPortfolioAtRisk — ISSUE, 1280×720 and 390×844. The table stays inside its scroll area; at narrow width, the page indicator and pager controls are cut off at the right edge of the card. All five risk-range rows show zero loans and zero amounts. Reproduce at 390×844 by opening the route and checking the right end of the pager.
- /reports/loan/Transaction — ISSUE, 1280×720 and 390×844. Date/branch filters wrap or stack; the wide table scrolls within its card and pagination is visible. Clicked Run report; three rows remained. One visible Group value is a raw UUID rather than a readable group name. Reproduce by opening with default filters and inspecting the Group column.

### Visible verification — report hubs

- /reports/client — PASS, 1280×720 and 390×844. Client List and Member Verification cards are visible in a two-column desktop layout and stack vertically on mobile, with both labels and arrow actions in bounds.
- /reports/saving — PASS, 1280×720 and 390×844. All three Savings report cards are visible; the desktop grid wraps and mobile cards stack without clipping.
- /reports/transaction — PASS, 1280×720 and 390×844. All four transaction report cards are visible; the desktop grid wraps into two columns and stacks on mobile without clipping.

### Visible verification — transaction reports

- /reports/transaction/DailyTransaction — PASS, 1280×720 and 390×844. Date/group/region/branch filters wrap or stack; the wide result table uses internal horizontal scrolling and pagination fits. Clicked Run report; three rows remained visible with transaction type, amount, date, and branch details readable.
- /reports/transaction/Expense — ISSUE, 1280×720 and 390×844. The page and wide table stay inside the report card; pagination is visible. Branch and Region filters are disabled at both widths, preventing filter selection. Reproduce by opening Expense and attempting to use either filter.

### Visible verification — transaction reports continued

- /reports/transaction/FeesIncome — ISSUE, 1280×720 and 390×844. The filter card wraps/stack and the wide table stays in an internal scroll region; the pager fits. Fee Name and Loan Officer filters are disabled and say their options are unavailable. Reproduce by opening Fees Income and attempting to use either control.
- /reports/transaction/ReversedTransaction — ISSUE, 1280×720 and 390×844. Date/branch/group/region filters wrap or stack; the table and pager remain inside the report card. Reversal User is disabled and says its options are unavailable. Reproduce by opening Reversed Transaction and attempting to use that filter.

### Visible verification — savings reports

- /reports/saving/Saving — ISSUE, 1280×720 and 390×844. The filters wrap/stack; the table scrolls inside its card and pagination fits. Row values under Member show Down payment, while Product shows Savings or Shares, which reads as a mismatch between visible headings and row values. Reproduce by opening Saving and inspecting a row.
- /reports/saving/SavingBeyondPolicyLimits — ISSUE, 1280×720 and 390×844. Filters wrap/stack and the wide table stays inside its own scroll region. At 390×844, the page indicator and pager controls are clipped past the card’s right edge. Reproduce by opening the report and checking the pager at narrow width.
- /reports/saving/SavingSnapshot — ISSUE, 1280×720 and 390×844. Filter card and wide table remain within the page, but Manager, Branch, Saving Product Type, Group, and Region filters show unavailable options and are disabled. Several headers render without word spacing (for example, Memberid, Accountnumber, Totalbalance). Reproduce by opening the report at either width.

### Visible verification — statements

- /reports/statement/AccountStatement — ISSUE, 1280×720 and 390×844. Date filters wrap/stack; the wide table scrolls inside its card and pagination fits. The required Account selector is disabled and reports options unavailable, preventing choosing an account. Reproduce by opening the page and attempting to select an account.
- /reports/statement/MemberStatement — ISSUE, 1280×720 and 390×844. Date filters wrap/stack; the table uses internal horizontal scrolling and pagination fits. The required Member ID selector is disabled and reports options unavailable, preventing choosing a member. Reproduce by opening the page and attempting to select a member.

### Visible verification — MSP reports

- /reports/msp — PASS, 1280×720 and 390×844. All 17 report cards are listed; the desktop grid is two columns and mobile cards stack in a single column, with the route labels and arrows in bounds. The long list scrolls vertically.
- /reports/msp/MSP01 — ISSUE, 1280×720 and 390×844. End-date, Submit, Clear, Download, and the statement are present. The long wide statement table is cut off at the right edge on mobile and no internal horizontal scrollbar is visible. Clicked Submit with the existing date; the statement remained displayed. Reproduce at 390×844 by inspecting the table’s right side.

- /reports/msp/MSP02 — ISSUE, 1280×720 and 390×844. The End date, Submit, Clear, and Download controls are visible. The long comprehensive income table extends beyond the mobile right edge with no visible internal horizontal scrollbar. Reproduce at 390×844 by opening MSP02 and inspecting the amount columns.

- /reports/msp/MSP03MFI — ISSUE, 1280×720 and 390×844. Year and quarter selectors plus Submit/Clear are visible. The wide sector-classification table is clipped on mobile with no visible internal horizontal scrollbar. Reproduce at 390×844 by inspecting the provision and past-due columns.
- /reports/msp/MSP03Type1 — ISSUE, 1280×720 and 390×844. End-date, Submit/Clear, and report table are visible. The multi-column sector/subsector table is clipped on mobile with no visible internal horizontal scrollbar. Reproduce at 390×844 by inspecting columns after Sub sector.

- /reports/msp/MSP03Type2 — ISSUE, 1280×720 and 390×844. The End date, Submit, Clear, and Download controls fit. Its wide sector/subsector and risk table is clipped at the mobile right edge with no visible internal horizontal scrollbar. Reproduce at 390×844 by inspecting columns after Sub sector.
- /reports/msp/MSP04MFI — PASS, 1280×720 and 390×844. Year/quarter selectors, Submit/Clear, and Download remain visible; the wide rate table has its own horizontal scrollbar at both widths. Clicked Submit with the default year and quarter; the report remained visible with its rows and totals.

### Visible verification: `/reports/msp/MSP05MFI`

- **ISSUE — desktop 1280×720 and narrow 390×844.** Desktop showed the report title, Download action, year and quarter filters, Submit/Clear controls, two-column report values, and totals within the page. At 390×844 the title, Download, filters, and actions remained visible, but long table labels were cut off at the right viewport edge and the amount column was not visible; no table-local horizontal scrollbar was apparent. Reproduce by opening `/reports/msp/MSP05MFI` and narrowing the viewport to 390px. The selected period was 2026 Q4; report values were all 0.00. Submit was present but its behavior was not verified.

### Visible verification: `/reports/msp/MSP04`

- **PASS — desktop 1280×720 and narrow 390×844.** The title, Download action, end-date filter, Submit and Clear controls stayed within the page. Its wide financial table used a visible internal horizontal scrollbar at both widths, keeping the page edges intact. The data rows and Total row were visible; several amount and rate cells display 0.00/0. The Submit control was present; its action was not exercised.

### Visible verification: `/reports/msp/MSP05`

- **PASS — desktop 1280×720 and narrow 390×844.** The title, Download, end-date filter, Submit and Clear controls were visible at both widths. The wide sector and disbursement table stayed inside its own horizontal scroll area on mobile; desktop showed the full set of number, amount, subtotal, and grand-total columns. The displayed report contains six loans and 0.00 amounts. The Submit action was present but not exercised.

### Visible recheck: `/account/saving/transactions`

- **PASS — desktop 1280×720 and narrow 390×844.** Account selection spans the form width; Type and Amount align side by side on desktop; Reference has a stable full field on its own row with Submit aligned beside it. At 390px, all fields stack at full width and the Reference control does not wrap awkwardly. The account selector chevron stays aligned. The Accounts table is contained in its own keyboard-focusable horizontal scroll area so all columns, including Status, remain reachable without page-edge clipping. The five existing accounts loaded after a page reload. No transaction was submitted.
## Shared dialog adoption batch — 2026-12-29

- Migrated all 24 direct `Modal` consumer files to `DialogShell` imports and JSX. The mapped route inventory now counts the shared shell by direct route references; existing dialog props, workflow handlers, and the `Modal` implementation are unchanged.
- The frontend production build passed after the migration. Dialog routes still require their own visible route, viewport, and interaction checks; source adoption alone does not change their acceptance status.
## Shared header layout contract — 2026-12-29

Added a shared responsive layout rule for PageHeader consumers. Page titles and metadata can wrap without forcing horizontal page overflow; action groups stay right-aligned on wider pages and move to a full-width row at narrow widths. This is a source implementation note, not route acceptance. The 139-route acceptance status remains PASS 38, ISSUE 38, BLOCKED 1, UNVERIFIED 62 until each exact route and state is inspected.


## Visible shared header check — 2026-12-29

The shared `PageHeader` consumer `/settings/branch` was opened in the visible in-app browser and inspected at 1280 x 720 and 390 x 844. At desktop width, the breadcrumb/title stay left and “New branch” stays right within the 1280 px document. At 390 px, the action wraps beneath the title and remains within the content width; measured document scroll width is 390 px. This confirms only the shared header geometry on this route. The route is not promoted to PASS because its full controls, data states, and interactions were not audited in this check.

## Shared grid numbering correction — 2026-12-29

`DataGrid` had a `serialOffset` prop, and both mapped consumers (`BranchListPage` and `ProductsPage`) supplied it, but the shared component ignored the value and rendered no S/N column. The component now renders an accessible S/N header and continuous row numbers based on the existing page offset, and its empty-state cell spans the added column. This affects only the two direct consumers; visible route acceptance is unchanged until each is inspected.

## Shared DataGrid visible check — 2026-12-29

After the shared grid update, `/settings/branch` was inspected at 1280 x 720 and 390 x 844: the S/N column displays 1–4, the narrow table scrolls inside its 285 px card viewport, and the document remains 390 px wide. `/settings/products` was also opened and inspected: the grid displays S/N 1–5; at 390 x 844 its 773 px table remains within a 285 px internal scroll area and the document remains 390 px wide. The check covers shared table numbering and overflow only; neither route is promoted to PASS because the full route/state/interaction audit is still incomplete.

## Dashboard motion adoption — 2026-12-29

Reference review: `react-admin-dashboard-white` uses short content fades, staggered card arrival, soft eased section travel, and feedback on active navigation. AIMSCAMS adopts the useful motion pattern without importing the reference palette, layout, branding, or GSAP dependency.

Implementation: the Dashboard view wrapper is keyed by `Overview` / `Members` / `Loans`, so a user-selected section change gets one brief view entrance. Metric cards and chart panels arrive with short stagger delays; chart bars rise when a new dashboard view mounts; dashboard tabs use a restrained press response. Reduced-motion CSS disables these dashboard animations and transitions. Existing Refresh loading spin remains tied to the real loading state.

Visible verification: `/dashboard` was inspected in the visible browser. At 1280 x 720, Members and Loans both selected the expected view and showed the computed `dashboard-view-arrive` animation; metric/chart content rendered normally. At 390 x 844, Members and Loans each retained all seven filter fields, the document stayed 390 px wide, and the dashboard content remained in its page column. This was a focused motion/layout check, not the complete dashboard route/view/state acceptance pass. The route tracker status remains unchanged.
