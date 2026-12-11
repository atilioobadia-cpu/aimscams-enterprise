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
to development. `backend.integration` is configured to exercise PostgreSQL
authorization using a temporary synthetic login in a disposable GitHub Actions
database, alongside unauthorized access, rollback, concurrency and migration
checks. The CI-only pseudo-terminal probe for the interactive command and
narrower synthetic operator grants passed in GitHub Actions run 43606160263.
The test does not cover an
operating-system process interruption, a real operator login, or production
permissions.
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

The backend registers an SMTP sender configured for the supplied Namecheap
hosting server and requires STARTTLS and authentication. The password is not
stored in the repository; configure `Email:Password` through the deployment's
secret mechanism. No endpoint calls the sender yet, and actual delivery has not
been verified. Local tests cover configuration rejection and refusal to
authenticate to a server that does not support STARTTLS.

An email challenge model and migration now exist. The model creates random
six-digit codes and stores an HMAC verifier, with five-minute expiry, five
attempts, single-use state and an optimistic concurrency token. The caller must
persist every attempt and treat a concurrency conflict as a failure. The key
must be generated securely and stored outside the database. These components
are not connected to an endpoint or SMTP; per-account issuance limits, session
revocation, cleanup and audit are still required. The migration's rollback
deletes all challenge records. PostgreSQL integration coverage is configured
for the disposable CI database; it has not yet been verified in this change.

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

The user has selected email-delivered one-time codes for staff sign-in,
superseding the earlier authenticator-app enrollment direction. After password
verification, issue a short-lived server-side pre-authentication challenge,
not an application session. Deliver an expiring, single-use verification code
to the registered email. Only issue a fully authenticated session after the
code is verified. Protect the email channel and make its dependency on mailbox
security explicit; email is not phishing-resistant.

Do not map the framework's complete default Identity API: its public registration,
MFA management and authentication routes are not automatically compatible with
these requirements. Explicitly expose only reviewed endpoints. Default-deny all
application APIs; health checks are explicitly anonymous and contain no user
data. No bearer token, alternate sign-in or API credential flow may create an
application identity without the same MFA assurance.

An alternative is a separate external identity provider. It adds deployment and
provider dependencies and conflicts with the decision to defer SSO, so it is not
the initial approach. Use established framework cryptography and a reviewed
email provider; do not invent cryptographic primitives.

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
- Email verification codes: cryptographically random, short-lived, single-use
  and bound to the account and intended challenge. Store a keyed verifier
  separately from the delivery payload; protect the key outside the database.
  Limit guessing, atomically consume a valid code and invalidate it when a new
  code replaces it. Protect any delivery payload until sent and never log codes.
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
  bypass. Define key protection, session revocation, email verification and recovery
  before enabling them.
- Use the framework password hasher and configurable password policy. Protect
  cookies with HttpOnly, Secure and appropriate SameSite settings, HTTPS and
  explicit CSRF protection. Rotate session identifiers after authentication.
- Apply account and source rate limits to password, email-code, recovery
  and reset attempts, including distributed enforcement across instances.
  Account lockout must not allow MFA bypass and must be observable and recoverable.
- Audit login attempts, email verification success and failure, MFA verification
  failure, recovery-code use, and administrative resets. Avoid logging secrets,
  reset codes, complete request bodies or sensitive identity-verification details.

## Password recovery

Ordinary staff request a reset, verify a single-use email code, and enter and
confirm a new password. Return a generic response whether or not the account
exists. Rate-limit requests and verification; expire and atomically consume
codes. Resetting the password revokes sessions and is audited.

For an administrator, a different authorized administrator or designated
Management officer verifies identity through an existing trusted channel before
the email reset code is sent. For the sole administrator, an authorized server
operator initiates recovery after Management verifies the request. Require an
audit record of the verification and approval, revoke existing sessions, and
send a separate notification without secrets. The administrator signs in again
with password and email verification code.

An unused recovery code may instead satisfy the second factor once, and must be
atomically consumed and audited. Recovery codes do not authorize administrative
reset or silently change the registered email.

Administrator-assisted MFA reset is distinct from password recovery and remains
disabled. An actual email delivery service, its credentials, production key
management and detailed verification evidence process are not configured.

## Delivery slices

1. Document the approved email MFA and recovery approach and identify
   remaining operational decisions.
2. Add isolated identity persistence, migrations and one-time administrator
   provisioning, with abuse and concurrent-provisioning tests.
3. Connect password and mandatory MFA sign-in to the UI, with protected sessions,
   logout, email verification and recovery, then verify the complete flow in a browser.
4. Add authorized and audited user, role and branch-grant management. Enforce
   branch and institution boundaries on the server.
5. Test denied access, cross-institution and cross-branch requests, revocation,
   MFA failure and recovery, and audit records. Verify the UI against the
   reference in `ui-direction.md` and test both Windows and native Ubuntu.

## Decisions needed before enabling sign-in

Email-code MFA and the administrator password-recovery workflow are approved
in principle. The email service, detailed verification evidence process,
permission-combination semantics and exact management permissions remain open.
These are not implemented policies.

## Verification plan

Use isolated synthetic users and PostgreSQL integration tests. Cover missing,
invalid, expired and reused challenges; cross-user and cross-institution
requests; concurrent recovery-code consumption and initial administrator
provisioning; rollback when audit or outbox writes fail; reset revocation of
existing sessions and codes; throttling; and denial of every protected route
without full MFA. Verify no alternate endpoint grants a password-only session.
Browser tests must exercise real sign-in, email verification, recovery and rejection
against the isolated backend and capture the actual UI. Test key persistence and
the native Ubuntu deployment path before claiming readiness.

## Documentation reference

Microsoft's [Identity API documentation](https://learn.microsoft.com/aspnet/core/security/authentication/identity-api-authorization)
does not by itself establish this project's email-code, provisioning and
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

The destructive PostgreSQL integration executable is restricted to GitHub
Actions and expects `CAMS_TEST_ADMIN` and `CAMS_TEST_RESTRICTED` connections to
the disposable `aimscams_enterprise_test` service. It creates a synthetic login
and schema and performs rollback and role cleanup. The environment check
prevents accidental local execution; it is not a substitute for isolating the
CI database or protecting its credentials. Do not override it to target the
retained local databases.
