# System Audit Findings (Dev Environment)

Date: 2026-12-28
Environment: Windows dev (API 127.0.0.1:5042, Vite 127.0.0.1:5173, DB aimscams_enterprise_dev)

## Completed checks
- Dev server started successfully after stopping the default postgresql-x64-17 service.
- Login succeeded with atilioobadia@gmail.com.
- Dashboard loads with 5 members, 0 outstanding principal.
- Clients list loads with 5 clients, all KYC verified.
- Savings list loads with 4 accounts.
- Teller transaction category selection works.
- Accounting reports hub loads with 18 report links.

## Findings
1. **Disburse loan blocked by permission.** On /account/loan, opening an approved loan (LN-2D98EF84) and clicking "Disburse loan" shows "You do not have access to this resource." The logged-in admin user (Atilio Obadia) appears to lack the disburse permission or the endpoint rejects the request. Backend log shows a JSON deserialization/authorization error during the request.
   - Impact: Cannot complete loan disbursement flow.
   - Next: Verify role permissions for loans.disburse / transactions.create; check backend authorization policy.

2. **Savings deposit dialog reset.** While entering a savings deposit transaction, the dialog closed unexpectedly after selecting ledger and amount, returning to category selection. No transaction was recorded (Teller history shows 0 transactions). Possible HMR or state reset; needs reproduction.
   - Impact: Cannot complete deposit flow.
   - Next: Reproduce with network/console capture; check if a 4xx/5xx caused dialog close.

3. **Default PostgreSQL service conflict.** The default postgresql-x64-17 Windows service occupies port 55440, blocking the enterprise dev cluster. Requires manual stop before dev server can start.
   - Impact: Dev startup friction; not a product bug but documented.

## Findings (continued)
4. **Teller setup requires manual permission/branch configuration.** The dev admin user had no teller branch or permissions, causing "You do not have access to this resource" on disbursement. Fixed by granting loans.disburse/transactions.create and configuring teller info. This indicates the default dev user setup is incomplete; new deployments may hit the same blocker.

5. **Loan branch missing in seed data.** Approved loan LN-2D98EF84 had a null branch, causing "The loan account is outside your granted branch scope." Fixed via DB update. Indicates seed data/loan creation may not capture branch.

6. **Disbursement transaction still failing after concurrency fix.** The FailAsync concurrency error was fixed (ChangeTracker.Clear + try/catch). However, the disbursement request now hangs/times out with no transaction created. The frontend validation was also corrected (amount must equal gross principal). The backend may be stuck in a long-running query or deadlock. Needs further investigation with profiling.

7. **Teller setup combobox options incomplete.** The backdated posting restriction combobox initially showed "No options" until typing a valid value; opening hours and backdated restriction fields are required but options may not load reliably.

8. **Savings deposit dialog reset.** The deposit dialog closed without submitting; Teller history shows 0 transactions. Needs reproduction.

## Findings (continued)
9. **Client edit action is a no-op.** The row actions menu shows “Edit” but its `onSelect` handler is empty (`() => {}`), so clicking it does nothing. Client details cannot be edited from the list. Only “Next of kin” has an Edit button in the detail popup.
   - Impact: Cannot test “Edit client → changes persist.”
   - Next: Implement an edit dialog or wire Edit to the detail popup in edit mode.

## Pending
- Fix disbursement concurrency error.
- Complete savings deposit and verify balance/report.
- Loan repayment flow.
- Report verification: Trial Balance, Cash Book, Loan Disbursement, MSP reports.
- Accounting entries posting verification.