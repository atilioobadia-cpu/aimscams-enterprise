# External evidence requests

Prepared: 2026-11-18. This file lists only evidence that cannot be produced from
the local repository or the existing synthetic test environment. No request has
been fulfilled, and no missing decision has been assumed.

## 1. Wakandi password-reset workflow (A-01)

Requested from: the Wakandi system owner and the designated business owner.

| Need | Required evidence | Why |
|---|---|---|
| Live reset flow | An authorised screen recording or timestamped screenshots of phone-number OTP reset, email OTP reset, code entry, expiry, rejected code, success, and first sign-in after reset | The Enterprise flow is email OTP; the live UI exposes both phone and email paths. The mapping needs owner approval. |
| Endpoint behavior | A redacted HTTP trace of `start`, `verify` and `complete` with status codes, rate-limit behavior, lockout, delivery failure and invalid-code responses | Local status-code mappings are implemented and tested synthetically, but no live trace exists. |
| Real delivery proof | A redacted mailbox record showing sender, subject, digit count and stated expiry, plus proof that a consumed code cannot be reused | The existing mailbox observation does not prove reuse prevention or delivery reliability. |
| Security proof | Evidence that completing a reset revokes an existing active session | Session revocation is locally implemented, not live verified. |
| Owner decision | Written approval of the Enterprise email-OTP mapping or a required change | Business approval is absent. |

Redact all OTP values, passwords, session cookies, tokens and customer PII.
Synthetic or test-account evidence is preferred.

## 2. Transaction posting and approval rules (A-02)

Requested from: the Wakandi product owner, operations owner and finance owner.

| Need | Required evidence | Why |
|---|---|---|
| Posting workflow | Live screens and a redacted HTTP trace for create, approve, reject, reverse and view transaction flows | Enterprise has no posting write path; no behavior can be implemented safely from page headers alone. |
| Financial rules | Approved rules for maker-checker, approval thresholds, reversals, fees, balances, totals and status transitions | No financial rule may be invented. |
| Ledger mapping | Approved debit/credit accounts, journal shape, double-entry invariants and ledger posting sequence | `CONSTRAINTS.md` forbids inventing financial or regulatory rules. |
| Idempotency and audit | Required idempotency key strategy, actor/target fields, retention and review process | Needed before any mutation endpoint is designed. |
| Authorization | Required roles, institution/branch scope and denial behavior for each action | Existing role/branch machinery exists but financial action grants are undefined. |

No real customer transaction may be executed for evidence collection.

## 3. Finance / chart-of-accounts approval (A-04)

Requested from: the finance owner.

| Need | Required evidence | Why |
|---|---|---|
| Authoritative COA | Full live chart-of-accounts export with codes, names, types, categories, status and opening/closing balances | The Enterprise COA is synthetic and only its headers were aligned. |
| Financial-year rules | Approved financial-year definition, opening/closing behavior and period controls | No rule was supplied. |
| Category hierarchy | Approved category list and hierarchy | Needed for reporting and grouping. |
| Tax and inter-branch mappings | Approved tax-rate and inter-branch ledger mappings | Needed before accounting output can be certified. |
| Decision Q-004 | Written decision whether Enterprise reuses the live Wakandi COA | This remains unresolved. |
| Sign-off | Written finance approval of structure, values and rules | Required for A-04 closure. |

Do not include live customer balances in shared evidence unless explicitly
authorised and redacted.

## 4. Migration and recovery records (A-03)

Requested from: the DBA or platform owner.

| Need | Required evidence | Why |
|---|---|---|
| Production provenance | Production migration history, applied migration identifiers and schema version attestation | The dev database has no `__EFMigrationsHistory`; the isolated rehearsal does not establish production provenance. |
| Backup evidence | Redacted backup job record, timestamp, retention policy and restore test result for the production database | A local rehearsal is not production recovery proof. |
| Rollback plan | Approved migration rollback procedure and decision authority | No production change may occur without an explicit recovery plan. |
| Change authorization | Approved change window and named approver | Required before any production schema action. |
| DBA sign-off | Written DBA approval of migration chain, backup and rollback readiness | Required for A-03 closure. |

