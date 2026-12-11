# Issue register

Issues discovered during replication are tracked here.

## Resolved

- Loan financial rules were previously recorded as undefined. They are defined in the
  source system (`settings/loan-applications.logic.ts`, `Loan` and `LoanSchedule` in
  `packages/db/prisma/schema.prisma`, interest methods, minor units). Port them with
  their source tests instead of inventing rules.

## Open

- SMTP password is provided through an environment variable, not source control.
- Machine-boot availability of the PostgreSQL scheduled task is not verified.
- MSP regulatory code lists and return layouts are seeded synthetically in the source
  and need confirmation from the published taxonomy.
- Production SMS provider and sender ID are not configured.
- Dashboard loan, savings, shares and portfolio metrics stay unavailable until the
  loans, savings and transactions phases are implemented.
