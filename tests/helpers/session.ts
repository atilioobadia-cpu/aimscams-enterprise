import type { Page } from '@playwright/test';

/**
 * Permission codes granted to the synthetic signed-in staff user in tests.
 * They mirror the Enterprise codes in `src/routing/routes.ts`.
 */
export const ALL_PERMISSIONS = [
  'dashboard.members.view',
  'clients.view',
  'loans.view',
  'loans.edit',
  'savings.view',
  'savings.create',
  'savings.edit',
  'savings.delete',
  'transactions.view',
  'accounting.view',
  'messages.view',
  'reports.view',
  'imports.view',
  'settings.organisation.view',
  'settings.accounting.view',
  'settings.branch.view',
  'settings.branch.create',
  'settings.branch.edit',
  'settings.product.view',
  'settings.product.create',
  'settings.product.edit',
  'settings.product.delete',
  'settings.policy.view',
  'settings.autodebit.view',
  'settings.user.view',
  'settings.role.view',
] as const;

type SignedInOptions = {
  name?: string;
  email?: string | null;
  permissions?: readonly string[];
};

const organisationSettings = {
  name: 'Synthetic credit union',
  description: 'Synthetic development data',
  address: '1 Synthetic street',
  registrationNumber: 'REG-001',
  licenceNumber: 'LIC-001',
  taxNumber: 'TIN-001',
  moduleTypeName: 'Synthetic module',
  mode: 'Development',
  stage: 1,
  kycStatus: 1,
  wakandiId: 'SYN-001',
  mpin: '0000',
};

const accountingSettings = {
  decimalPlaces: 2,
  countryId: 1,
  taxPercentage: 0,
  taxAmount: 0,
  currencySymbol: 'TZS',
  currencyFormat: '#,##0.00',
  dateFormat: 'yyyy-MM-dd',
  timezone: 'Africa/Dar_es_Salaam',
};

const ledger = {
  id: 'ledger-1',
  code: 'GL-001',
  name: 'Synthetic ledger',
};

const loanProductDetail = {
  id: 'loan-product-1',
  name: 'Synthetic loan product',
  status: 'Active',
  loanType: 'Synthetic',
  minimumLoanAmount: 100000,
  maximumLoanAmount: 1000000,
  interestRate: 12,
  interestRateType: 'Fixed',
  tenureMin: 1,
  tenureMax: 12,
  tenureUnit: 'Months',
};

const savingsProductDetail = {
  id: 'savings-product-1',
  name: 'Synthetic savings product',
  type: 'Savings',
  description: 'Synthetic development data',
  minimumBalance: 1000,
  minimumTransactionAmount: 1000,
  maximumTransactionAmount: 1000000,
  permission: 'Client',
  allowedAsGuarantor: true,
  allowedAsCollateral: true,
  primaryAccount: false,
  allowedMultipleAccounts: false,
  allowInterestPayout: false,
};

const loanAccountDetail = {
  id: 'loan-1',
  accountNumber: 'LN-001',
  clientId: 'client-1',
  productId: 'loan-product-1',
  principalMinor: 500000,
  outstandingMinor: 450000,
  status: 'Active',
  createdAt: '2026-11-01T08:00:00Z',
};

const loanApplicationDetail = {
  id: 'application-1',
  memberName: 'Synthetic member',
  productName: 'Synthetic loan product',
  loanOfficerName: 'Synthetic officer',
  stage: 'Review',
  status: 'Pending',
  tenure: 12,
  tenurePeriod: 'Months',
  createdDate: '2026-11-01T08:00:00Z',
  loanAmount: 500000,
};

/**
 * Empty report shape used only by mocked browser tests. The real dashboard
 * reads every value from GET /api/dashboard/reports; these fixtures stand in
 * for that response so tests do not depend on a running backend.
 */
