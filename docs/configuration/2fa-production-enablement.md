# 2FA Production Enablement

AIMSCAMS Enterprise already ships a complete email-OTP (2FA) sign-in flow. In
Development the `SkipSignInOtp` bypass is enabled so developers are not blocked by
OTP delivery. In production the bypass is guarded: startup throws if
`Authentication:SkipSignInOtp=true` outside Development.

This document describes the production configuration required to enable 2FA.

## Required configuration

Set these values in `backend/appsettings.Production.json` (or via environment
variables / secret store) before deploying:

| Key | Required value | Notes |
|-----|----------------|-------|
| `Authentication:SkipSignInOtp` | `false` | Must be false outside Development; startup throws otherwise. |
| `EmailChallenge:VerifierKey` | base64, >=32 bytes, not all zero | HMAC key for OTP challenge hashing. Must be stable across restarts or all outstanding challenges become invalid. |
| `EmailChallenge:AllowDevelopmentFallback` | `false` (or omitted) | Only true in Development; never in production. |
| `Email:SmtpHost` | production SMTP host | |
| `Email:SmtpPort` | 587 (or provider port) | |
| `Email:Sender` | production sender address | |
| `Email:Username` | SMTP username | |
| `Email:Password` | SMTP password | Store in secret store, not in committed config. |

Environment-variable overrides use the `__` separator, e.g.
`Authentication__SkipSignInOtp=false`, `EmailChallenge__VerifierKey=...`.

## Generating a VerifierKey

The key must be at least 32 bytes, base64-encoded, and not all zeros. Generate one
with PowerShell:

```powershell
$bytes = [System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
[Convert]::ToBase64String($bytes)
```

Or with openssl:

```bash
openssl rand -base64 32
```

Store the resulting value in the production secret store (not in git). Rotate only
during a maintenance window: rotation invalidates all in-flight OTP challenges.

## Verification checklist

1. Deploy with `SkipSignInOtp=false` and a valid `VerifierKey`.
2. Confirm startup succeeds (no `InvalidOperationException` about verifier key).
3. Sign in with a staff account; confirm an OTP email is delivered.
4. Enter the OTP; confirm session is issued with `mfaAssured=true`.
5. Confirm `/api/auth/verify-otp` rejects an incorrect code and locks after 5
   attempts.
6. Confirm a reset-password challenge cannot be used to authenticate sign-in
   (covered by `OtpVerificationEndpointTests`).

## What is already implemented

- Email OTP challenge issuance with per-account rate limits (`EmailChallengeIssuer`).
- Single-use, purpose-bound, 5-attempt-capped verification (`EmailChallengeVerifier`,
  `OtpVerificationService`).
- Persistent account-level lockout (`AccountSecurityService`).
- `SkipSignInOtp` production guard in `Program.cs`.
- Ephemeral dev fallback key when `AllowDevelopmentFallback=true` in Development.
- Tests: `OtpVerificationEndpointTests`, `EmailChallengeTests`, `EmailSenderRegistrationTests`.

## Outstanding (owner action required)

- Provide production SMTP host/credentials (A-05 notification readiness).
- Decide whether SMS OTP is required (no SMS provider exists today).
- Store `EmailChallenge:VerifierKey` and SMTP password in the production secret
  store.