# Report Implementation Plan

## Objective
Implement all remaining reports so they pull correct data from the backend, have working filters, and match Wakandi's structure.

## Current Status
- **11 accounting reports**: Fully implemented with custom backends and verified against Wakandi
- **35 reports**: Wired to existing endpoints (loan-accounts, savings-accounts, clients, transactions)
- **21 reports**: Need custom backend services

## Remaining Reports (21)

### Category 1: Accounting (already functional via custom backends)
| Report | Backend | Status |
|---|---|---|
| Ledger Statement | ✅ Custom service | Working |
| Trial Balance | ✅ Custom service | Working |
| Assets | ✅ Custom service | Working (no data) |

### Category 2: Client/Statement (need custom backends)
| Report | Data Source | Estimated Effort |
|---|---|---|
| Account Statement | FinancialTransactions + JournalLines by account | Medium |
| Member Statement | FinancialTransactions + JournalLines by member | Medium |
| Member Churn | Clients (already has /api/reports/member-churn) | Already wired |

### Category 3: Expense/Fees (need custom backends)
| Report | Data Source | Estimated Effort |
|---|---|---|
| Expense Report | FinancialTransactions (type=Expense) + JournalLines | Medium |
| Fees Income Report | FinancialTransactions (fee components) + JournalLines | Medium |

### Category 4: MSP Regulatory (17 reports, need custom backends)
| Report | Data Source | Estimated Effort |
|---|---|---|
| MSP01-MSP11 | Tanzania regulatory report formats | High |

## Implementation Order

### Phase 1: Client/Statement Reports (Medium effort)
1. Account Statement Service — query journal lines by account/ledger
2. Member Statement Service — query transactions by member/client
3. Wire up dataEndpoints and filterFields

### Phase 2: Expense/Fees Reports (Medium effort)
4. Expense Report Service — query expense transactions
5. Fees Income Report Service — query fee income transactions
6. Wire up dataEndpoints

### Phase 3: MSP Regulatory Reports (High effort)
7. Research MSP report formats from Wakandi
8. Create shared MSP report base service
9. Implement each MSP report (01-11, MFI variants)
10. Wire up endpoints and frontend

## Per-Report Implementation Checklist
For each report:
1. [ ] Inspect Wakandi version (navigate, screenshot, note columns/filters)
2. [ ] Identify data source (which tables/entities)
3. [ ] Create backend service
4. [ ] Add API endpoint
5. [ ] Register in DI (Program.cs)
6. [ ] Update frontend page (dataEndpoint, columnFields, filterFields)
7. [ ] Sync to windows copy
8. [ ] Build backend + frontend
9. [ ] Verify in browser
10. [ ] Commit

## Testing Strategy
- Each report: verify columns match Wakandi
- Each report: verify filters work (date range, dropdowns)
- Each report: verify download works
- Each report: verify empty state shows correct message
- Run full backend test suite after each phase

## Estimated Total Effort
- Phase 1: 2-3 reports, 1 session
- Phase 2: 2 reports, 1 session
- Phase 3: 17 MSP reports, 3-4 sessions

## Notes
- All reports use the generic ReportPage component which already provides standard layout
- The pattern is established: create service → add endpoint → wire frontend
- MSP reports are Tanzania regulatory formats (MSP01-MSP11) and may require specific calculations