No production database was accessed or altered during this audit.

## 5. SMTP and SMS configuration (A-05)

Requested from: the platform owner and messaging owner.

| Need | Required evidence | Why |
|---|---|---|
| SMTP host confirmation | Written confirmation of the approved production host and port | The committed host conflicts with unresolved blocker B-003/Q-006. |
| Credentials | Credentials supplied through an external secret store, never in Git or chat | `Email:Password` is intentionally absent from appsettings. |
| Delivery test | A safe delivery test to an authorised mailbox with redacted headers and result | No real delivery was performed. |
| TLS verification | Production TLS chain and StartTLS verification result | Local code uses StartTLS, but production TLS is unverified. |
| SMS decision | Written decision whether SMS is required; if required, provider, sender ID, credentials and a safe delivery test | No SMS abstraction was invented because no provider information exists. |

Do not send real customer notifications for evidence collection.

## 6. Q-005 transaction-import disposition

Requested from: the product owner.

| Need | Required evidence | Why |
|---|---|---|
| Product decision | Written decision whether import remains synthetic-read-only or becomes editable with a real pipeline | The A-06 label defect is fixed, but intended behavior is undetermined. |
| If editable | Source upload rules, validation rules, authorization, idempotency, audit requirements and file-handling constraints | Any editable import must be implemented from approved requirements, not invented. |
| Acceptance owner | Named owner who will accept the final behavior | Needed to close A-06. |

## 7. Visual acceptance

Requested from: a human or vision-capable reviewer.

| Need | Required evidence | Why |
|---|---|---|
| Image review | Open all 106 captured images and record actual visual findings in `VISUAL_ACCEPTANCE_REGISTER.md` | Zero images were visually inspected. |
| Reference comparison | Compare the supplied `system_reference_UI.png`, old-system layout and corresponding Enterprise screenshots | Visual fidelity cannot be established from DOM checks alone. |
| Responsive review | Review desktop and 320px captures for branding, alignment, spacing, overflow and interaction affordances | Technical overflow checks do not prove visual quality. |
| Sign-off | Written visual acceptance or a defect list with owners | Required before GO. |

## 8. Production security configuration

Requested from: the platform owner and security owner.

| Need | Required evidence | Why |
|---|---|---|
| CSRF origin and proxy behavior | A redacted production request trace showing cookie and `RequestVerificationToken` handling through the real origin, proxy and TLS terminator | Five local antiforgery tests pass, but production origin/cookie behavior was not observed. |
| Secret store | Confirmation that SMTP and any future provider credentials come from the approved store, with no inline values | The local secret scan is point-in-time and cannot inspect production configuration. |
| TLS chain | Current production certificate chain and TLS configuration evidence | Production security configuration is not accepted by the local gates. |

## 9. Authorization, workflow and audit decisions from the independent audit

Requested from: architecture, security, finance and product owners as applicable.

| Need | Required evidence | Why |
|---|---|---|
| Branch-scope design | Approved enforcement design for all branch-bearing endpoints and a decision for resources without `BranchId` | No endpoint currently calls `BranchAccess.IsAllowed`; a scoped grant can read another branch. |
| Session lock and reauth | Approved trigger, durations, states and UI behavior | Current states are unreachable and endpoints return 400. |
| Loan approval rules | Exact state whitelist, requester identity field, self-approval rule and audit event | Approval currently has no state or audit guard. |
| Charge and application integrity | Required product ID for charges and mandatory client/product/officer IDs for loan applications | Current code can bind the wrong product or persist empty foreign keys. |
| Audit and OTP resend | Required audit events for reset/approval/mutations and a decision whether resend invalidates earlier codes | Current coverage and one-time-code semantics are incomplete. |
| Production security evidence | Full production CSRF/proxy/cookie trace, secret-store confirmation and TLS chain | Local CSRF tests do not prove production behavior. |

These requests are owner decisions or design evidence, not assumptions to be
filled by implementation.

## Closure rule

An external request is closed only when the evidence is preserved under
`evidence/` and the relevant acceptance item, blocker and final report are
updated by an authorised owner. Until then the decision remains **NO-GO**.
