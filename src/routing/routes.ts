/**
 * Canonical route registry.
 *
 * Paths mirror the live Wakandi navigation captured on 2026-11-17.
 *
 * - `ready`: the page has passed its acceptance gate.
 * - `interactive`: the page is reachable and usable with clearly labeled
 *   synthetic development data, but it has not passed the acceptance gate.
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
  { path: '/clients', label: 'Client', module: 'Clients', phase: 2, status: 'ready', permission: 'clients.view' },

  { path: '/account/loan-application', label: 'Applications', module: 'Accounts', phase: 4, status: 'ready', permission: 'loans.view' },
  { path: '/account/loan', label: 'Loans', module: 'Accounts', phase: 4, status: 'ready', permission: 'loans.view' },
  { path: '/account/saving', label: 'Savings', module: 'Accounts', phase: 3, status: 'ready', permission: 'savings.view' },

  { path: '/transaction/teller-transaction', label: 'Teller', module: 'Transactions', phase: 5, status: 'interactive', permission: 'transactions.view' },
  { path: '/transaction/online-transaction', label: 'Online', module: 'Transactions', phase: 5, status: 'interactive', permission: 'transactions.view' },
  { path: '/transaction/all-transaction', label: 'All', module: 'Transactions', phase: 5, status: 'interactive', permission: 'transactions.view' },

  { path: '/accounting/chart-of-accounts', label: 'Chart of accounts', module: 'Accounting', phase: 6, status: 'interactive', permission: 'accounting.view' },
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
    pattern: '/account/loan-application/edit/:id',
    route: { path: '/account/loan-application/edit/:id', label: 'Edit application', module: 'Accounts', phase: 4, status: 'ready', permission: 'loans.edit' },
  },
  {
    pattern: '/settings/products/loan/new',
    navPath: '/settings/products',
    route: { path: '/settings/products/loan/new', label: 'New loan product', module: 'Settings', phase: 1, status: 'interactive', permission: 'settings.product.view' },
  },
  {
    pattern: '/settings/products/loan/:id/edit',
    navPath: '/settings/products',
    route: { path: '/settings/products/loan/:id/edit', label: 'Edit loan product', module: 'Settings', phase: 1, status: 'interactive', permission: 'settings.product.view' },
  },
  {
    pattern: '/settings/products/savings/new',
    navPath: '/settings/products',
    route: { path: '/settings/products/savings/new', label: 'New savings product', module: 'Settings', phase: 1, status: 'interactive', permission: 'settings.product.view' },
  },
  {
    pattern: '/settings/products/savings/:id/edit',
    navPath: '/settings/products',
    route: { path: '/settings/products/savings/:id/edit', label: 'Edit savings product', module: 'Settings', phase: 1, status: 'interactive', permission: 'settings.product.view' },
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
