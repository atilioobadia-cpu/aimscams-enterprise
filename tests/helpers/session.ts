import type { Page } from '@playwright/test';

export const ALL_PERMISSIONS = [
  'dashboard.members.view', 'clients.view', 'clients.edit', 'loans.view', 'loans.edit',
  'savings.view', 'savings.create', 'savings.edit', 'savings.delete',
  'shares.view', 'shares.create', 'shares.edit',
  'transactions.view', 'transactions.create', 'transactions.approve', 'transactions.reverse',
  'accounting.view', 'accounting.entries.create', 'messages.view', 'reports.view',
  'imports.view', 'imports.create', 'imports.execute',
  'settings.organisation.view', 'settings.organisation.edit', 'settings.accounting.view',
  'settings.branch.view', 'settings.branch.create', 'settings.branch.edit', 'settings.branch.delete',
  'settings.product.view', 'settings.product.create', 'settings.product.edit',
  'settings.product.delete', 'settings.policy.view', 'settings.autodebit.view',
  'settings.user.view', 'settings.role.view',
] as const;

type SignedInOptions = { userId?: string; name?: string; fullName?: string; email?: string | null; permissions?: readonly string[] };

/** Match client list/detail APIs without swallowing the registration-options endpoint. */
export function isClientRecordUrl(url: URL) {
  const path = url.pathname;
  return path === '/api/clients' || (/^\/api\/clients\/[^/]+$/.test(path) && path !== '/api/clients/registration-options');
}

const organisationSettings = {
  name: 'Synthetic credit union', description: 'Synthetic development data', address: '1 Synthetic street',
  registrationNumber: 'REG-001', licenceNumber: 'LIC-001', taxNumber: 'TIN-001',
  moduleTypeName: 'Synthetic module', mode: 'Development', stage: 1, kycStatus: 1, wakandiId: 'SYN-001', mpin: '0000',
};
const accountingSettings = { decimalPlaces: 2, countryId: 1, taxPercentage: 0, taxAmount: 0, currencySymbol: 'TZS', currencyFormat: '#,##0.00', dateFormat: 'yyyy-MM-dd', timezone: 'Africa/Dar_es_Salaam' };
const ledger = { id: 'ledger-1', code: 'GL-001', name: 'Synthetic ledger' };
const loanProductDetail = { id: 'loan-product-1', name: 'Synthetic loan product', status: 'Active', loanType: 'Synthetic', minimumLoanAmount: 100000, maximumLoanAmount: 1000000, interestRate: 12, interestRateType: 'Fixed', tenureMin: 1, tenureMax: 12, tenureUnit: 'Months' };
const savingsProductDetail = { id: 'savings-product-1', name: 'Synthetic savings product', type: 'Savings', description: 'Synthetic development data', minimumBalance: 1000, minimumTransactionAmount: 1000, maximumTransactionAmount: 1000000, permission: 'Client', allowedAsGuarantor: true, allowedAsCollateral: true, primaryAccount: false, allowedMultipleAccounts: false, allowInterestPayout: false };
const loanAccountDetail = { id: 'loan-1', accountNumber: 'LN-001', clientId: 'client-1', memberName: 'Synthetic member', productId: 'loan-product-1', productName: 'Synthetic loan product', loanOfficerName: 'Synthetic officer', loanAmount: 5000, balance: 4500, disbursedPrincipalMinorUnits: 500000, repaidPrincipalMinorUnits: 50000, principalMinor: 500000, outstandingMinor: 450000, status: 'Active', createdAt: '2026-11-01T08:00:00Z' };
const loanApplicationDetail = { id: 'application-1', memberName: 'Synthetic member', productName: 'Synthetic loan product', loanOfficerName: 'Synthetic officer', stage: 'Review', status: 'Pending', tenure: 12, tenurePeriod: 'Months', createdDate: '2026-11-01T08:00:00Z', loanAmount: 500000 };

type DashboardChartFixture = {
  kind: 'bar' | 'line' | 'donut';
  state: 'empty' | 'ready' | 'unavailable';
  labels: string[];
  series: { label: string; values: string[]; format: 'count' | 'minor-units'; color?: string | null }[];
  emptyMessage: string | null;
  reason?: string | null;
};

