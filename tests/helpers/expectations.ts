export type RouteExpectation = {
  path: string;
  title: string;
  permission: string | null;
};

/** Mirrors the registered app routes and the h1 each mapped page renders. */
export const routeExpectations: readonly RouteExpectation[] = [
  { path: '/dashboard', title: 'Dashboard', permission: null },
  { path: '/clients', title: 'Clients', permission: 'clients.view' },
  { path: '/account/loan-application', title: 'Loan applications', permission: 'loans.view' },
  { path: '/account/loan', title: 'Loans', permission: 'loans.view' },
  { path: '/account/saving', title: 'Savings', permission: 'savings.view' },
  { path: '/account/shares', title: 'Shares', permission: 'shares.view' },
  { path: '/transaction/teller-transaction', title: 'Teller transactions', permission: 'transactions.view' },
  { path: '/transaction/collection-sheet', title: 'Collection sheet', permission: 'transactions.view' },
  { path: '/transaction/online-transaction', title: 'Online transactions', permission: 'transactions.view' },
  { path: '/transaction/all-transaction', title: 'All transactions', permission: 'transactions.view' },
  { path: '/accounting/chart-of-accounts', title: 'Chart of accounts', permission: 'accounting.view' },
  { path: '/accounting/entries', title: 'Entries', permission: 'accounting.view' },
  { path: '/accounting/ledger-entries', title: 'Ledger entries', permission: 'accounting.view' },
  { path: '/accounting/assets', title: 'Asset types', permission: 'accounting.view' },
  { path: '/accounting/fixed-asset', title: 'Fixed assets', permission: 'accounting.view' },
  { path: '/accounting/reports', title: 'Accounting reports', permission: 'accounting.view' },
  { path: '/requests', title: 'Requests', permission: 'transactions.view' },
  { path: '/messages', title: 'Message service', permission: 'messages.view' },
  { path: '/campaigns', title: 'Campaigns', permission: 'messages.view' },
  { path: '/active-campaigns', title: 'Active campaigns', permission: 'messages.view' },
  { path: '/reports/loan', title: 'Loan reports', permission: 'reports.view' },
  { path: '/reports/saving', title: 'Savings reports', permission: 'reports.view' },
  { path: '/reports/transaction', title: 'Transaction reports', permission: 'reports.view' },
  { path: '/reports/client', title: 'Client reports', permission: 'reports.view' },
  { path: '/reports/msp', title: 'MSP reports', permission: 'reports.view' },
  { path: '/reports/statement', title: 'Statement reports', permission: 'reports.view' },
  { path: '/import/member', title: 'Member import', permission: 'imports.view' },
  { path: '/import/account', title: 'Account import', permission: 'imports.view' },
  { path: '/import/transaction', title: 'Transaction import', permission: 'imports.view' },
  { path: '/core/wba/business-account', title: 'Business account', permission: null },
  { path: '/settings/account', title: 'General', permission: 'settings.organisation.view' },
  { path: '/settings/accounting-settings', title: 'Accounting', permission: 'settings.accounting.view' },
  { path: '/settings/branch', title: 'Branches', permission: 'settings.branch.view' },
  { path: '/settings/products', title: 'Product setup', permission: 'settings.product.view' },
  { path: '/settings/policies', title: 'Policies', permission: 'settings.policy.view' },
  { path: '/settings/auto-debit', title: 'Auto debit', permission: 'settings.autodebit.view' },
  { path: '/settings/administrator', title: 'Users', permission: 'settings.user.view' },
  { path: '/settings/role', title: 'Roles', permission: 'settings.role.view' },
  { path: '/settings/service-provider', title: 'Services', permission: null },
];

export type NavTargetExpectation = {
  path: string;
  group?: string;
};

