# Regulatory Return and Policy Validation

**Date:** 2026-12-05
**Scope:** Re-search of the repository, owner decision records, product configuration, and chart of accounts for penalty rates, overpayment refundability, loan restructuring, and TCDC/BOT reporting templates and filing rules.
**Rule applied:** implement only what an approved source or approved configuration evidences. Where evidence is absent, record the gap and the exact evidence needed; do not invent a rate, field, or deadline.

---

## 1. Method

| Step | Action | Result |
|---|---|---|
| 1 | Searched `backend/`, `backend.tests/`, and migrations for penalty, overpayment, advance payment, and restructuring terms | Configuration fields exist; no penalty or overpayment computation path exists |
| 2 | Read `owner-decisions.md` in full | OD-001 to OD-008 recorded; no penalty, overpayment, restructuring, or return-format decision |
| 3 | Read `02_FINANCIAL_FORMULAS.md` sections on penalties, arrears, provisioning, rounding, unresolved items | Rates and rules explicitly recorded as unestablished |
| 4 | Read `03_REGULATORY_FORMS_REGISTER.md` and `source-register.md` | Forms marked `PARTIALLY VERIFIED`; templates and calendar unavailable |
| 5 | Queried the development chart of accounts read-only | Ledgers exist; selection is not approved for these flows |
| 6 | Searched `backend/Program.cs` for regulatory-return or filing endpoints | No regulatory-return generation or submission endpoint exists |

---

## 2. Penalties

### 2.1 What exists

| Item | Evidence |
|---|---|
| Product settings for arrears timing | `LoanProduct.GracePeriodBeforeArrear`, `LoanProduct.ExcludeHolidaysOnArrears` |
| Teller display flag | `PostPrincipalInterestPenaltySeparately` on `TellerInfo` and user views |
| Regulatory formula candidates | `02_FINANCIAL_FORMULAS.md` §Penalties lists possible bases (outstanding principal, overdue principal, overdue installment, unpaid interest, fixed, daily/periodic) but states the base, rate, frequency, waiver, and reversal treatment must come from approved policy |
| Implementation | **None.** No penalty accrual, posting, waiver, or reversal code was found. The repayment allocator rejects non-zero unsupported components rather than partially posting. |

### 2.2 What is missing

- Approved penalty rate(s).
- Penalty base and whether interest is charged on penalty.
- Accrual frequency and day-count.
- Waiver, capitalization, and reversal rules.
- Accounting treatment and the approved debit/credit ledgers.

### 2.3 Consequence

No penalty may be charged in the pilot. A product configured with a penalty amount would be rejected before posting rather than posted incorrectly. This is the intended fail-closed behavior, not a defect.

**Owner:** Finance and Product. **Severity:** Medium. **Closure:** a written approved penalty policy containing base, rate, frequency, waiver, reversal, and ledger codes, followed by implementation and tests for at least one full penalty lifecycle.

---

## 3. Overpayment and refundability

### 3.1 What exists

| Item | Evidence |
|---|---|
| Ledger | COA `2004 Overpayments`, group `2000` (Liability) |
| Product settings | `LoanProduct.AdvancePaymentStrategy`, `LoanProduct.AdvancePaymentsAdjustment` (default `Adjust Next Installment`) |
| Loan account settings | Same two fields copied from the product at account creation |
| Implementation | No overpayment credit, refund, or advance-adjustment posting path was found. Repayment allocation covers principal and interest; excess handling is not implemented. |

### 3.2 What is missing

- Whether an overpayment is refundable in cash, credited to savings, or held as an advance.
- Whether the member may choose, and who authorizes a refund.
- Whether interest is recalculated after an overpayment or advance adjustment.
- The approved ledgers for the overpayment liability, the refund, and the savings credit.
- The accounting treatment if an overpayment is later applied to a future installment.

### 3.3 Consequence

The `2004 Overpayments` ledger exists but is not wired to any approved rule, so no overpayment posting is enabled. The presence of a ledger is not approval to use it for an invented flow (OD-007).

**Owner:** Finance and Product. **Severity:** Medium. **Closure:** a written approved rule covering refundability, timing, authorization, recalculation, and ledger codes, then implementation and a test that an overpayment routes correctly and reverses cleanly.

---

## 4. Restructuring

### 4.1 What exists

| Item | Evidence |
|---|---|
| Ledger | COA `4103 LOAN RESTRUCTURING FEE`, group `4100` (Income) |
| Regulatory reference | `02_FINANCIAL_FORMULAS.md` notes GN 675 covers restructuring and write-off as a topic; `02` lists restructuring among unresolved items |
| Implementation | No restructuring operation, schedule revision, fee assessment, or regulatory classification change was found. |

### 4.2 What is missing