export function emptyDashboardReport() {
  const zeroMetric = (format: 'count' | 'minor-units' = 'count') => ({ state: 'ready' as const, value: '0', format, reason: null });
  const emptyChart = (kind: 'bar' | 'line' | 'donut'): DashboardChartFixture => ({ kind, state: 'empty', labels: [], series: [], emptyMessage: '0' });
  return {
    generatedAtUtc: '2026-01-01T00:00:00.000Z',
    metrics: {
      totalMembers: zeroMetric(),
      activeMembers: zeroMetric(),
      newMembersThisMonth: zeroMetric(),
      membersWithActiveLoans: zeroMetric(),
      clientsWithOverdueLoanAccounts: zeroMetric(),
      outstandingLoanPrincipal: zeroMetric('minor-units'),
      principalInArrears: zeroMetric('minor-units'),
      loansDisbursed: zeroMetric(),
      amountDisbursedMinor: zeroMetric('minor-units'),
      loanApplicationsRecorded: zeroMetric(),
      totalDefaults: zeroMetric(),
    },
    charts: {
      fundsInVsFundsOut: emptyChart('bar'),
      totalSavingsSharesLoans: emptyChart('bar'),
      riskSnapshotParBuckets: emptyChart('bar'),
      memberGrowth: emptyChart('line'),
      memberActivity: emptyChart('donut'),
      loanParticipation: emptyChart('donut'),
      loanDisbursementTrends: emptyChart('line'),
      loanDisbursementsByProduct: emptyChart('bar'),
      loanApplicationsByStage: emptyChart('bar'),
      loanTransactionsAmount: emptyChart('bar'),
      defaultsByLoanProduct: emptyChart('bar'),
      portfolioAtRisk: emptyChart('bar'),
    },
    filterOptions: { branches: [], products: [], clientTypes: [], genders: [], ages: [] },
  };
}

function syntheticResponse(pathname: string): unknown {
  if (pathname === '/api/auth/me') return { authenticated: true, userId: 'synthetic-user', name: 'Synthetic staff', email: 'staff@example.invalid', permissions: [...ALL_PERMISSIONS] };
  if (pathname === '/api/clients/registration-options') return {
    branches: [
      { id: 'branch-1', name: 'Main Branch', isDefault: true },
      { id: 'branch-2', name: 'Arusha Branch', isDefault: false },
    ],
    membershipPolicies: [
      { id: 'policy-individual', name: 'Synthetic individual policy', memberType: 'Individual', status: 'Active' },
      { id: 'policy-group', name: 'Synthetic group policy', memberType: 'Group', status: 'Active' },
    ],
    groups: [
      { id: 'group-1', name: 'Synthetic group one' },
      { id: 'group-2', name: 'Synthetic group two' },
    ],
    nextMemberNo: 'SYN-M-001',
    nextReferenceNo: 'SYN-R-001',
  };
  if (pathname === '/api/dashboard/members') return { totalMembers: '0', activeMembers: '0' };
  if (pathname === '/api/dashboard/reports') return emptyDashboardReport();
  if (pathname === '/api/messages/status') return {
    email: { ready: false, provider: null, status: 'Unavailable' },
    sms: { ready: false, provider: null, status: 'Unavailable' },
  };
  if (pathname === '/api/settings/account') return organisationSettings;
  if (pathname === '/api/settings/account/online-collection') return { preferredSavingProductName: 'Synthetic savings product' };
  if (pathname === '/api/accounting/settings') return accountingSettings;
  if (pathname === '/api/accounting/cob/status') return { currentBusinessDate: '2026-12-31', cobStatus: 'IDLE', lastCobCompletedAt: null, latestRun: null, latestSteps: [] };
  if (pathname.startsWith('/api/accounting/ledgers')) return [ledger];
  if (pathname === '/api/settings/roles/details') return [{ id: 'role-1', name: 'Admin', displayName: 'Administrator', description: 'Synthetic role', permissions: [...ALL_PERMISSIONS] }];
  if (pathname === '/api/settings/roles') return ['Admin'];
  if (/^\/api\/settings\/loan-products\/[^/]+$/.test(pathname)) return loanProductDetail;
  if (/^\/api\/settings\/savings-products\/[^/]+$/.test(pathname)) return savingsProductDetail;
  if (/^\/api\/access\/loan-accounts\/[^/]+$/.test(pathname)) return loanAccountDetail;
  if (/^\/api\/access\/loan-applications\/[^/]+$/.test(pathname)) return loanApplicationDetail;
  if (pathname.startsWith('/api/')) return [];
  return {};
}

export async function mockSignedIn(page: Page, options: SignedInOptions = {}) {
  const permissions = options.permissions ?? ALL_PERMISSIONS;
  const email = options.email === undefined ? 'staff@example.invalid' : options.email;
  const isApiUrl = (url: URL) => url.pathname.startsWith('/api/');
  await page.route(isApiUrl, (route) => route.fulfill({ json: syntheticResponse(new URL(route.request().url()).pathname) }));
  await page.route((url) => isApiUrl(url) && url.pathname === '/api/auth/me', (route) => route.fulfill({
    json: { authenticated: true, userId: options.userId ?? 'synthetic-user', name: options.name ?? 'Synthetic staff', ...(options.fullName ? { fullName: options.fullName } : {}), ...(email ? { email } : {}), permissions: [...permissions] },
  }));
}

export async function mockSignedOut(page: Page) {
  await page.route((url) => url.pathname === '/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }));
}