/** Every sidebar link, including nested groups, in navigation order. */
export const navTargetExpectations: readonly NavTargetExpectation[] = [
  { path: '/dashboard' },
  { path: '/clients' },
  { path: '/account/loan-application', group: 'Accounts' },
  { path: '/account/loan', group: 'Accounts' },
  { path: '/account/saving', group: 'Accounts' },
  { path: '/account/shares', group: 'Accounts' },
  { path: '/transaction/teller-transaction', group: 'Transactions' },
  { path: '/transaction/collection-sheet', group: 'Transactions' },
  { path: '/transaction/online-transaction', group: 'Transactions' },
  { path: '/transaction/all-transaction', group: 'Transactions' },
  { path: '/accounting/chart-of-accounts', group: 'Accounting' },
  { path: '/accounting/entries', group: 'Accounting' },
  { path: '/accounting/ledger-entries', group: 'Accounting' },
  { path: '/accounting/assets', group: 'Accounting' },
  { path: '/accounting/fixed-asset', group: 'Accounting' },
  { path: '/accounting/reports', group: 'Accounting' },
  { path: '/requests' },
  { path: '/messages' },
  { path: '/campaigns', group: 'Campaigns' },
  { path: '/active-campaigns', group: 'Campaigns' },
  { path: '/reports/loan', group: 'Reports' },
  { path: '/reports/saving', group: 'Reports' },
  { path: '/reports/transaction', group: 'Reports' },
  { path: '/reports/client', group: 'Reports' },
  { path: '/reports/msp', group: 'Reports' },
  { path: '/reports/statement', group: 'Reports' },
  { path: '/import/member', group: 'Import' },
  { path: '/import/account', group: 'Import' },
  { path: '/import/transaction', group: 'Import' },
  { path: '/core/wba/business-account' },
  { path: '/settings/account', group: 'Settings' },
  { path: '/settings/accounting-settings', group: 'Settings' },
  { path: '/settings/branch', group: 'Settings' },
  { path: '/settings/products', group: 'Settings' },
  { path: '/settings/policies', group: 'Settings' },
  { path: '/settings/auto-debit', group: 'Settings' },
  { path: '/settings/administrator', group: 'Settings' },
  { path: '/settings/role', group: 'Settings' },
  { path: '/settings/service-provider', group: 'Settings' },
];

export type ChildRouteExpectation = {
  path: string;
  title: string;
  level?: number;
  section: string;
  sectionRole?: 'dialog' | 'group' | 'list' | 'navigation' | 'region';
};

/** The nine registered child screens that are intentionally absent from the sidebar. */
export const childRouteExpectations: readonly ChildRouteExpectation[] = [
  { path: '/settings/branch/add', title: 'Add branch', level: 2, sectionRole: 'navigation', section: 'Wizard steps' },
  { path: '/settings/branch/edit/branch-1', title: 'Synthetic branch', level: 2, sectionRole: 'navigation', section: 'Wizard steps' },
  { path: '/account/loan/loan-1', title: 'Synthetic member', level: 2, sectionRole: 'region', section: 'Loan overview' },
  { path: '/account/loan/edit/loan-1', title: 'Loan state', sectionRole: 'region', section: 'Edit loan' },
  { path: '/account/loan-application/edit/application-1', title: 'Edit loan application', level: 2, sectionRole: 'dialog', section: 'Edit loan application' },
  { path: '/settings/products/loan/new', title: 'Create loan product', level: 2, sectionRole: 'dialog', section: 'Create loan product' },
  { path: '/settings/products/loan/loan-product-1/edit', title: 'Edit loan product', level: 2, sectionRole: 'dialog', section: 'Edit loan product' },
  { path: '/settings/products/savings/new', title: 'Create savings product', level: 2, sectionRole: 'dialog', section: 'Create savings product' },
  { path: '/settings/products/savings/savings-product-1/edit', title: 'Edit savings product', level: 2, sectionRole: 'dialog', section: 'Edit savings product' },
];

export type WorkspaceExpectation = {
  path: string;
  title: string;
};

/** System workspaces and their current page titles. */
export const workspaceExpectations: readonly WorkspaceExpectation[] = [
  { path: '/accounting/chart-of-accounts', title: 'Chart of accounts' },
  { path: '/accounting/entries', title: 'Entries' },
  { path: '/accounting/ledger-entries', title: 'Ledger entries' },
  { path: '/accounting/assets', title: 'Asset types' },
  { path: '/accounting/fixed-asset', title: 'Fixed assets' },
  { path: '/accounting/reports', title: 'Accounting reports' },
  { path: '/requests', title: 'Requests' },
  { path: '/messages', title: 'Message service' },
  { path: '/campaigns', title: 'Campaigns' },
  { path: '/active-campaigns', title: 'Active campaigns' },
  { path: '/reports/loan', title: 'Loan reports' },
  { path: '/reports/saving', title: 'Savings reports' },
  { path: '/reports/transaction', title: 'Transaction reports' },
  { path: '/reports/client', title: 'Client reports' },
  { path: '/reports/msp', title: 'MSP reports' },
  { path: '/reports/statement', title: 'Statement reports' },
  { path: '/import/member', title: 'Member import' },
  { path: '/import/account', title: 'Account import' },
  { path: '/import/transaction', title: 'Transaction import' },
  { path: '/core/wba/business-account', title: 'Business account' },
  { path: '/transaction/teller-transaction', title: 'Teller transactions' },
  { path: '/transaction/online-transaction', title: 'Online transactions' },
  { path: '/transaction/all-transaction', title: 'All transactions' },
  { path: '/settings/policies', title: 'Policies' },
  { path: '/settings/auto-debit', title: 'Auto debit' },
  { path: '/settings/service-provider', title: 'Services' },
];

