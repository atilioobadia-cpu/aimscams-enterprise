# Access rules and original role inventory

## Confirmed access baseline

The user confirmed role-based permissions with branch restrictions. Access
requires both the action permission and an authorized branch scope.
Institution-wide access must be granted explicitly. Administrators do not
automatically receive customer or financial data access. Apply the checks to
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
the confirmed baseline requires explicit, scoped access.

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
| Admin | Manage users, roles and configuration. Customer and financial data access requires separate permission. |
| Managing director | Institution-wide oversight and loan approvals within assigned authority. |
| Director | Institution-wide oversight and approvals explicitly assigned by policy. |
| Board member | Board-level reports and approvals explicitly assigned by policy. |
| Board member representative | Delegated board access and approvals within an explicit delegation. |
| CEO | Institution-wide oversight and approvals within assigned authority. |
| General manager | Cross-branch operations, reports and approvals within assigned authority. |
| Branch manager | Assigned-branch operations, staff oversight and approvals within the assigned limit. |
| Credit committee | Review credit assessments and make recorded credit decisions within assigned authority. |
| Credit officer | Verify applications and prepare credit assessments for assigned branches. |
| Loan officer | Create and manage assigned-branch applications, documentation and collections. |
| Client manager | Manage assigned client relationships and permitted client information. |
| Accountant | Journals, reconciliation and financial reporting within assigned scope. |
| Auditor | Read-only access to explicitly assigned records, reports and audit history. |
| Teller | Assigned-branch deposits, withdrawals, repayments and till operations. |
| Support | Limited troubleshooting and assisted operations; sensitive data requires explicit authorization. |
| Client | Access only the client's own permitted self-service information and actions, if that channel is built. |

Viewing does not imply edit, export, approval or disbursement authority. Users
may hold multiple roles; their effective permissions and scope must be visible
and auditable. Confirm detailed permission-combination semantics before
implementation.

## Implementation status

The client list, detail and creation endpoints are temporarily denied to all
users by the `ClientAccessPending` policy. Authentication alone and a
caller-supplied institution ID are not authorization. Replace this temporary
denial only after persisted action grants and institution/branch scope checks
are enforced and tested at each endpoint. Client access is not yet implemented.

`backend/Access/BranchAccess.cs` contains an isolated grant-scope matcher with
unit tests. A permission and its scope must come from the same grant; the matcher
does not combine a permission from one grant with the branch of another.
The matcher is not connected to authenticated users, persisted grants or API
endpoints. It does not enforce access in the running application.

Local authentication, MFA enrollment and recovery, administrator provisioning,
users, roles, branch assignment, audit history and request-level enforcement
remain unimplemented. Do not use this foundation for real users or customer
data.
