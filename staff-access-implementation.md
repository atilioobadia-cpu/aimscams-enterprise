# Staff access implementation

## Current state

The enterprise backend exposes health checks only. An initial Identity model and
migration have been generated. The migration was exercised up, down and up
again in an isolated schema on the enterprise test database, not the development
or original database. The sign-in page is disabled, and the existing
branch grant matcher is not connected to users or requests. No authentication
or access control is ready for use with real data.

The Identity model includes a nonempty institution identifier, a disabled flag,
framework lockout fields, role assignments and a unique normalized username.
An initial operator command and bootstrap record now exist and are restricted
to development. `backend.integration` exercises PostgreSQL authorization with a
synthetic non-login operator role, rejected unauthorized access, weak-password
and forced-audit-failure rollback, database-connection interruption, concurrent
provisioning, audit persistence and the bootstrap migration down and up. It does
not test an actual terminal session, operating-system process interruption, a
real operator login, or production permissions.
The `aimscams_bootstrap_operator` no-login role exists on the isolated enterprise
cluster, but no real operator has been granted membership. The command must not
be used with real data or considered production-ready.
No account-state enforcement exists yet. Identity's
default token store must not be used for MFA secrets or recovery codes without
meeting this document's encryption and hashing requirements.
The initial migration's rollback drops the Identity tables and destroys their
contents; do not run it against any database containing data without explicit
authorization and a verified recovery plan.

The backend configures cookie authentication and default and fallback policies
requiring an authenticated primary identity with an `amr=mfa` claim on that
same identity. A post-authorization
boundary also rejects authenticated principals without that claim for non-anonymous
endpoints, including endpoints using explicit policies or alternative schemes.
Only health checks are explicitly anonymous. No application endpoint issues a
cookie or verifies MFA. Future sign-in must issue the claim only after successful
MFA; anonymous endpoints, any custom authentication scheme and scoped permissions
still require security review and integration tests.

## Authentication architecture

Use ASP.NET Core Identity with PostgreSQL-backed persistence and server-managed
authentication cookies, subject to implementation and security verification.
Keep public registration disabled. Use the existing React frontend for sign-in,
MFA and staff administration. The API, not the UI, must enforce every
permission and institution and branch restriction.

The first administrator is provisioned by an authorized server operator using a
one-time command, without a default password. The initial administrator receives
only explicitly approved administrative permissions; customer and financial
access is not implicit. Do not expose a full application session before
mandatory MFA has been enrolled and verified.

Use distinct, short-lived, server-side pre-authentication challenges for
password-verified enrollment and MFA verification. They are not application
sessions and may call only their intended authentication endpoints. Successful
enrollment requires proof of a TOTP from the newly enrolled authenticator.
Only then issue a new, fully authenticated session. Existing users must present
a valid TOTP or unused recovery code before receiving such a session.

Do not map the framework's complete default Identity API: its public registration,
MFA management and authentication routes are not automatically compatible with
these requirements. Explicitly expose only reviewed endpoints. Default-deny all
application APIs; health checks are explicitly anonymous and contain no user
data. No bearer token, alternate sign-in or API credential flow may create an
application identity without the same MFA assurance.

An alternative is a separate external identity provider. It adds deployment and
provider dependencies and conflicts with the decision to defer SSO, so it is not
the initial approach. Do not implement password or MFA cryptography from scratch.

## Database design

The following is the target design; the initial migration does not yet cover
all of it:

- Identity users: institution membership, normalized unique login, password hash,
  account status and authentication security version. Persist framework-managed
  identity attributes as required. Roles and institution-scoped role assignments
  are separate from scoped permission grants; never infer financial privileges
  from the administrator role.
- Branches and grants: each grant identifies its institution, permission and
  either an authorized branch belonging to that institution or an explicitly
  institution-wide scope. Apply foreign keys and database constraints. Exact
  permission-combination policy remains subject to approval.
- Authenticator credentials: per-user encrypted TOTP secret and enrollment
  status. Protect encryption keys outside the database, persist and restrict
  the key ring across restarts and instances, and define backup and rotation
  before deployment. A pending secret cannot authorize a normal session.
- Recovery codes: independent cryptographically random, high-entropy codes,
  shown once. Store only individual, salted secure hashes, never plaintext or
  reversible ciphertext. Redeem and mark used atomically; concurrent requests
  cannot both succeed. Reissue invalidates the previous set.
- Pre-authentication challenges and sessions: store only hashes of random
  bearer identifiers with expiry, purpose, user and security version. Sessions
  are revocable server-side; every protected request checks revocation and the
  current account security version. Apply database indexes and cleanup policies.
- Security audit events: actor where known, affected user where known, action,
  outcome, UTC timestamp and suitable non-secret context. Reset events require
  administrator, target, verification evidence reference and nonempty reason.
  Restrict reading and modification, and define retention before production.
- Notification outbox: store reset notification intent in the same transaction
  as the reset and audit event; deliver asynchronously using an approved
  channel, with retries and delivery status. Never put credentials or recovery
  codes in messages. No production reset is complete operationally until
  notification delivery and failure handling are in place.

Migrations target only the isolated enterprise database and are reviewed before
application. Use a separate migration owner and least-privilege runtime role.