/**
 * Complete inventory of registered report, accounting report, account sub-route,
 * and additional settings routes derived from `src/routing/routes.ts`.
 * Extends automated route coverage beyond the original 46 sidebar/child entries
 * without modifying the existing exported arrays used by current specs.
 */
export const registeredReportRouteExpectations: readonly RouteExpectation[] = [
  { path: '/account/saving/transactions', title: 'Savings transactions', permission: 'savings.view' },
  { path: '/account/member-exit', title: 'Member exit and suspension', permission: 'clients.edit' },
  { path: '/account/early-settlement', title: 'Early settlement', permission: 'loans.view' },
  { path: '/account/write-off', title: 'Write-off and recovery', permission: 'loans.view' },
  { path: '/account/guarantors', title: 'Guarantor and collateral management', permission: 'loans.view' },
  { path: '/account/groups', title: 'Group membership management', permission: 'clients.view' },
  { path: '/account/arrears', title: 'Arrears classification', permission: 'accounting.view' },
  { path: '/account/overpayments', title: 'Overpayment management', permission: 'transactions.view' },
  { path: '/account/restructuring', title: 'Loan restructuring', permission: 'loans.view' },
  { path: '/settings/accrual', title: 'Accrual settings', permission: 'settings.accounting.view' },
  { path: '/settings/scheduler', title: 'Scheduler administration', permission: 'accounting.view' },
  { path: '/settings/monitoring', title: 'Operational monitoring', permission: 'accounting.view' },
  { path: '/settings/penalty', title: 'Penalty posting settings', permission: 'settings.accounting.view' },
  { path: '/settings/backup-history', title: 'Backup history', permission: 'accounting.view' },
  { path: '/settings/regulatory-profile', title: 'Institution profile', permission: 'settings.regulatory.view' },
  { path: '/accounting/reports/TrialBalanceReport', title: 'Trial Balance Report', permission: 'accounting.view' },
  { path: '/accounting/reports/ComprehensiveTrialBalance', title: 'Comprehensive Trial Balance', permission: 'accounting.view' },
  { path: '/accounting/reports/IncomeStatement', title: 'Income Statement Report', permission: 'accounting.view' },
  { path: '/accounting/reports/LedgerStatement', title: 'Ledger Statement', permission: 'accounting.view' },
  { path: '/accounting/reports/FinancialPosition', title: 'Financial Position Report', permission: 'accounting.view' },
  { path: '/accounting/reports/MonthlyTrialBalance', title: 'Monthly Trial Balance', permission: 'accounting.view' },
  { path: '/accounting/reports/NotesOfAccount', title: 'Notes of Account', permission: 'accounting.view' },
  { path: '/accounting/reports/GroupLedgerStatement', title: 'Group Ledger Statement', permission: 'accounting.view' },
  { path: '/accounting/reports/CashFlowStatement', title: 'Cash Flow Statement', permission: 'accounting.view' },
  { path: '/accounting/reports/Assets', title: 'Assets', permission: 'accounting.view' },
  { path: '/accounting/reports/CashBook', title: 'Cash Book', permission: 'accounting.view' },
  { path: '/accounting/reports/JournalBook', title: 'Journal Book', permission: 'accounting.view' },
  { path: '/accounting/reports/OwnersEquity', title: "Owner's-Equity", permission: 'accounting.view' },
  { path: '/accounting/reports/GeneralLedgerBook', title: 'General Ledger Book', permission: 'accounting.view' },
  { path: '/accounting/reports/Reconciliation', title: 'Reconciliation', permission: 'accounting.view' },
  { path: '/accounting/reports/CorporateTaxStatement', title: 'Corporate Tax Statement', permission: 'accounting.view' },
  { path: '/accounting/reports/InterBranchReconciliation', title: 'Inter-Branch Reconciliation', permission: 'reports.view' },
  { path: '/accounting/reports/TellerReconciliation', title: 'Teller Reconciliation', permission: 'reports.view' },
  { path: '/reports/loan/AccruedInstallments', title: 'Accrued Installments Report', permission: 'reports.view' },
  { path: '/reports/loan/AccruedInterest', title: 'Accrued Interest Report', permission: 'reports.view' },
  { path: '/reports/loan/ActiveLoan', title: 'Active Loan Report', permission: 'reports.view' },
  { path: '/reports/loan/AllLoan', title: 'All Loan Report', permission: 'reports.view' },
  { path: '/reports/loan/DeferredInterest', title: 'Deferred Interest Report', permission: 'reports.view' },
  { path: '/reports/loan/ExpectedLoanRepayments', title: 'Expected Loan Repayments Report', permission: 'reports.view' },
  { path: '/reports/loan/ExpectedPaymentByDate', title: 'Expected Payment By Date Report', permission: 'reports.view' },
  { path: '/reports/loan/ExpectedRepayment', title: 'Expected Repayment Report', permission: 'reports.view' },
  { path: '/reports/loan/FeeStatus', title: 'Fee Status Report', permission: 'reports.view' },
  { path: '/reports/loan/Guarantors', title: 'Guarantors Report', permission: 'reports.view' },
  { path: '/reports/loan/MemberChurn', title: 'Member Churn Report', permission: 'reports.view' },
  { path: '/reports/loan/IssuedLoansAndArrears', title: 'Issued Loans And Arrears Report', permission: 'reports.view' },
  { path: '/reports/loan/LoanAging', title: 'Loan Aging Report', permission: 'reports.view' },
  { path: '/reports/loan/LoanArrears', title: 'Loan Arrears Report', permission: 'reports.view' },
  { path: '/reports/loan/LoanDisbursement', title: 'Loan Disbursement Report', permission: 'reports.view' },
  { path: '/reports/loan/LoanInsurance', title: 'Loan Insurance Report', permission: 'reports.view' },
  { path: '/reports/loan/LoanOfficerIncome', title: 'Loan Officer Income Report', permission: 'reports.view' },
  { path: '/reports/loan/LoanOutstanding', title: 'Loan Outstanding Report', permission: 'reports.view' },
  { path: '/reports/loan/LoanRepayment', title: 'Loan Repayment Report', permission: 'reports.view' },
  { path: '/reports/loan/LoanRepaymentSchedule', title: 'Loan Repayment Schedule Report', permission: 'reports.view' },
  { path: '/reports/loan/PaidOffLoans', title: 'Paid Off Loans Report', permission: 'reports.view' },
  { path: '/reports/loan/PendingLoanApplications', title: 'Pending Loan Applications', permission: 'reports.view' },
  { path: '/reports/loan/PortfolioRisk', title: 'Portfolio Risk Report', permission: 'reports.view' },
  { path: '/reports/loan/RiskClassificationOfAssets', title: 'Risk Classification Of Assets', permission: 'reports.view' },
  { path: '/reports/loan/SummarizedPortfolioAtRisk', title: 'Summarized Portfolio At Risk Report', permission: 'reports.view' },
  { path: '/reports/loan/Transaction', title: 'Transaction Report', permission: 'reports.view' },
  { path: '/reports/loan/WrittenOffLoan', title: 'Written Off Loan Report', permission: 'reports.view' },
  { path: '/reports/saving/SavingBeyondPolicyLimits', title: 'Saving Beyond Policy Limits Report', permission: 'reports.view' },
  { path: '/reports/saving/Saving', title: 'Saving Report', permission: 'reports.view' },
  { path: '/reports/saving/SavingSnapshot', title: 'Saving Snapshot Report', permission: 'reports.view' },
  { path: '/reports/transaction/DailyTransaction', title: 'Daily Transaction Report', permission: 'reports.view' },
  { path: '/reports/transaction/Expense', title: 'Expense Report', permission: 'reports.view' },
  { path: '/reports/transaction/FeesIncome', title: 'Fees Income Report', permission: 'reports.view' },
  { path: '/reports/transaction/ReversedTransaction', title: 'Reversed Transaction Report', permission: 'reports.view' },
  { path: '/reports/client/ClientList', title: 'Client List Report', permission: 'reports.view' },
  { path: '/reports/client/MemberVerification', title: 'Member Verification Report', permission: 'reports.view' },
  { path: '/reports/statement/AccountStatement', title: 'Account Statement Report', permission: 'reports.view' },
  { path: '/reports/statement/MemberStatement', title: 'Member Statement Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP01', title: 'MSP01 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP02', title: 'MSP02 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP03MFI', title: 'MSP03 MFI Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP03Type1', title: 'MSP03 Type1 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP03Type2', title: 'MSP03 Type2 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP04MFI', title: 'MSP04 MFI Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP04', title: 'MSP04 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP05MFI', title: 'MSP05 MFI Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP05', title: 'MSP05 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP06', title: 'MSP06 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP07', title: 'MSP07 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP08', title: 'MSP08 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP09MFI', title: 'MSP09 MFI Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP09', title: 'MSP09 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP10', title: 'MSP10 Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP10MFI', title: 'MSP10 MFI Report', permission: 'reports.view' },
  { path: '/reports/msp/MSP11', title: 'MSP11 Report', permission: 'reports.view' },
];

export const allRegisteredRouteExpectations: readonly RouteExpectation[] = [
  ...routeExpectations,
  ...registeredReportRouteExpectations,
];
