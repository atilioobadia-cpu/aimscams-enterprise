# Implementation gap analysis

Compared: live Wakandi (observed), original AIMSCams source (code), AIMSCams Enterprise
(current implementation). Page-specific gaps are added here before implementation and
kept after acceptance.

Status vocabulary: `VERIFIED`, `IN_PROGRESS`, `NOT_STARTED`, `BLOCKED`, `NOT_APPLICABLE`.

## Independent audit addendum, 2026-11-18

The independent audit confirmed that 96 of 127 source routes have no registered
Enterprise route or test. It also found P0 branch-scope non-enforcement,
unreachable session lock/reauthentication, missing loan-approval state guards,
incorrect charge-product binding, incomplete reset/approval audit events and
OTP-resend semantics, and loan-application records that can persist empty
foreign keys. Locally fixable authorization and reset defects were closed in
commit `092b731a158249b88063fef33212cd38575701a8`; the rest require owner
decisions. See `INDEPENDENT_AUDIT_AND_GO_NO_GO_REPORT.md` and
`BLOCKERS_AND_DECISIONS.md` B-012 through B-018. The historical tables below are
preserved as the original gap record.

## Shell, authentication and routing

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Sign in | Email + password, then OTP | Similar flow | Implemented, verified | None |
| Password reset | MFA-assisted reset | Implemented | Implemented, verified | None |
| Session lock | Not observed | Not observed | Implemented (3 min lock, 10 min reauth) | Verify against live idle behaviour |
| SPA navigation | Sidebar navigates without full reload | Next.js client navigation | Manual path switch for 2 routes | Add router for all routes |
| Route guard | Session required | Session middleware | Guarded only by API 401 | Add frontend guard plus keep API enforcement |
| Permission-aware nav | Role-dependent | Permissions guard | Grants exist, nav ignores them | Drive nav from grants |

## Dashboard

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Total members | Observed | `dashboard.service.ts` | Real DB aggregate, verified against direct SQL | Done for implementation |
| Active and new members | Observed | `dashboard.service.ts` | Real DB aggregate from `Clients.Status` and `JoinedAt` | Owner confirmation of status and period semantics |
| Loans disbursed and principal disbursed | Observed | `dashboard.service.ts` | Real DB aggregate from `Loans`, shown as integer minor units | Owner confirmation of product and period presentation |
| Loan applications and stages | Observed | `dashboard.service.ts` | Real DB aggregate from `LoanApplications` | Owner confirmation of stage vocabulary |
| Outstanding principal | Observed | `dashboard.service.ts` | Unavailable with reason | Obtain authoritative balance definition and source data |
| Principal in arrears | Observed | `dashboard.service.ts` | Unavailable with reason | Port approved rule from source |
| Clients in arrears | Observed | `dashboard.service.ts` | Unavailable; overdue loan accounts shown as a separate metric | Obtain approved arrears classification |
| Funds in vs out | Observed | Client-side chart | Unavailable with reason | Implement after collections and savings data exist |
| Savings and shares | Observed | Source data | Unavailable with reason | Implement after savings and share records exist |
| PAR buckets | Observed | Client-side chart | Unavailable with reason | Obtain approved cutoffs, basis and arrears amounts |
| Growth, churn and segmentation | Observed | Source data | Unavailable with reason | Obtain status history and demographic reporting rules |
| Tabs Overview/Members/Loans | Observed | Present | Three views present, backed by report data | Human visual review and owner sign-off |

## Clients

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| List with 11 columns | Observed | `settings/clients` | 4-column list from DB | Extend grid and fields |
| Search, filters, sorting, paging | Observed | Present | Not implemented | Implement server-side query |
| Add client | Observed button, flow unverified | Create page | API exists, no UI | Inspect live flow, then implement |
| Edit client | Not yet captured | Edit page | Not implemented | Implement |
| Client detail | Not yet captured | Detail page | API exists, no UI | Implement |
| Groups | Add Group button observed | Create-group and group detail pages | Not implemented | Implement |
| Activation link | Button observed | Source page exists | Not implemented | Inspect and implement |
| KYC documents | Column observed | Upload and download endpoints | Not implemented | Implement with file storage |

