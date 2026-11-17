/**
 * Canonical route registry.
 *
 * Paths mirror the live Wakandi navigation captured on 2026-11-17. A route is
 * `ready` only when the page has passed its acceptance gate; every other route
 * stays `planned`, is rendered as unavailable in the navigation and is not
 * routed (so no placeholder page is served).
 *
 * `permission` uses the Enterprise permission codes documented in
 * `docs/replication/SOURCE_API_INVENTORY.md`; those codes are derived from the
 * source permission names (`Client : View` becomes `clients.view`).
 */
export type RouteStatus = 'ready' | 'planned';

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
  { path: '/clients', label: 'Client', module: 'Clients', phase: 2, status: 'ready', permission: 'clients.view' },

  { path: '/account/loan-application', label: 'Applications', module: 'Accounts', phase: 4, status: 'planned', permission: 'loans.view' },
  { path: '/account/loan', label: 'Loans', module: 'Accounts', phase: 4, status: 'planned', permission: 'loans.view' },
  { path: '/account/saving', label: 'Savings', module: 'Accounts', phase: 3, status: 'planned', permission: 'savings.view' },

  { path: '/transaction/teller-transaction', label: 'Teller', module: 'Transactions', phase: 5, status: 'planned', permission: 'transactions.view' },
  { path: '/transaction/online-transaction', label: 'Online', module: 'Transactions', phase: 5, status: 'planned', permission: 'transactions.view' },
  { path: '/transaction/all-transaction', label: 'All', module: 'Transactions', phase: 5, status: 'planned', permission: 'transactions.view' },

  { path: '/accounting/chart-of-accounts', label: 'Chart of accounts', module: 'Accounting', phase: 6, status: 'planned', permission: 'accounting.view' },
  { path: '/accounting/entries', label: 'Entries', module: 'Accounting', phase: 6, status: 'planned', permission: 'accounting.view' },
  { path: '/accounting/ledger-entries', label: 'Ledger entries', module: 'Accounting', phase: 6, status: 'planned', permission: 'accounting.view' },
  { path: '/accounting/assets', label: 'Asset types', module: 'Accounting', phase: 6, status: 'planned', permission: 'accounting.view' },
  { path: '/accounting/fixed-asset', label: 'Fixed asset', module: 'Accounting', phase: 6, status: 'planned', permission: 'accounting.view' },
  { path: '/accounting/reports', label: 'Reports', module: 'Accounting', phase: 6, status: 'planned', permission: 'accounting.view' },

  { path: '/requests', label: 'Requests', module: 'Requests', phase: 7, status: 'planned', permission: 'transactions.view' },
  { path: '/messages', label: 'Messages', module: 'Messages', phase: 8, status: 'planned', permission: 'messages.view' },

  { path: '/campaigns', label: 'Run campaign', module: 'Campaigns', phase: 9, status: 'planned', permission: 'messages.view' },
  { path: '/active-campaigns', label: 'Active campaigns', module: 'Campaigns', phase: 9, status: 'planned', permission: 'messages.view' },

  { path: '/reports/loan', label: 'Loan', module: 'Reports', phase: 11, status: 'planned', permission: 'reports.view' },
  { path: '/reports/saving', label: 'Savings', module: 'Reports', phase: 11, status: 'planned', permission: 'reports.view' },
  { path: '/reports/transaction', label: 'Transactions', module: 'Reports', phase: 11, status: 'planned', permission: 'reports.view' },
  { path: '/reports/client', label: 'Client', module: 'Reports', phase: 11, status: 'planned', permission: 'reports.view' },
  { path: '/reports/msp', label: 'MSP', module: 'Reports', phase: 11, status: 'planned', permission: 'reports.view' },
  { path: '/reports/statement', label: 'Statement', module: 'Reports', phase: 11, status: 'planned', permission: 'reports.view' },

  { path: '/import/member', label: 'Member', module: 'Import', phase: 10, status: 'planned', permission: 'imports.view' },
  { path: '/import/account', label: 'Account', module: 'Import', phase: 10, status: 'planned', permission: 'imports.view' },
  { path: '/import/transaction', label: 'Transaction', module: 'Import', phase: 10, status: 'planned', permission: 'imports.view' },

  { path: '/core/wba/business-account', label: 'Business account', module: 'Business account', phase: 12, status: 'planned', permission: null },

  { path: '/settings/account', label: 'General', module: 'Settings', phase: 1, status: 'planned', permission: 'settings.organisation.view' },
  { path: '/settings/accounting-settings', label: 'Accounting', module: 'Settings', phase: 1, status: 'planned', permission: 'settings.accounting.view' },
  { path: '/settings/branch', label: 'Branches', module: 'Settings', phase: 1, status: 'planned', permission: 'settings.branch.view' },
  { path: '/settings/products', label: 'Products', module: 'Settings', phase: 1, status: 'planned', permission: 'settings.product.view' },
  { path: '/settings/policies', label: 'Policies', module: 'Settings', phase: 1, status: 'planned', permission: 'settings.policy.view' },
  { path: '/settings/auto-debit', label: 'Auto debit', module: 'Settings', phase: 1, status: 'planned', permission: 'settings.autodebit.view' },
  { path: '/settings/administrator', label: 'Users', module: 'Settings', phase: 1, status: 'planned', permission: 'settings.user.view' },
  { path: '/settings/role', label: 'Roles', module: 'Settings', phase: 1, status: 'planned', permission: 'settings.role.view' },
  { path: '/settings/service-provider', label: 'Services', module: 'Settings', phase: 1, status: 'planned', permission: null },
];

const byPath = new Map(appRoutes.map((route) => [route.path, route]));

export function findRoute(pathname: string): AppRoute | undefined {
  return byPath.get(pathname);
}
