# A-01 — Password reset

Acceptance run: 2026-11-18. Branch: `feature/staff-access`. Audited tree:
`b5c774e542796c011a29f201b66752be71f70d19` plus the tested acceptance fixes.

## Status matrix

| Status | Result | Evidence |
|---|---|---|
| SOURCE VERIFIED | Partial — live UI and mailbox observation only | Existing authenticated Wakandi browser session, 2026-11-18. Reset form defaults to phone number with `+255` and exposes "Using Email"; the email path shows "Enter your registered email address", hides the phone input and exposes "Using Phone Number". The observed message came from `donotreply@mfsl.co.tz`, subject `CAMS sign-in code`, with a six-digit code and five-minute expiry. No code value was stored or reproduced. |
| IMPLEMENTED | Yes | `backend/Access/PasswordResetService.cs:34-171`; `backend/Program.cs:1260-1310` maps anonymous `/start`, `/verify` and `/complete`. Expiry, attempt lockout, single-use grants, password validation and active-session revocation are implemented. |
| AUTOMATED TESTED | Yes, synthetic | `tests/password-reset-flow.spec.ts:4-61`, `:63-107`; `backend.tests/PasswordResetFlowTests.cs:12-74`, `:76-126`; `backend.tests/SecurityRegressionTests.cs` covers deterministic OTP expiry and grant concurrency. Frontend suite: 116/116; backend Release suite: 114/114 in `audit-final-playwright.log` and `audit-constraints-backend-tests-release.log`. |
| BROWSER VERIFIED | Yes, synthetic UI only | Playwright desktop and 320px runs drive the six-box OTP UI, confirmation, success state, redirect and first sign-in. No live delivery or live endpoint was exercised. |
| VISUALLY REVIEWED | No | Screenshots were captured and technically checked, but no vision-capable reviewer inspected them. See `VISUAL_ACCEPTANCE_REGISTER.md`. |
| BUSINESS APPROVED | No | No owner decision reconciling the observed live phone/email reset paths with the Enterprise email-OTP flow. |
| PRODUCTION CONFIGURATION VERIFIED | No | SMTP host confirmation, credentials and live delivery are unresolved. See `BLOCKERS_AND_DECISIONS.md` B-003, B-006, Q-006. |

## Verified facts

- Enterprise reset endpoints are anonymous only for the three reset steps; every
  other application endpoint uses the MFA-assured fallback policy.
- `PasswordResetService` returns 429 on start throttling, 503 on delivery
  failure, 423 on verify/complete lockout, 401 for a rejected verification and
  400 for a rejected completion.
- A rejected weak password does not consume the reset grant
  (`A_rejected_password_does_not_burn_the_reset_grant`).
- Completion updates the Identity security stamp and revokes active sessions
  (`PasswordResetService.cs:159-166`).
- OTP verification now uses an injected `TimeProvider`; email copy states five
  minutes, matching `EmailChallenge.cs`.
- `PasswordResetGrant.Version` is an EF concurrency token and a stale concurrent
  completion returns failure rather than reporting success.
- No OTP, password, session cookie or token value is reproduced in this report
  or the preserved logs.

## Source observations that are not acceptance

The live mailbox observation proves sender, subject, digit count and stated
expiry only. It does not prove token generation, hashing, reuse prevention,
endpoint status codes, session invalidation or audit events. Those remain local
implementation facts, not source-verified facts.

## Remaining dependencies

1. Authorised live network capture of all three reset endpoints, including 429,
   503, 423 and invalid-code paths.
2. Authorised live proof that an old session is revoked and a new password signs
   in.
3. Owner decision on the live phone/email reset mapping versus Enterprise email
   OTP.
4. Production SMTP confirmation and a safe delivery test.

## Determination

**Not accepted.** Local implementation and synthetic tests pass; live and
production verification do not exist.
