# Loan Reports Implementation Plan

## Objective
Implement all 22 remaining loan reports to match Wakandi's structure, with proper backend services, filters, and data.

## Reports to Implement (22)

1. Expected Loan Repayments Report
2. Expected Payment By Date Report
3. Expected Repayment Report
4. Fee Status Report
5. Guarantors Report
6. Issued Loans And Arrears Report
7. Loan Aging Report
8. Loan Arrears Report
9. Loan Disbursement Report
10. Loan Insurance Report
11. Loan Officer Income Report
12. Loan Outstanding Report
13. Loan Repayment Report
14. Loan Repayment Schedule Report
15. Member Churn Report
16. Paid Off Loans Report
17. Pending Loan Applications
18. Portfolio Risk Report
19. Risk Classification Of Assets
20. Summarized Portfolio At Risk Report
21. Transaction Report
22. Written Off Loan Report

## Per-Report Implementation Steps

For each report:
1. **Inspect Wakandi** — navigate via clicking, note columns, filters, data source, layout
2. **Identify data source** — which tables/entities, what joins, what calculations
3. **Create backend service** — `backend/Reporting/{ReportName}Service.cs`
4. **Add API endpoint** — in `backend/Program.cs`
5. **Register in DI** — `builder.Services.AddScoped<...>()`
6. **Update frontend page** — set `dataEndpoint`, `columnFields`, `filterFields`, `resultMessage`
7. **Sync to windows copy**
8. **Build backend + frontend**
9. **Verify in browser** — columns, filters, data, empty state, download
10. **Commit and push**

## Implementation Order

### Batch 1: Loan Schedule Reports (need LoanScheduleInstallments)
- Expected Loan Repayments Report
- Expected Payment By Date Report
- Expected Repayment Report
- Loan Repayment Schedule Report

### Batch 2: Loan Account Reports (use LoanAccounts)
- Fee Status Report
- Issued Loans And Arrears Report
- Loan Arrears Report
- Loan Disbursement Report
- Loan Insurance Report
- Loan Officer Income Report
- Loan Outstanding Report
- Loan Repayment Report
- Paid Off Loans Report
- Pending Loan Applications
- Written Off Loan Report

### Batch 3: Risk/Portfolio Reports (need aggregation)
- Loan Aging Report
- Portfolio Risk Report
- Risk Classification Of Assets
- Summarized Portfolio At Risk Report
- Transaction Report
- Member Churn Report
- Guarantors Report

## Data Sources

### LoanAccount fields
- AccountNumber, MemberName, ProductName, Status, Tenure, TenureUnit
- LoanAmount, Balance, OverdueDays, CreatedAt, BranchId, LoanOfficerId, LoanOfficerName
- DisbursedPrincipalMinorUnits, RepaidPrincipalMinorUnits, AccruedInterestMinorUnits, SuspendedInterestMinorUnits
- ClientId, GroupId, BranchId, LoanApplicationId

### LoanScheduleInstallment fields
- LoanAccountId, Sequence, DueDate
- PrincipalDueMinorUnits, InterestDueMinorUnits, ChargesDueMinorUnits, PenaltiesDueMinorUnits
- PrincipalPaidMinorUnits, InterestPaidMinorUnits, ChargesPaidMinorUnits, PenaltiesPaidMinorUnits

### Client fields
- FullName, MemberNo, ReferenceNo, BranchId, GroupId, Gender, DateOfBirth, ClientType, IsDisabled

### Branch fields
- Name, Region, IsActive

## Testing Strategy
- Each report: verify columns match Wakandi
- Each report: verify filters work (date range, dropdowns)
- Each report: verify download works
- Each report: verify empty state shows correct message
- Run full backend test suite after each batch

## Notes
- All reports use the generic ReportPage component (already provides standard layout)
- The pattern is established: create service → add endpoint → wire frontend
- Data endpoints should use proper joins and filters
- No historical data fabrication
- All changes committed and pushed to GitHub