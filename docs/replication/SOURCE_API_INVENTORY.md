# Source API inventory

Extracted from `C:\Users\atili\aimscams-source\apps\api\src` on 2026-11-17.
Base prefix is `/api`. Controllers define the groups below.

## Auth (`/api/auth`)

| Method | Path | Purpose |
|---|---|---|
| POST | `/login` | Password sign-in, issues challenge |
| POST | `/password-reset/request` | Start reset |
| POST | `/password-reset/confirm` | Complete reset |
| POST | `/mfa/challenge` | OTP challenge |
| GET | `/me` | Current session identity |
| GET | `/mfa/status` | MFA enrolment state |
| POST | `/mfa/enroll` | Begin MFA enrolment |
| POST | `/mfa/activate` | Activate MFA |
| POST | `/mfa/recovery-codes` | Issue recovery codes |
| POST | `/mfa/disable` | Disable MFA |
| POST | `/logout` | End session |

## Dashboard (`/api/dashboard`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Member, loan, arrears, funds and PAR metrics |

## Settings (`/api/settings`)

| Area | Endpoints |
|---|---|
| Organisation | `GET /organisation`, `PATCH /organisation`, `GET/PUT/DELETE /organisation/logo` |
| Branches | `GET /branches`, `GET /branches/{id}`, `POST /branches`, `PATCH /branches/{id}` |
| Clients | `GET /clients`, `POST /clients`, `GET /clients/{id}`, `PATCH /clients/{id}`, `GET /clients/next-reference` |
| Client KYC | `GET/POST /clients/{id}/kyc-documents`, `GET /clients/{id}/kyc-documents/{documentId}/file` |
| Savings accounts | `GET /savings-accounts`, `POST /savings-accounts`, `PATCH /savings-accounts/{id}` |
| Loan applications | `GET/POST /loan-applications`, `GET /loan-applications/{id}`, `PATCH /loan-applications/{id}`, `PATCH /loan-applications/{id}/status` |
| Loans | `GET /loans`, `GET /loans/{id}`, `GET /loan-officers` |
| Loan products | `GET/POST /products/loans`, `GET/PATCH /products/loans/{id}` |
| Savings products | `GET/POST /products/savings`, `GET/PATCH /products/savings/{id}` |
| Interest rates | `GET/POST /products/interest-rates`, `PATCH /products/interest-rates/{id}` |
| Fees and penalties | `GET/POST /products/fee-penalties`, `PATCH /products/fee-penalties/{id}` |
| Provisioning | `GET/POST /products/provisioning-rules`, `PATCH /products/provisioning-rules/{id}` |
| Auto debit | `GET/POST /auto-debit-rules`, `PATCH /auto-debit-rules/{id}` |
| Credit policy | `GET/POST /policies/credit-product`, `GET/PATCH /policies/credit-product/{id}` |
| Membership policy | `GET/POST /policies/membership`, `GET/PATCH /policies/membership/{id}` |
| Holidays | `GET/POST /policies/holidays` |
| Imports | `GET/POST /imports`, `POST /imports/{id}/complete` |
| System logs | `GET /system-logs` |
| Reference | `GET /economic-sectors` |

## Transactions (`/api/transactions`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Transaction list with filters and paging |
| GET | `/{id}` | Transaction detail |
| POST | `/` | Create transaction |
| POST | `/{id}/resubmit` | Resubmit rejected transaction |
| GET | `/till` | Till balance and movements |
| GET | `/till/sessions` | Till sessions |
| POST | `/till/open` | Open till |
| POST | `/till/close` | Close till |
| GET | `/requests` | Request queue |
| GET | `/requests/{id}` | Request detail |
| POST | `/requests/{id}/approve` | Approve request |
| POST | `/requests/{id}/reject` | Reject request |
| POST | `/requests/{id}/resubmit` | Resubmit request |

## Accounting (`/api/accounting`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/chart-of-accounts` | Account list |
| GET | `/settings` | Accounting settings |
| PATCH | `/settings` | Update accounting settings |
| GET | `/periods` | Periods |
| POST | `/periods` | Create period |
| PATCH | `/periods/{id}` | Close or reopen period |
| GET | `/outbox` | Unposted events |
| PUT | `/posting-policies/{eventCode}` | Map event to accounts |
| GET | `/entries` | Journal entries |
| GET | `/entries/{id}` | Entry detail |
| POST | `/entries` | Create draft entry |
| POST | `/entries/{id}/post` | Post entry |
| POST | `/entries/{id}/reverse` | Reverse entry |
| GET | `/ledger` | Ledger lines |
| GET | `/trial-balance` | Trial balance |
| GET | `/asset-types` | Asset types |
| POST | `/asset-types` | Create asset type |
| GET | `/fixed-assets` | Fixed assets |
| POST | `/fixed-assets` | Create fixed asset |

## Messages (`/api/messages`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/logs` | Delivery log |
| GET | `/templates` | Template list |
| POST | `/templates` | Create template |
| POST | `/send` | Send message |

## Users (`/api/users`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | User list |
| GET | `/{id}` | User detail |
| POST | `/` | Create user |
| PATCH | `/{id}` | Update user |
| POST | `/{id}/unlock` | Unlock account |
| GET | `/roles` | Role list |
| POST | `/roles` | Create role |
| PATCH | `/roles/{id}` | Update role permissions |
| GET | `/permissions` | Permission catalogue |
| GET | `/branches` | Branch options |

## Enterprise status

Enterprise currently implements only `/api/auth/*`, `/api/dashboard/members`,
`/api/clients` (list, get, create) and `/api/loans` (list, get, create). All other
groups in this inventory are `NOT_STARTED`.
