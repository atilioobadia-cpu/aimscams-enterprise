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
  { path: '/transaction/teller-transaction', title: 'Teller transactions', permission: 'transactions.view' },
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
  { path: '/transaction/teller-transaction', group: 'Transactions' },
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
  sectionRole?: 'dialog' | 'group' | 'list' | 'region';
};

/** The nine registered child screens that are intentionally absent from the sidebar. */
export const childRouteExpectations: readonly ChildRouteExpectation[] = [
  { path: '/settings/branch/add', title: 'Add branch', level: 2, sectionRole: 'list', section: 'Branch steps' },
  { path: '/settings/branch/edit/branch-1', title: 'Synthetic branch', level: 2, sectionRole: 'list', section: 'Branch steps' },
  { path: '/account/loan/loan-1', title: 'LN-001', sectionRole: 'region', section: 'Loan details' },
  { path: '/account/loan/edit/loan-1', title: 'Edit loan', sectionRole: 'region', section: 'Edit loan' },
  { path: '/account/loan-application/edit/application-1', title: 'Edit loan application', sectionRole: 'region', section: 'Edit loan application' },
  { path: '/settings/products/loan/new', title: 'Create loan product', level: 2, sectionRole: 'dialog', section: 'Create loan product' },
  { path: '/settings/products/loan/loan-product-1/edit', title: 'Edit loan product', level: 2, sectionRole: 'dialog', section: 'Edit loan product' },
  { path: '/settings/products/savings/new', title: 'Create savings product', level: 2, sectionRole: 'dialog', section: 'Create savings product' },
  { path: '/settings/products/savings/savings-product-1/edit', title: 'Edit savings product', level: 2, sectionRole: 'dialog', section: 'Edit savings product' },
];

export type WorkspaceExpectation = {
  path: string;
  title: string;
  source: 'local' | 'readOnly';
  newLabel?: string;
};

/** System workspaces backed by synthetic local or read-only development data. */
export const workspaceExpectations: readonly WorkspaceExpectation[] = [
  { path: '/accounting/chart-of-accounts', title: 'Chart of accounts', source: 'local', newLabel: 'New ledger' },
  { path: '/accounting/entries', title: 'Entries', source: 'readOnly' },
  { path: '/accounting/ledger-entries', title: 'Ledger entries', source: 'readOnly' },
  { path: '/accounting/assets', title: 'Asset types', source: 'local', newLabel: 'New asset type' },
  { path: '/accounting/fixed-asset', title: 'Fixed assets', source: 'readOnly' },
  { path: '/accounting/reports', title: 'Accounting reports', source: 'readOnly' },
  { path: '/requests', title: 'Requests', source: 'local', newLabel: 'New request' },
  { path: '/messages', title: 'Messages', source: 'local', newLabel: 'New message' },
  { path: '/campaigns', title: 'Run campaign', source: 'local', newLabel: 'New campaign' },
  { path: '/active-campaigns', title: 'Active campaigns', source: 'readOnly' },
  { path: '/reports/loan', title: 'Loan reports', source: 'readOnly' },
  { path: '/reports/saving', title: 'Savings reports', source: 'readOnly' },
  { path: '/reports/transaction', title: 'Transaction reports', source: 'readOnly' },
  { path: '/reports/client', title: 'Client reports', source: 'readOnly' },
  { path: '/reports/msp', title: 'MSP reports', source: 'readOnly' },
  { path: '/reports/statement', title: 'Statement reports', source: 'readOnly' },
  { path: '/import/member', title: 'Member import', source: 'local', newLabel: 'New member import' },
  { path: '/import/account', title: 'Account import', source: 'local', newLabel: 'New account import' },
  { path: '/import/transaction', title: 'Transaction import', source: 'readOnly' },
  { path: '/core/wba/business-account', title: 'Business account', source: 'local', newLabel: 'New business account' },
  { path: '/transaction/teller-transaction', title: 'Teller transactions', source: 'readOnly' },
  { path: '/transaction/online-transaction', title: 'Online transactions', source: 'readOnly' },
  { path: '/transaction/all-transaction', title: 'All transactions', source: 'readOnly' },
  { path: '/settings/policies', title: 'Policies', source: 'local', newLabel: 'New policy' },
  { path: '/settings/auto-debit', title: 'Auto debit', source: 'local', newLabel: 'New auto debit rule' },
  { path: '/settings/service-provider', title: 'Services', source: 'local', newLabel: 'New service' },
];

export const localSourceLabel = 'Synthetic development data · local';
export const readOnlySourceLabel = 'Synthetic development data · read-only';
