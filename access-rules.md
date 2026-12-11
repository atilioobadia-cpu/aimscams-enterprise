# Access rules and original role inventory

## Confirmed access baseline

The user confirmed role-based permissions with branch restrictions. Access
requires both the action permission and an authorized branch scope.
Institution-wide access must be granted explicitly. The user has superseded the
earlier administrator restriction: administrators should have customer and
financial data access, including view, create, edit, approve, reverse and
export. This remains subject to granted scope and the applicable approval
rules; do not assume an institution-wide grant. Apply the checks to
details, searches, reports and exports, not only to the interface. Deny access
when permission or scope cannot be established. Authorize and audit changes to
roles, branch assignments and elevated access.

Approval authority is separate from viewing permission. No requester may approve
their own approval-required request. The more restrictive reversal approval rule
is recorded in `financial-rules.md`.

The user confirmed that all staff accounts must use multi-factor authentication.
The original system's temporary MFA bypass must not be carried into enterprise.
The first administrator will be provisioned through a one-time command run by
an authorized server operator, without a default password or public
registration. Development uses synthetic accounts. The user's later decision
supersedes the earlier authenticator-app direction: staff sign in with email
and password, then receive a one-time verification code by email. Ordinary
users reset a forgotten password with a verified email code and a new confirmed
password. Administrator password recovery requires independent identity
verification, an email reset code, session revocation, audit and notification;
the sole administrator requires an authorized operator and Management review.
Administrator-assisted MFA reset remains a separate disabled feature; see
`staff-access-implementation.md`.

## Original source role inventory

The original `packages/domain/src/permissions.ts` defines these default roles:

- Admin, managing director, director, board member, board member representative,
  chief executive officer, general manager and branch manager.
- Credit committee, credit officer, loan officer and client manager.
- Accountant, auditor, teller, support and client.

These are source-defined defaults, not verified current assignments. The
original system permits roles and grants to be created or edited, so this list
may not cover roles configured in an existing database. The original database
was not queried for this inventory.

The original defaults grant broad view permissions to many roles and all
catalogue permissions to admin. Do not copy those defaults into enterprise:
the confirmed baseline requires scoped access; administrator customer and
financial access was subsequently approved as described above.

The original permissions audit records a reproduced cross-branch transaction
detail access problem and a dashboard aggregate scope problem. These are risks,
not policies to reproduce.

## Approved enterprise role catalogue

The user approved retaining the 17 original role names and the following
recommended responsibilities. Exact action permissions, branch assignments,
approval limits and committee decision processes remain subject to Management
approval.

| Role | Approved responsibility and scope |
| --- | --- |
| Admin | Manage users, roles and configuration; client and financial actions are approved within granted scope and applicable approval rules. |
| Managing director | Institution-wide oversight and loan approvals within assigned authority. |
| Director | Institution-wide oversight and approvals explicitly assigned by policy. |
| Board member | Board-level reports and approvals explicitly assigned by policy. |
| Board member representative | Delegated board access and approvals within an explicit delegation. |
| CEO | Institution-wide oversight and approvals within assigned authority. |
| General manager | Cross-branch operations, reports and approvals within assigned authority. |
| Branch manager | Assigned-branch operations and staff oversight; loan approval role mapping remains to be confirmed. |
| Credit committee | Review credit assessments and make recorded credit decisions within assigned authority. |
| Credit officer | Verify applications and prepare credit assessments for assigned branches. |
| Loan officer | Create and manage assigned-branch applications, documentation and collections; the user has approved loan approval without an amount limit, subject to assigned scope and no self-approval. |
| Client manager | Manage assigned client relationships and permitted client information. |
| Accountant | Journals, reconciliation and financial reporting within assigned scope. |
| Auditor | Read-only access to explicitly assigned records, reports and audit history. |
| Teller | Assigned-branch deposits, withdrawals, repayments and till operations. |
| Support | Limited troubleshooting and assisted operations; sensitive data requires explicit authorization. |
| Client | Access only the client's own permitted self-service information and actions, if that channel is built. |

Viewing does not imply edit, export, approval or disbursement authority. Users
may hold multiple roles; their effective permissions and scope must be visible
and auditable. The user approved combining permissions from multiple roles as a
union, with each permission limited to the scope granted with it.

## Implementation status

The client list, detail and creation endpoints are temporarily denied to all
users by the `ClientAccessPending` policy. Authentication alone and a
caller-supplied institution ID are not authorization. Replace this temporary
denial only after persisted action grants and institution/branch scope checks
are enforced and tested at each endpoint. Client access is not yet implemented.

`backend/Access/BranchAccess.cs` contains a grant-scope matcher with unit tests.
`RoleAccessGrant` and `RoleGrantReader` provide a persisted role-grant model and
read grants for a user's institution, unioning assigned roles without combining
the permission of one grant with the scope of another. The migration and reader
is used by the member dashboard query to scope totals to granted branches.
GitHub Actions run 43811986946 verified empty, denied and scoped member totals
using synthetic records in an isolated PostgreSQL database. HTTP and browser
tests use synthetic identities or simulated responses; a real authenticated
email-OTP-to-database browser journey has not yet been verified. No grant
management or audit workflow exists. Client record APIs remain denied pending
their own authorization and testing.

Local authentication, MFA enrollment and recovery, administrator provisioning,
users, roles, branch assignment, audit history and request-level enforcement
remain unimplemented. Do not use this foundation for real users or customer
data.
