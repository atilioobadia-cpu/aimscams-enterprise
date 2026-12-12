# Authentication execution checklist

- Repository and existing changes: preserved. New work committed in slices.
- Enterprise database connection and readiness: verified. `/health/ready` returns 200
  against `aimscams_enterprise_dev` on `127.0.0.1:55440` using `enterprise_dev_app`.
- Migrations: applied through `20261116151357_AuthSecuritySessions`. Schema verified.
- Persistent independent counters and escalating lockout: implemented with
  `AccountSecurityState` and `AccountSecurityService`; 5-minute initial lockout,
  6/9/12/15-minute and +3-minute escalation persisted in PostgreSQL.
- Email OTP and password recovery: implemented. Sign-in, resend, password-reset
  start/verify/complete endpoints added. OTP purpose separation retained.
- Server-enforced inactivity and reauthentication: implemented with `StaffSession`,
  idle middleware, 3-minute lock, 10-minute reauthentication, one-attempt unlock.
- Authentication frontend: login, OTP, forgot password, reset verification and
  new password screens connected to backend endpoints.
- Backend and security tests: 64 tests pass in Release configuration.
- Frontend tests: 36 Playwright tests pass; lint and build pass.
- SMTP delivery: blocked. `Email:Password` is not configured locally, so OTP email
  delivery returns 503. Exact action: provide the SMTP password for
  `donotreply@mfsl.co.tz` via `Email__Password` (outside source control).
- Database automatic startup: scheduled task `AIMSCAMS Enterprise PostgreSQL` exists;
  machine-boot availability not verified.
- Browser end-to-end OTP verification: blocked by SMTP configuration.