## Settings

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Branches | Route observed | Implemented API | Not implemented | Implement entity and page |
| Organisation general | Route observed | Implemented | Not implemented | Implement |
| Accounting settings | Route observed | Implemented | Not implemented | Implement |
| Users | Route observed | Implemented | Identity users, no admin UI | Implement admin page |
| Roles and permissions | Route observed | Implemented | Grants exist, no UI | Implement |
| Service providers | Route observed | Implemented | Not implemented | Implement |
| Loan products, interest, fees | Route observed | Implemented | Not implemented | Implement |
| Savings products | Route observed | Implemented | Not implemented | Implement |
| Credit and membership policies | Route observed | Implemented | Not implemented | Implement |
| Holidays | Not in live nav, present in source | Implemented | Not implemented | Confirm live location |
| Auto debit | Route observed | Implemented | Not implemented | Implement |

## Savings

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Account list | Route observed | Implemented | Not implemented | Implement |
| Open account | Not yet captured | Implemented | Not implemented | Inspect and implement |
| Account detail and status | Not yet captured | Implemented | Not implemented | Implement |
| Interest and limits | Not yet captured | Product-driven | Not implemented | Port from savings product rules |

## Loan applications and loans

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Application list | Route observed | Implemented | Not implemented | Implement |
| Create wizard | Not yet captured | Implemented with validation logic | Not implemented | Inspect and implement |
| Document upload | Not yet captured | 5 documents, 2 MB each | Not implemented | Implement |
| Approval and rejection | Not yet captured | Status transitions | Not implemented | Port state machine |
| Loan list and detail | Route observed | Implemented | Entity and endpoints only | Implement UI and fields |
| Schedule engine | Not yet captured | Three interest methods | Not implemented | Port with source tests |
| Disbursement and repayment | Teller routes observed | Transaction types | Not implemented | Implement in Phase 5 |
| Economic sectors | Not yet captured | Seeded taxonomy | Not implemented | Implement, flag for regulator confirmation |

## Transactions and teller

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Teller entry | Route observed | 23 teller types | Not implemented | Implement catalogue and forms |
| Till sessions | Not yet captured | Open, close, balance, transfer | Not implemented | Implement |
| Teller history | Not yet captured | Implemented | Not implemented | Implement |
| Requests | Route observed | Approve, reject, resubmit | Not implemented | Implement |
| All transactions | Route observed | Filters and paging | Not implemented | Implement |
| Online and reconciliation | Routes observed | Online transaction pages | Not implemented | Inspect and implement |
| Reversal | Not yet captured | Reversal and accounting reversal | Not implemented | Port with tests |

## Accounting

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Chart of accounts | Route observed | Implemented | Not implemented | Implement |
| Entries and posting | Route observed | Draft, post, reverse | Not implemented | Implement double entry |
| Ledger entries | Route observed | Implemented | Not implemented | Implement |
| Asset types and fixed assets | Routes observed | Implemented | Not implemented | Implement |
| Accounting report hub and 17 reports | Route observed | Implemented | Not implemented | Implement in Phase 6 |

## Requests, messages, campaigns, imports

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Request inbox and processing | Route observed | Implemented | Not implemented | Implement |
| Message templates, send, logs | Route observed and source implemented | Provider-dependent | Not implemented | Inspect provider, then implement |
| Segments, users, credits | Source pages exist | Implemented | Not implemented | Verify live routes |
| Run campaign and active campaigns | Routes observed | Implemented | Not implemented | Implement after messaging |
| Member, account, transaction imports | Routes observed | Batches with validation | Not implemented | Implement with row errors |

## Reports

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Report hubs | Six routes observed | Six hubs | Not implemented | Implement hubs |
| Loan reports | 24 pages in source inventory | Implemented | Not implemented | Verify each live report and implement |
| MSP returns | 15 pages in source inventory | Implemented with seeded codes | Not implemented | Confirm regulator taxonomy first |
| Accounting reports | 17 pages | Implemented | Not implemented | Implement with Phase 6 |
| Statements | 2 pages | Implemented | Not implemented | Implement |

## Business account and system logs

| Requirement | Live Wakandi | Original AIMSCams | Enterprise | Required action |
|---|---|---|---|---|
| Business account | Route observed | Source page exists | Not implemented | Inspect and implement |
| System logs | Source page exists | Implemented | Not implemented | Implement |