export function emptyDashboardReport() {
  const zeroMetric = (format: 'count' | 'minor-units' = 'count') => ({
    state: 'ready', value: '0', format, reason: null,
  });
  const zeroSeries = (length: number, label: string, format: 'count' | 'minor-units' = 'count') => ({
    state: 'ready',
    labels: Array.from({ length }, (_, index) => `M${index + 1}`),
    series: [{ label, values: Array.from({ length }, () => '0'), format }],
    reason: null,
  });
  const emptyChart = (reason: string) => ({
    state: 'ready', labels: [], series: [], reason,
  });

  return {
    generatedAtUtc: '2026-01-01T00:00:00.000Z',
    metrics: {
      totalMembers: zeroMetric(),
      activeMembers: zeroMetric(),
      newMembersThisMonth: zeroMetric(),
      membersWithActiveLoans: zeroMetric(),
      clientsWithOverdueLoanAccounts: zeroMetric(),
      loansDisbursed: zeroMetric(),
      amountDisbursedMinor: zeroMetric('minor-units'),
      loanApplicationsRecorded: zeroMetric(),
    },
    charts: {
      membersGrowth: zeroSeries(12, 'Members'),
      loanDisbursementsByMonth: zeroSeries(6, 'Disbursed', 'minor-units'),
      loanDisbursementsByProduct: emptyChart('No disbursed loans in scope.'),
      loanApplicationStages: emptyChart('No loan applications in scope.'),
      clientsByStatus: emptyChart('No clients in scope.'),
    },
    unavailable: [],
  };
}

function syntheticResponse(pathname: string): unknown {
  if (pathname === '/api/auth/me') {
    return { authenticated: true, userId: 'synthetic-user', name: 'Synthetic staff', email: 'staff@example.invalid', permissions: [...ALL_PERMISSIONS] };
  }
  if (pathname === '/api/dashboard/members') return { totalMembers: '0', activeMembers: '0' };
  if (pathname === '/api/dashboard/reports') return emptyDashboardReport();
  if (pathname === '/api/settings/account') return organisationSettings;
  if (pathname === '/api/settings/account/online-collection') {
    return { preferredSavingProductName: 'Synthetic savings product' };
  }
  if (pathname === '/api/accounting/settings') return accountingSettings;
  if (pathname.startsWith('/api/accounting/ledgers')) return [ledger];
  if (pathname === '/api/settings/roles/details') {
    return [{ id: 'role-1', name: 'Admin', displayName: 'Administrator', description: 'Synthetic role', permissions: [...ALL_PERMISSIONS] }];
  }
  if (pathname === '/api/settings/roles') return ['Admin'];
  if (/^\/api\/settings\/loan-products\/[^/]+$/.test(pathname)) return loanProductDetail;
  if (/^\/api\/settings\/savings-products\/[^/]+$/.test(pathname)) return savingsProductDetail;
  if (/^\/api\/access\/loan-accounts\/[^/]+$/.test(pathname)) return loanAccountDetail;
  if (/^\/api\/access\/loan-applications\/[^/]+$/.test(pathname)) return loanApplicationDetail;
  if (pathname.startsWith('/api/')) return [];
  return {};
}

/**
 * Answers every API probe the shell and system pages make while signed in.
 * Register this before any test-specific route so the specific handler wins
 * (Playwright matches the most recently registered route first).
 */
export async function mockSignedIn(page: Page, options: SignedInOptions = {}) {
  const permissions = options.permissions ?? ALL_PERMISSIONS;
  const email = options.email === undefined ? 'staff@example.invalid' : options.email;

  // Match only real API paths: the Vite dev server also serves /src/api/client.ts,
  // which a broad **/api/** glob would replace with JSON and prevent the app loading.
  const isApiUrl = (url: URL) => url.pathname.startsWith('/api/');

  await page.route(isApiUrl, (route) => route.fulfill({
    json: syntheticResponse(new URL(route.request().url()).pathname),
  }));
  await page.route(
    (url) => isApiUrl(url) && url.pathname === '/api/auth/me',
    (route) => route.fulfill({
      json: {
        authenticated: true,
        userId: 'synthetic-user',
        name: options.name ?? 'Synthetic staff',
        ...(email ? { email } : {}),
        permissions: [...permissions],
      },
    }),
  );
}

export async function mockSignedOut(page: Page) {
  await page.route(
    (url) => url.pathname === '/api/auth/me',
    (route) => route.fulfill({ json: { authenticated: false } }),
  );
}
