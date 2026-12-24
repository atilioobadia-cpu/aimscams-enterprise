# Audit Trail Completeness Assessment

Date: 2026-12-24. Scope: backend audit-event coverage for mutations.

## Current AuditEvent schema

`backend/Auditing/AuditEvent.cs` captures:
- InstitutionId, TargetUserId (actor), Action, Outcome, OccurredAt (UTC)
- DatabaseOperator, EntityType, EntityId, CorrelationId

## Gaps vs. recommendation ("user, timestamp, IP, before/after values")

| Required field | Captured? | Gap |
|----------------|-----------|-----|
| User (actor) | Yes (TargetUserId) | None |
| Timestamp | Yes (OccurredAt UTC) | None |
| IP address | **No** | Not captured anywhere |
| Before/after values | **No** | Not captured; only action + entity id |
| Correlation ID | Yes | Inconsistent usage across call sites |

## Coverage (mutations audited)

AuditEvent.Record call sites found in:
- `Transactions/TransactionPostingService.cs` (7 sites) — posting, reversal, etc.
- `Transactions/TransactionImportService.cs` (4 sites) — bulk import
- `Program.cs` (many sites) — holidays, documents, collateral, recovery notices
- `Accounting/*` — tax rates, penalty settings, accrual settings, interest accrual
- `Messaging/MessageEndpoints.cs` — email send
- Sign-in / first-administrator provisioning

Likely **not** audited (need verification):
- Member create/edit/delete
- Client create/edit/delete
- Loan product / savings product CRUD
- Chart of accounts CRUD
- Branch CRUD
- User/role management mutations
- Settings changes (organisation settings, accounting settings)
- Payment/disbursement mutations beyond posting

## Recommended enhancement plan

### Phase A — Add IP capture (low risk, schema change)
1. Add `IpAddress` (string?, max 45) column to `AuditEvent`.
2. Add migration.
3. Add an overload `AuditEvent.Record(..., ipAddress = null)` defaulting null for
   backward compat with existing call sites.
4. In `Program.cs` endpoints, pass `HttpContext.Connection.RemoteIpAddress`.
5. In services, accept optional `IHttpContextAccessor` and capture IP.

### Phase B — Before/after values (medium risk)
1. Add `BeforeJson` / `AfterJson` (text, nullable) columns.
2. Add helper to serialize only changed fields (avoid full entity dumps / PII).
3. Apply to high-value mutations first: interest rate changes, write-off approvals,
   fee/penalty settings, account status changes.
4. Mask PII (member names, IDs) in serialized values per data-protection rules.

### Phase C — Coverage audit
1. Enumerate all POST/PUT/DELETE/PATCH endpoints in `Program.cs`.
2. Mark each as audited/not-audited.
3. Add audit calls to gaps, prioritizing financial mutations.

## Owner decisions required
- Retention policy for audit logs (how long to keep IP + before/after).
- PII masking rules for before/after serialization.
- Whether to store full before/after or only changed fields.

## Status
- Schema enhancement (Phase A/B) NOT STARTED.
- Coverage audit (Phase C) NOT STARTED.