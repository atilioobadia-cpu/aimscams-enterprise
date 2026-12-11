# Source database mapping

Source of truth: `C:\Users\atili\aimscams-source\packages\db\prisma\schema.prisma`.
Field counts are shown to size the porting work, not as an implementation detail.

| # | Source model | Fields | Enterprise entity | Status |
|---|---|---|---|---|
| 1 | AppMeta | 4 | - | NOT_STARTED |
| 2 | Organisation | 42 | - | NOT_STARTED |
| 3 | Branch | 30 | - | NOT_STARTED |
| 4 | BranchHour | 7 | - | NOT_STARTED |
| 5 | User | 26 | `StaffUser` (Identity) | PARTIAL: identity only, no profile, branch or role link |
| 6 | Role | 11 | `IdentityRole`, `RoleAccessGrant` | PARTIAL |
| 7 | Permission | 5 | Grant permission strings | PARTIAL: no catalogue table |
| 8 | RolePermission | 4 | `RoleAccessGrant` | PARTIAL |
| 9 | UserRole | 5 | Identity user roles | PARTIAL |
| 10 | Session | 12 | `StaffSession` | Implemented |
| 11 | MfaSecret | 7 | - | NOT_STARTED (OTP challenges exist, no TOTP) |
| 12 | MfaChallenge | 9 | `EmailChallenge` | Implemented differently: email OTP instead of TOTP |
| 13 | PasswordResetToken | 9 | `PasswordResetGrant` | Implemented |
| 14 | LoginAttempt | 11 | `AccountSecurityState` | Implemented differently: aggregated counters |
| 15 | AuditEvent | 17 | `AuditEvent` | Implemented |
| 16 | LoanProduct | 32 | - | NOT_STARTED |
| 17 | SavingsProduct | 20 | - | NOT_STARTED |
| 18 | InterestRate | 12 | - | NOT_STARTED |
| 19 | FeePenalty | 16 | - | NOT_STARTED |
| 20 | ProvisioningRule | 13 | - | NOT_STARTED |
| 21 | AutoDebitRule | 15 | - | NOT_STARTED |
| 22 | MembershipPolicy | 18 | - | NOT_STARTED |
| 23 | CreditProductPolicy | 10 | - | NOT_STARTED |
| 24 | Holiday | 9 | - | NOT_STARTED |
| 25 | Client | 29 | `Client` | PARTIAL: 18 fields, missing group, KYC documents, profile |
| 26 | SavingsAccount | 16 | - | NOT_STARTED |
| 27 | LoanApplication | 51 | - | NOT_STARTED |
| 28 | LoanApplicationDocument | 12 | - | NOT_STARTED |
| 29 | ClientKycDocument | 14 | - | NOT_STARTED |
| 30 | Loan | 29 | `Loan` | PARTIAL: id, institution, client, product, status, principal, dates |
| 31 | LoanSchedule | 16 | - | NOT_STARTED |
| 32 | TillSession | 16 | - | NOT_STARTED |
| 33 | Transaction | 33 | - | NOT_STARTED |
| 34 | Request | 17 | - | NOT_STARTED |
| 35 | AssetType | 16 | - | NOT_STARTED |
| 36 | FixedAsset | 34 | - | NOT_STARTED |
| 37 | ImportBatch | 17 | - | NOT_STARTED |
| 38 | MessageTemplate | 12 | - | NOT_STARTED |
| 39 | MessageLog | 16 | - | NOT_STARTED |

## Enumerations observed

- `ClientType`: INDIVIDUAL, GROUP.
- `ClientStatus`: ACTIVE, INACTIVE, PENDING.
- `KycStatus`: PENDING, APPROVED, REJECTED.
- `LoanStatus`: DRAFT, SUBMITTED, IN_REVIEW, APPROVED, DISBURSED, ACTIVE, DELINQUENT,
  NPA, RESCHEDULED, CLOSED.
- `LoanApplicationStatus`: DRAFT, SUBMITTED, APPROVED, REJECTED, CANCELLED.
- `LoanTenurePeriod`: DAYS, WEEKS, MONTHS.
- `LoanInterestMethod`: REDUCING_BALANCE_EQUAL_INSTALLMENT,
  REDUCING_BALANCE_EQUAL_PRINCIPAL, FLAT_RATE.
- `PaymentDestination`: BANK, MNO, CASH.

Enterprise must extend this table before implementing each phase, and record any
intentional divergence with its reason.