## Security controls

- Create accounts only through authorized, audited operations; isolate all
  development and test data from the original system.
- Scope each permission to its institution and assigned branch or an explicit
  institution-wide grant. Deny access when the scope or permission is missing.
- Enforce administrative permissions independently of financial-data access.
- Protect sessions and state-changing requests against theft, fixation and CSRF;
  restrict authentication endpoints against guessing and enumeration.
- Audit security and access changes without logging passwords, MFA secrets,
  session tokens or recovery codes.
- Keep incomplete access features inaccessible rather than providing an MFA
  bypass. Define key protection, session revocation, enrollment and recovery
  before enabling them.
- Use the framework password hasher and configurable password policy. Protect
  cookies with HttpOnly, Secure and appropriate SameSite settings, HTTPS and
  explicit CSRF protection. Rotate session identifiers after authentication.
- Apply account and source rate limits to password, TOTP, recovery, enrollment
  and reset attempts, including distributed enforcement across instances.
  Account lockout must not allow MFA bypass and must be observable and recoverable.
- Audit login attempts, enrollment success and failure, MFA verification
  failure, recovery-code use, and administrative resets. Avoid logging secrets,
  reset codes, complete request bodies or sensitive identity-verification details.

## Recovery and administrative reset

1. A user with an approved, scoped MFA-reset permission, a current full MFA
   session and recent step-up authentication verifies the affected user's
   identity through the organization's approved process. Self-reset through
   this administrative path is not allowed.
2. The administrator submits the affected user, a nonempty reason and a
   reference to the verification performed. The server checks authorization,
   institution scope and input; a UI assertion alone is insufficient.
3. In one transaction, revoke the authenticator credential, all outstanding
   recovery codes, pre-authentication challenges and active sessions; increment
   the account security version; require fresh enrollment; record the mandatory
   audit event; and enqueue a notification. On failure, roll back the reset.
4. Deliver the notification through the approved channel, without credentials.
   Until enrolled again, the user can access only the restricted enrollment
   flow after password verification. Do not issue a full session.

An unused recovery code may instead satisfy the second factor once, and must be
atomically consumed and audited. Recovery codes do not authorize administrative
reset or silently enroll a new device.

Identity-verification procedures, notification channel and exact administrator
permission are operational choices still requiring approval; do not simulate
them in production or silently bypass them.

## Delivery slices

1. Document the approved MFA enrollment and recovery approach and identify
   remaining operational decisions.
2. Add isolated identity persistence, migrations and one-time administrator
   provisioning, with abuse and concurrent-provisioning tests.
3. Connect password and mandatory MFA sign-in to the UI, with protected sessions,
   logout, enrollment and recovery, then verify the complete flow in a browser.
4. Add authorized and audited user, role and branch-grant management. Enforce
   branch and institution boundaries on the server.
5. Test denied access, cross-institution and cross-branch requests, revocation,
   MFA failure and recovery, and audit records. Verify the UI against the
   reference in `ui-direction.md` and test both Windows and native Ubuntu.

## Decisions needed before enabling sign-in

TOTP enrollment, single-use hashed recovery codes and administrator-assisted
reset are approved in principle. The identity-verification process, notification
channel, permission-combination semantics and exact management permissions
remain open. These are not implemented policies.

## Verification plan

Use isolated synthetic users and PostgreSQL integration tests. Cover missing,
invalid, expired and reused challenges; cross-user and cross-institution
requests; concurrent recovery-code consumption and initial administrator
provisioning; rollback when audit or outbox writes fail; reset revocation of
existing sessions and codes; throttling; and denial of every protected route
without full MFA. Verify no alternate endpoint grants a password-only session.
Browser tests must exercise real sign-in, enrollment, recovery and rejection
against the isolated backend and capture the actual UI. Test key persistence and
the native Ubuntu deployment path before claiming readiness.

## Documentation reference

Microsoft's [Identity API documentation](https://learn.microsoft.com/aspnet/core/security/authentication/identity-api-authorization)
describes authenticator-app two-factor setup. Its standard endpoints do not by
themselves establish this project's mandatory-enrollment, provisioning and
authorization policies.

## Bootstrap verification and operations

The operator role is a PostgreSQL `NOLOGIN` group, not a credential or an
authorization based on terminal detection. A database administrator must
explicitly authorize a dedicated operator identity and grant only the
database privileges needed for provisioning. Runtime application identities
must not be members. No real operator identity or privilege grants are
configured yet; evaluate and approve those grants before any production use.
The command requires an interactive terminal to avoid passing the password in
arguments, and the password must never be entered into shell history.

To run the PostgreSQL integration executable, set `CAMS_TEST_ADMIN` and
`CAMS_TEST_RESTRICTED` outside source control to local connections targeting
`aimscams_enterprise_test`, then run
`dotnet run --project backend.integration/BootstrapIntegration.csproj`. The
first connection needs privileges to create a synthetic schema and no-login
test role; the second must not belong to the bootstrap role. The executable
creates a uniquely named synthetic schema and retains it for inspection.
It removes its synthetic role after a successful run; an interrupted or failed
run may leave a no-login role for a database administrator to review.
The command checks the database name and loopback host, but operators must
independently confirm the server is the isolated test instance.
