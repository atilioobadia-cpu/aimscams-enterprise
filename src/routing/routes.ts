/**
 * Canonical route registry.
 *
 * Paths mirror the live Wakandi navigation captured on 2026-11-17.
 *
 * - `ready`: the route is implemented with an API-backed workflow. Systemwide
 *   visual and phase acceptance is tracked separately in
 *   `docs/ui-modernization/phase-1-verification-plan.md` and
 *   `docs/ui-modernization/route-component-usage.csv`; `ready` alone does not
 *   establish final phase acceptance.
 * - `interactive`: the page is reachable and usable with clearly labeled
 *   data is unavailable, but it has not passed the acceptance gate.
 * - `planned`: reserved for work that is not exposed in the UI. No planned
 *   route is registered in the current navigation.
 *
 * `permission` uses the Enterprise permission codes documented in
 * `docs/replication/SOURCE_API_INVENTORY.md`; those codes are derived from the
 * source permission names (`Client : View` becomes `clients.view`).
 */
export type RouteStatus = 'ready' | 'interactive' | 'planned';

export type AppRoute = {
  path: string;
  label: string;
  module: string;
  phase: number;
  status: RouteStatus;
  permission: string | null;
};

export const appRoutes: readonly AppRoute[] = [
  { path: '/dashboard', label: 'Dashboard', module: 'Dashboard', phase: 12, status: 'ready', permission: null },
  { path: '/privacy-policy', label: 'Privacy Policy', module: 'Legal', phase: 12, status: 'ready', permission: null },
  { path: '/terms-of-service', label: 'Terms of Service', module: 'Legal', phase: 12, status: 'ready', permission: null },
  { path: '/refund-policy', label: 'Refund Policy', module: 'Legal', phase: 12, status: 'ready', permission: null },
  { path: '/clients', label: 'Client', module: 'Clients', phase: 2, status: 'ready', permission: 'clients.view' },

  { path: '/account/loan-application', label: 'Applications', module: 'Accounts', phase: 4, status: 'ready', permission: 'loans.view' },
  { path: '/account/loan', label: 'Loans', module: 'Accounts', phase: 4, status: 'ready', permission: 'loans.view' },
  { path: '/account/saving', label: 'Savings', module: 'Accounts', phase: 3, status: 'ready', permission: 'savings.view' },
  { path: '/account/shares', label: 'Shares', module: 'Accounts', phase: 3, status: 'ready', permission: 'shares.view' },
  { path: '/account/term-deposits', label: 'Term deposits', module: 'Accounts', phase: 3, status: 'ready', permission: 'savings.view' },
  { path: '/account/saving/transactions', label: 'Savings transactions', module: 'Accounts', phase: 3, status: 'interactive', permission: 'savings.view' },
  { path: '/account/member-exit', label: 'Member exit', module: 'Accounts', phase: 2, status: 'interactive', permission: 'clients.edit' },
  { path: '/account/early-settlement', label: 'Early settlement', module: 'Accounts', phase: 4, status: 'interactive', permission: 'loans.view' },
  { path: '/account/write-off', label: 'Write-off and recovery', module: 'Accounts', phase: 4, status: 'interactive', permission: 'loans.view' },
  { path: '/account/guarantors', label: 'Guarantors', module: 'Accounts', phase: 4, status: 'interactive', permission: 'loans.view' },
  { path: '/account/groups', label: 'Group membership', module: 'Accounts', phase: 2, status: 'interactive', permission: 'clients.view' },
  { path: '/account/arrears', label: 'Arrears classification', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  { path: '/account/overpayments', label: 'Overpayments', module: 'Accounts', phase: 4, status: 'interactive', permission: 'transactions.view' },
  { path: '/account/restructuring', label: 'Restructuring', module: 'Accounts', phase: 4, status: 'interactive', permission: 'loans.view' },
  { path: '/account/collections', label: 'Collections', module: 'Accounts', phase: 4, status: 'interactive', permission: 'loans.view' },

  { path: '/transaction/teller-transaction', label: 'Teller', module: 'Transactions', phase: 5, status: 'interactive', permission: 'transactions.view' },
  { path: '/transaction/collection-sheet', label: 'Collection sheet', module: 'Transactions', phase: 5, status: 'ready', permission: 'transactions.view' },
  { path: '/transaction/mobile-money', label: 'Mobile money', module: 'Transactions', phase: 5, status: 'ready', permission: 'transactions.view' },
  { path: '/transaction/online-transaction', label: 'Online', module: 'Transactions', phase: 5, status: 'interactive', permission: 'transactions.view' },
  { path: '/transaction/all-transaction', label: 'All', module: 'Transactions', phase: 5, status: 'interactive', permission: 'transactions.view' },

  { path: '/accounting/chart-of-accounts', label: 'Chart of accounts', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  { path: '/settings/accrual', label: 'Accrual settings', module: 'Accounting', phase: 6, status: 'interactive', permission: 'settings.accounting.view' },
  { path: '/settings/scheduler', label: 'Scheduler administration', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  { path: '/settings/monitoring', label: 'Operational monitoring', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  { path: '/settings/penalty', label: 'Penalty posting settings', module: 'Accounting', phase: 6, status: 'interactive', permission: 'settings.accounting.view' },
  { path: '/settings/backup-history', label: 'Backup history', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  { path: '/accounting/entries', label: 'Entries', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  { path: '/accounting/ledger-entries', label: 'Ledger entries', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  { path: '/accounting/assets', label: 'Asset types', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  { path: '/accounting/fixed-asset', label: 'Fixed asset', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  { path: '/accounting/reports', label: 'Reports', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },

  { path: '/requests', label: 'Requests', module: 'Requests', phase: 7, status: 'interactive', permission: 'transactions.view' },
  { path: '/messages', label: 'Messages', module: 'Messages', phase: 8, status: 'interactive', permission: 'messages.view' },

  { path: '/campaigns', label: 'Run campaign', module: 'Campaigns', phase: 9, status: 'interactive', permission: 'messages.view' },
  { path: '/active-campaigns', label: 'Active campaigns', module: 'Campaigns', phase: 9, status: 'interactive', permission: 'messages.view' },

  { path: '/reports/loan', label: 'Loan', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' },
  { path: '/reports/saving', label: 'Savings', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' },
  { path: '/reports/transaction', label: 'Transactions', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' },
  { path: '/reports/client', label: 'Client', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' },
  { path: '/reports/msp', label: 'MSP', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' },
  { path: '/reports/statement', label: 'Statement', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' },

  { path: '/import/member', label: 'Member', module: 'Import', phase: 10, status: 'interactive', permission: 'imports.view' },
  { path: '/import/account', label: 'Account', module: 'Import', phase: 10, status: 'interactive', permission: 'imports.view' },
  { path: '/import/transaction', label: 'Transaction', module: 'Import', phase: 10, status: 'interactive', permission: 'imports.view' },

  { path: '/core/wba/business-account', label: 'Business account', module: 'Business account', phase: 12, status: 'interactive', permission: null },

  { path: '/settings/account', label: 'General', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.organisation.view' },
  { path: '/settings/regulatory-profile', label: 'Institution profile', module: 'Settings', phase: 1, status: 'interactive', permission: 'settings.regulatory.view' },
  { path: '/settings/accounting-settings', label: 'Accounting', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.accounting.view' },
  { path: '/settings/branch', label: 'Branches', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.branch.view' },
  { path: '/settings/products', label: 'Products', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.product.view' },
  { path: '/settings/policies', label: 'Policies', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.policy.view' },
  { path: '/settings/auto-debit', label: 'Auto debit', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.autodebit.view' },
  { path: '/settings/administrator', label: 'Users', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.user.view' },
  { path: '/settings/role', label: 'Roles', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.role.view' },
  { path: '/settings/service-provider', label: 'Services', module: 'Settings', phase: 1, status: 'ready', permission: null },
];

/**
 * Sub-pages that sit under a canonical navigation route. They are routed but
 * never appear in the sidebar, so the navigation stays a one-entry-per-module
 * list while add and edit screens still get their own guarded URLs.
 */
const childRoutes: readonly { pattern: string; route: AppRoute; navPath?: string }[] = [
  {
    pattern: '/settings/branch/add',
    route: { path: '/settings/branch/add', label: 'Add branch', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.branch.create' },
  },
  {
    pattern: '/settings/branch/edit/:id',
    route: { path: '/settings/branch/edit/:id', label: 'Edit branch', module: 'Settings', phase: 1, status: 'ready', permission: 'settings.branch.edit' },
  },
  {
    pattern: '/account/loan/:id',
    route: { path: '/account/loan/:id', label: 'Loan details', module: 'Accounts', phase: 4, status: 'ready', permission: 'loans.view' },
  },
  {
    pattern: '/account/loan/edit/:id',
    route: { path: '/account/loan/edit/:id', label: 'Edit loan', module: 'Accounts', phase: 4, status: 'ready', permission: 'loans.edit' },
  },
  {
    pattern: '/clients/create',
    navPath: '/clients',
    route: { path: '/clients/create', label: 'Create New Client', module: 'Clients', phase: 2, status: 'ready', permission: 'clients.view' },
  },
  {
    pattern: '/clients/create-group',
    navPath: '/clients',
    route: { path: '/clients/create-group', label: 'Create New Group', module: 'Clients', phase: 2, status: 'ready', permission: 'clients.view' },
  },
  {
    pattern: '/account/loan-application/create',
    navPath: '/account/loan-application',
    route: { path: '/account/loan-application/create', label: 'Create Loan Application', module: 'Accounts', phase: 4, status: 'ready', permission: 'loans.view' },
  },
  {
    pattern: '/account/loan-application/edit/:id',
    navPath: '/account/loan-application',
    route: { path: '/account/loan-application/edit/:id', label: 'Edit application', module: 'Accounts', phase: 4, status: 'ready', permission: 'loans.edit' },
  },
  {
    pattern: '/transaction/online-payment-reconciliation',
    navPath: '/transaction/online-transaction',
    route: { path: '/transaction/online-payment-reconciliation', label: 'Online transaction reconciliation', module: 'Transactions', phase: 5, status: 'ready', permission: 'transactions.view' },
  },
  {
    pattern: '/settings/products/loan/new',
    navPath: '/settings/products',
    route: { path: '/settings/products/loan/new', label: 'New loan product', module: 'Settings', phase: 1, status: 'interactive', permission: 'settings.product.create' },
  },
  {
    pattern: '/settings/products/loan/:id/edit',
    navPath: '/settings/products',
    route: { path: '/settings/products/loan/:id/edit', label: 'Edit loan product', module: 'Settings', phase: 1, status: 'interactive', permission: 'settings.product.edit' },
  },
  {
    pattern: '/settings/products/savings/new',
    navPath: '/settings/products',
    route: { path: '/settings/products/savings/new', label: 'New savings product', module: 'Settings', phase: 1, status: 'interactive', permission: 'settings.product.create' },
  },
  {
    pattern: '/settings/products/savings/:id/edit',
    navPath: '/settings/products',
    route: { path: '/settings/products/savings/:id/edit', label: 'Edit savings product', module: 'Settings', phase: 1, status: 'interactive', permission: 'settings.product.edit' },
  },
  {
    pattern: '/accounting/reports/TrialBalanceReport',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/TrialBalanceReport', label: 'Trial Balance Report', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/ComprehensiveTrialBalance',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/ComprehensiveTrialBalance', label: 'Comprehensive Trial Balance', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/IncomeStatement',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/IncomeStatement', label: 'Income Statement Report', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/LedgerStatement',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/LedgerStatement', label: 'Ledger Statement Report', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/FinancialPosition',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/FinancialPosition', label: 'Financial Position Report', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/MonthlyTrialBalance',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/MonthlyTrialBalance', label: 'Monthly Trial Balance', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/NotesOfAccount',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/NotesOfAccount', label: 'Notes of Account', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/GroupLedgerStatement',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/GroupLedgerStatement', label: 'Group Ledger Statement', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/CashFlowStatement',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/CashFlowStatement', label: 'Cash Flow Statement', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/Assets',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/Assets', label: 'Assets', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/CashBook',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/CashBook', label: 'Cash Book', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/JournalBook',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/JournalBook', label: 'Journal Book', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/OwnersEquity',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/OwnersEquity', label: "Owner's-Equity", module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/GeneralLedgerBook',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/GeneralLedgerBook', label: 'General Ledger Book', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/Reconciliation',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/Reconciliation', label: 'Reconciliation', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/CorporateTaxStatement',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/CorporateTaxStatement', label: 'Corporate Tax Statement', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
  },
  {
    pattern: '/accounting/reports/InterBranchReconciliation',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/InterBranchReconciliation', label: 'Inter-Branch Reconciliation', module: 'Accounting', phase: 11, status: 'interactive', permission: 'reports.view' },
  },
  {
    pattern: '/accounting/reports/TellerReconciliation',
    navPath: '/accounting/reports',
    route: { path: '/accounting/reports/TellerReconciliation', label: 'Teller Reconciliation', module: 'Accounting', phase: 11, status: 'interactive', permission: 'reports.view' },
  },
  { pattern: '/reports/loan/AccruedInstallments', navPath: '/reports/loan', route: { path: '/reports/loan/AccruedInstallments', label: 'Accrued Installments Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/AccruedInterest', navPath: '/reports/loan', route: { path: '/reports/loan/AccruedInterest', label: 'Accrued Interest Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/ActiveLoan', navPath: '/reports/loan', route: { path: '/reports/loan/ActiveLoan', label: 'Active Loan Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/AllLoan', navPath: '/reports/loan', route: { path: '/reports/loan/AllLoan', label: 'All Loan Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/DeferredInterest', navPath: '/reports/loan', route: { path: '/reports/loan/DeferredInterest', label: 'Deferred Interest Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/ExpectedLoanRepayments', navPath: '/reports/loan', route: { path: '/reports/loan/ExpectedLoanRepayments', label: 'Expected Loan Repayments Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/ExpectedPaymentByDate', navPath: '/reports/loan', route: { path: '/reports/loan/ExpectedPaymentByDate', label: 'Expected Payment By Date Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/ExpectedRepayment', navPath: '/reports/loan', route: { path: '/reports/loan/ExpectedRepayment', label: 'Expected Repayment Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/FeeStatus', navPath: '/reports/loan', route: { path: '/reports/loan/FeeStatus', label: 'Fee Status Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/Guarantors', navPath: '/reports/loan', route: { path: '/reports/loan/Guarantors', label: 'Guarantors Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/MemberChurn', navPath: '/reports/loan', route: { path: '/reports/loan/MemberChurn', label: 'Member Churn Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/IssuedLoansAndArrears', navPath: '/reports/loan', route: { path: '/reports/loan/IssuedLoansAndArrears', label: 'Issued Loans And Arrears Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/LoanAging', navPath: '/reports/loan', route: { path: '/reports/loan/LoanAging', label: 'Loan Aging Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/LoanArrears', navPath: '/reports/loan', route: { path: '/reports/loan/LoanArrears', label: 'Loan Arrears Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/LoanDisbursement', navPath: '/reports/loan', route: { path: '/reports/loan/LoanDisbursement', label: 'Loan Disbursement Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/LoanInsurance', navPath: '/reports/loan', route: { path: '/reports/loan/LoanInsurance', label: 'Loan Insurance Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/LoanOfficerIncome', navPath: '/reports/loan', route: { path: '/reports/loan/LoanOfficerIncome', label: 'Loan Officer Income Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/LoanOutstanding', navPath: '/reports/loan', route: { path: '/reports/loan/LoanOutstanding', label: 'Loan Outstanding Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/LoanRepayment', navPath: '/reports/loan', route: { path: '/reports/loan/LoanRepayment', label: 'Loan Repayment Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/LoanRepaymentSchedule', navPath: '/reports/loan', route: { path: '/reports/loan/LoanRepaymentSchedule', label: 'Loan Repayment Schedule Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/PaidOffLoans', navPath: '/reports/loan', route: { path: '/reports/loan/PaidOffLoans', label: 'Paid Off Loans Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/PendingLoanApplications', navPath: '/reports/loan', route: { path: '/reports/loan/PendingLoanApplications', label: 'Pending Loan Applications', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/PortfolioRisk', navPath: '/reports/loan', route: { path: '/reports/loan/PortfolioRisk', label: 'Portfolio Risk Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/RiskClassificationOfAssets', navPath: '/reports/loan', route: { path: '/reports/loan/RiskClassificationOfAssets', label: 'Risk Classification Of Assets', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/SummarizedPortfolioAtRisk', navPath: '/reports/loan', route: { path: '/reports/loan/SummarizedPortfolioAtRisk', label: 'Summarized Portfolio At Risk Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/Transaction', navPath: '/reports/loan', route: { path: '/reports/loan/Transaction', label: 'Transaction Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/WrittenOffLoan', navPath: '/reports/loan', route: { path: '/reports/loan/WrittenOffLoan', label: 'Written Off Loan Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/loan/CrbExport', navPath: '/reports/loan', route: { path: '/reports/loan/CrbExport', label: 'Credit Reference Bureau Export', module: 'Reports', phase: 11, status: 'ready', permission: 'reports.view' } },
  { pattern: '/reports/saving/SavingBeyondPolicyLimits', navPath: '/reports/saving', route: { path: '/reports/saving/SavingBeyondPolicyLimits', label: 'Saving Beyond Policy Limits Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/saving/Saving', navPath: '/reports/saving', route: { path: '/reports/saving/Saving', label: 'Saving Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/saving/SavingSnapshot', navPath: '/reports/saving', route: { path: '/reports/saving/SavingSnapshot', label: 'Saving Snapshot Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/transaction/DailyTransaction', navPath: '/reports/transaction', route: { path: '/reports/transaction/DailyTransaction', label: 'Daily Transaction Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/transaction/Expense', navPath: '/reports/transaction', route: { path: '/reports/transaction/Expense', label: 'Expense Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/transaction/FeesIncome', navPath: '/reports/transaction', route: { path: '/reports/transaction/FeesIncome', label: 'Fees Income Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/transaction/ReversedTransaction', navPath: '/reports/transaction', route: { path: '/reports/transaction/ReversedTransaction', label: 'Reversed Transaction Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/client/ClientList', navPath: '/reports/client', route: { path: '/reports/client/ClientList', label: 'Client List Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/client/MemberVerification', navPath: '/reports/client', route: { path: '/reports/client/MemberVerification', label: 'Member Verification Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/statement/AccountStatement', navPath: '/reports/statement', route: { path: '/reports/statement/AccountStatement', label: 'Account Statement Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/statement/MemberStatement', navPath: '/reports/statement', route: { path: '/reports/statement/MemberStatement', label: 'Member Statement Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP01', navPath: '/reports/msp', route: { path: '/reports/msp/MSP01', label: 'MSP01 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP02', navPath: '/reports/msp', route: { path: '/reports/msp/MSP02', label: 'MSP02 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP03MFI', navPath: '/reports/msp', route: { path: '/reports/msp/MSP03MFI', label: 'MSP03 MFI Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP03Type1', navPath: '/reports/msp', route: { path: '/reports/msp/MSP03Type1', label: 'MSP03 Type1 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP03Type2', navPath: '/reports/msp', route: { path: '/reports/msp/MSP03Type2', label: 'MSP03 Type2 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP04MFI', navPath: '/reports/msp', route: { path: '/reports/msp/MSP04MFI', label: 'MSP04 MFI Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP04', navPath: '/reports/msp', route: { path: '/reports/msp/MSP04', label: 'MSP04 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP05MFI', navPath: '/reports/msp', route: { path: '/reports/msp/MSP05MFI', label: 'MSP05 MFI Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP05', navPath: '/reports/msp', route: { path: '/reports/msp/MSP05', label: 'MSP05 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP06', navPath: '/reports/msp', route: { path: '/reports/msp/MSP06', label: 'MSP06 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP07', navPath: '/reports/msp', route: { path: '/reports/msp/MSP07', label: 'MSP07 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP08', navPath: '/reports/msp', route: { path: '/reports/msp/MSP08', label: 'MSP08 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP09MFI', navPath: '/reports/msp', route: { path: '/reports/msp/MSP09MFI', label: 'MSP09 MFI Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP09', navPath: '/reports/msp', route: { path: '/reports/msp/MSP09', label: 'MSP09 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP10', navPath: '/reports/msp', route: { path: '/reports/msp/MSP10', label: 'MSP10 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP10MFI', navPath: '/reports/msp', route: { path: '/reports/msp/MSP10MFI', label: 'MSP10 MFI Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
  { pattern: '/reports/msp/MSP11', navPath: '/reports/msp', route: { path: '/reports/msp/MSP11', label: 'MSP11 Report', module: 'Reports', phase: 11, status: 'interactive', permission: 'reports.view' } },
];

type CompiledChildRoute = {
  regex: RegExp;
  keys: readonly string[];
  route: AppRoute;
  navPath: string;
};

function compileChildRoute(pattern: string, route: AppRoute, navPath: string): CompiledChildRoute {
  const keys: string[] = [];
  const source = pattern.replace(/:([A-Za-z]+)/g, (_match, key: string) => {
    keys.push(key);
    return '([^/]+)';
  });
  return { regex: new RegExp(`^${source}$`), keys, route, navPath };
}

const compiledChildRoutes = childRoutes.map((child) =>
  compileChildRoute(
    child.pattern,
    child.route,
    child.navPath ?? child.route.path.split('/').slice(0, 3).join('/'),
  ));

const byPath = new Map(appRoutes.map((route) => [route.path, route]));

export type RouteMatch = {
  route: AppRoute;
  params: Readonly<Record<string, string>>;
};

export function findRoute(pathname: string): AppRoute | undefined {
  return byPath.get(pathname);
}

export function matchRoute(pathname: string): RouteMatch | undefined {
  const exact = byPath.get(pathname);
  if (exact) {
    return { route: exact, params: {} };
  }

  for (const child of compiledChildRoutes) {
    const found = child.regex.exec(pathname);
    if (!found) continue;
    const params: Record<string, string> = {};
    child.keys.forEach((key, index) => {
      params[key] = decodeURIComponent(found[index + 1]);
    });
    return { route: child.route, params };
  }

  return undefined;
}

/**
 * The sidebar entry that owns a pathname. A child screen keeps its parent
 * navigation item active, so the shell does not lose its place on add or edit.
 */
export function navPathFor(pathname: string): string {
  if (byPath.has(pathname)) {
    return pathname;
  }
  const child = compiledChildRoutes.find((candidate) => candidate.regex.test(pathname));
  return child?.navPath ?? pathname;
}
