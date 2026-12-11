# A-05 — Notification readiness

Acceptance run: 2026-11-18. Branch: `feature/staff-access`. Audited tree:
`b5c774e542796c011a29f201b66752be71f70d19` plus the tested acceptance fixes.

## Status matrix

| Status | Result | Evidence |
|---|---|---|
| SOURCE VERIFIED | Partial — email mailbox observation only | Live reset message observed from `donotreply@mfsl.co.tz`, subject `CAMS sign-in code`, six-digit code with a stated five-minute expiry. The live reset form supports phone-number and email OTP paths. No SMS message, provider or sender ID was observed. No OTP value was stored or reproduced. |
| IMPLEMENTED | Email only | `backend/Program.cs:113` registers `SmtpEmailSender` as `IEmailSender`. `backend/Messaging/SmtpEmailSender.cs:13-23` fails closed when host, port, sender, username or password is missing and uses StartTLS. No SMS abstraction or provider was added because none exists. |
| AUTOMATED TESTED | Yes, synthetic/fake transport | `backend.tests/EmailSenderRegistrationTests.cs:10-17` verifies DI registration; `:19-43` verifies a credential-free fake sender receives recipient, subject and body unchanged. `backend.tests/PasswordResetFlowTests.cs` uses a capture-only sender. No real SMTP connection is made in tests. |
| BROWSER VERIFIED | No delivery verification | Browser tests cover reset UI state only. No real email or SMS delivery was observed. |
| VISUALLY REVIEWED | No | No notification artifact was visually reviewed. |
| BUSINESS APPROVED | No | No owner confirmation of production SMTP host/credentials, SMS provider or sender ID. |
| PRODUCTION CONFIGURATION VERIFIED | No | `Email:Password` is absent from both appsettings files; the committed host conflicts with unresolved blocker B-003/Q-006. No production delivery test exists. |

## Verified facts

- `backend/appsettings.json:9-14` configures host `server169.web-hosting.com`,
  port 587, sender `donotreply@mfsl.co.tz` and the same username.
- `backend/appsettings.Development.json` has no Email section, so there is no
  in-repo development SMTP credential.
- `SmtpEmailSender` validates the recipient, sender, subject and body and
  rejects CRLF header injection in the subject.
- `npm audit` found 0 vulnerabilities; `dotnet list package --vulnerable
  --include-transitive` reported no vulnerable NuGet packages. Logs are in
  `evidence/acceptance-2026-11-18/logs/`.
- A tracked-text secret-pattern scan found 0 inline credential findings. No
  password, OTP, cookie or token value appears in the docs or logs.

## Why SMS is not implemented

No provider, sender ID, credentials or source delivery evidence was supplied.
Adding an invented provider would be a false implementation. Q-002 remains open.

## Remaining dependencies

1. Owner confirmation of the production SMTP host and port.
2. Credentials supplied through an external secret store, never Git.
3. A safe live delivery test to an authorised mailbox.
4. Approved SMS provider, sender ID and credentials if SMS is required.
5. Deployment authorization.

## Determination

**Not accepted for production.** Email implementation and fake-transport tests
pass, but production configuration and real delivery are unverified. SMS is
externally blocked.