- Eligibility criteria and required approvals.
- Whether a restructuring fee applies, its amount, and its ledger.
- Schedule revision method (extend term, reduce installment, capitalize arrears) and versioning.
- Effect on delinquency, non-accrual status, provisioning, and regulatory classification.
- Disclosure, agreement, and credit-information consequences.

### 4.3 Consequence

Restructuring is not available. Loans can be rescheduled only through the supported repayment and adjustment paths, not through a restructuring product operation.

**Owner:** Finance, Product, and Compliance. **Severity:** Medium. **Closure:** approved restructuring policy with criteria, fee, schedule method, classification impact, and accounting entries; then implementation with a versioned schedule and tests for classification and provisioning effects.

---

## 5. TCDC and BOT returns

### 5.1 What is verified

| Form / requirement | Source | Status |
|---|---|---|
| Periodic reports under GN 675 | GN 675 reg. 67 — format and frequency prescribed by BOT or delegated authority | `PARTIALLY VERIFIED` |
| Annual audited accounts | GN 675 reg. 52 — due within four months of financial year-end | `PARTIALLY VERIFIED` |
| Credit information submission | GN 675 reg. 83 — monthly for existing and new facilities | `PARTIALLY VERIFIED` |
| TCDC off-site forms, Appendix 6 | TCDC SACCOS Supervision Handbook, 2nd ed., November 2024 — income statement, balance sheet, market-conduct indicators, prudential indicators; filed monthly or quarterly as TCDC specifies | `PARTIALLY VERIFIED`; handbook PDF returned 404 in this pass |
| TCDC periodic report summary | TCDC SACCOS Annual Performance Report 2025, Appendix C, Table 61, p. 110 — identity, category, core capital, assets, savings, deposits, liabilities, borrowings, loan portfolio | `PARTIALLY VERIFIED` |
| Historical off-site timing | TCDC SACCOS Off-site Supervision Manual, July 2017 — monthly by the 15th, quarterly by the 30th after quarter-end | `UNKNOWN` for current applicability; historical only |

### 5.2 What is not available

| Missing item | Why it blocks a return |
|---|---|
| Official current Appendix 6 template files | File layout, line items, subtotals, and validation rules cannot be reproduced without the actual form |
| Template version and effective date | A return must cite the version it was prepared against |
| Per-form filing frequency and deadline | "Monthly or quarterly as specified" is not a calendar |
| Submission channel and file format | Determines generation, signing, and transmission |
| Field dictionary and definitions | Prevents ambiguous mapping of, for example, "core capital" or "total savings" |
| TCDC annual questionnaire full field list | Only a partial field summary was extracted |

### 5.3 Current system capability

| Capability | State |
|---|---|
| Balance sheet, income statement, portfolio and prudential indicators as internal reports | Present in reporting code and dashboard reports |
| Regulatory-return generation endpoint | **Not present** |
| Return template storage | **Not present** |
| Filing calendar or deadline tracking | **Not present** |
| Submitted-return audit record | **Not present** |
| Credit-information export in a prescribed bureau format | **Not present** |

### 5.4 Consequence

The system can produce the internal figures a return needs, but it cannot produce a regulator-accepted return, because the accepted form itself is not available. Building a template from secondary descriptions would risk filing figures in the wrong fields, which is worse than filing manually.

**Owner:** Compliance. **Severity:** High for regulatory filing. **Closure:** obtain the current official Appendix 6 forms, the annual questionnaire, the filing calendar and channel, and a field dictionary with definitions and validation rules; then map each line to a captured reporting query and add generation plus an audit record of each filed return.

---

## 6. Evidence summary table

| Policy area | Ledger evidence | Approved rate/rule evidence | Implementation | Decision |
|---|---|---|---|---|
| Penalties | None dedicated in COA | **None located** | None | Not implemented; fail closed |
| Overpayment | `2004 Overpayments` | **None located** | None | Ledger reserved; no flow enabled |
| Restructuring | `4103 LOAN RESTRUCTURING FEE` | **None located** | None | Not implemented |
| Interest accrual ledgers | `1505`, `4001`–`4005` | Selection per transaction only (OD-006); no automatic default | Manual path only | Manual path allowed; automatic blocked (see `ACCRUAL_POSTING_ACCEPTANCE.md`) |
| TCDC returns | Not applicable | Partial sources only | Internal reports only | Template generation blocked |

---

## 7. Verdict

Regulatory and policy-dependent features were **re-searched rather than assumed**. The result is unambiguous: ledgers and configuration fields exist, but the approved rates, rules, templates, and calendars do not. Nothing was invented, and every affected flow fails closed or is absent, which is the correct disposition under OD-002, OD-003, OD-006, and OD-007. Closing these items requires business and compliance input, not more code search.
