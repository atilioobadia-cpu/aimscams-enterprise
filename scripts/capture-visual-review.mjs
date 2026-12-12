/**
 * Capture a fresh, synthetic-data visual review pack from the running Vite app.
 *
 * This script does not call a backend. It fulfils every /api request with
 * deterministic synthetic fixtures so the rendered layouts can be reviewed
 * without real member, staff, tenant or financial data. It is browser evidence
 * only: it does not prove backend persistence, permissions, or accounting.
 */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = process.env.VISUAL_REVIEW_BASE_URL ?? 'http://127.0.0.1:4177';
const OUTPUT_DIR = path.resolve('evidence/visual-review-2026-11-28');

const ALL_PERMISSIONS = [
  'dashboard.members.view', 'clients.view', 'loans.view', 'loans.edit',
  'savings.view', 'savings.create', 'savings.edit', 'savings.delete',
  'transactions.view', 'transactions.create', 'transactions.approve', 'transactions.reverse',
  'accounting.view', 'accounting.entries.create', 'messages.view', 'reports.view',
  'imports.view', 'imports.create', 'imports.execute',
  'settings.organisation.view', 'settings.accounting.view', 'settings.branch.view',
  'settings.branch.create', 'settings.branch.edit', 'settings.branch.delete',
  'settings.product.view', 'settings.product.create', 'settings.product.edit',
  'settings.product.delete', 'settings.policy.view', 'settings.autodebit.view',
  'settings.user.view', 'settings.role.view',
];

const zeroMetric = (format = 'count') => ({ state: 'ready', value: '0', format, reason: null });
const emptyChart = (kind) => ({ kind, state: 'empty', labels: [], series: [], emptyMessage: '0' });
const dashboardReport = {
  generatedAtUtc: '2026-01-01T00:00:00.000Z',
  metrics: {
    totalMembers: zeroMetric(), activeMembers: zeroMetric(), newMembersThisMonth: zeroMetric(),
    membersWithActiveLoans: zeroMetric(), clientsWithOverdueLoanAccounts: zeroMetric(),
    outstandingLoanPrincipal: zeroMetric('minor-units'), principalInArrears: zeroMetric('minor-units'),
    loansDisbursed: zeroMetric(), amountDisbursedMinor: zeroMetric('minor-units'),
    loanApplicationsRecorded: zeroMetric(),
  },
  charts: {
    fundsInVsFundsOut: emptyChart('bar'), totalSavingsSharesLoans: emptyChart('bar'),
    riskSnapshotParBuckets: emptyChart('bar'), memberGrowth: emptyChart('line'),
    memberActivity: emptyChart('donut'), loanParticipation: emptyChart('donut'),
    loanDisbursementTrends: emptyChart('line'), loanDisbursementsByProduct: emptyChart('bar'),
    loanApplicationsByStage: emptyChart('bar'), loanTransactionsAmount: emptyChart('bar'),
    defaultsByLoanProduct: emptyChart('bar'), portfolioAtRisk: emptyChart('bar'),
  },
};

const postedTransaction = {
  id: 'transaction-posted', institutionId: 'institution-synthetic', branchId: 'branch-main',
  number: 'TXN-0001', type: 'Savings Deposit', category: 'Client Transaction', status: 'POSTED',
  amountMinorUnits: 50000, currency: 'TZS', feeMinorUnits: 0, taxMinorUnits: 0,
  reference: 'REF-0001', narration: 'Synthetic deposit one', valueDate: '2026-11-27',
  sourceReference: 'SRC-0001', makerUserId: 'maker-synthetic', checkerUserId: 'checker-synthetic',
  postedAt: '2026-11-27T10:00:00Z', reversalOfId: null, reversedById: null,
  createdAt: '2026-11-27T09:00:00Z',
};
const pendingTransaction = {
  ...postedTransaction, id: 'transaction-pending', number: 'TXN-0002', status: 'PENDING_APPROVAL',
  sourceReference: 'SRC-0002', narration: 'Synthetic deposit two', checkerUserId: null, postedAt: null,
};
const rejectedTransaction = {
  ...postedTransaction, id: 'transaction-rejected', number: 'TXN-0003', status: 'REJECTED',
  sourceReference: 'SRC-0003', narration: 'Synthetic deposit three', checkerUserId: 'checker-synthetic',
  postedAt: null,
};
const transactions = [postedTransaction, pendingTransaction, rejectedTransaction];

const journalLines = [
  {
    id: 'journal-1', entryNumber: 'JE-0001', transactionNumber: 'TXN-0001',
    transactionType: 'Savings Deposit', postingDate: '2026-11-27', ledgerCode: '1002',
    ledgerName: 'Cash on hand', debitMinorUnits: 50000, creditMinorUnits: 0,
    memo: 'Synthetic deposit one',
  },
  {
    id: 'journal-2', entryNumber: 'JE-0001', transactionNumber: 'TXN-0001',
    transactionType: 'Savings Deposit', postingDate: '2026-11-27', ledgerCode: '2201',
    ledgerName: 'Member savings', debitMinorUnits: 0, creditMinorUnits: 50000,
    memo: 'Synthetic deposit one',
  },
];
const reconciliation = [
  {
    ledgerId: 'ledger-cash', ledgerCode: '1002', ledgerName: 'Cash on hand',
    debitMinorUnits: 50000, creditMinorUnits: 0, netMinorUnits: 50000,
    journalNetMinorUnits: 50000, varianceMinorUnits: 0,
  },
  {
    ledgerId: 'ledger-savings', ledgerCode: '2201', ledgerName: 'Member savings',
    debitMinorUnits: 0, creditMinorUnits: 50000, netMinorUnits: -50000,
    journalNetMinorUnits: -50000, varianceMinorUnits: 0,
  },
];
const importBatch = {
  id: 'batch-synthetic', fileName: 'synthetic-transactions.csv', reference: 'IMP-0001',
  status: 'PREVIEW', totalRows: 2, validRows: 1, invalidRows: 1, importedRows: 0,
  createdAt: '2026-11-27T09:00:00Z', completedAt: null, errors: [],
  rows: [
    {
      id: 'row-1', rowNumber: 2, sourceReference: 'SRC-1001', type: 'Savings Deposit',
      category: 'Client Transaction', amountMinorUnits: 50000, currency: 'TZS',
      debitLedgerCode: '1002', creditLedgerCode: '2201', valueDate: '2026-11-27',
      reference: 'REF-1001', narration: 'Valid synthetic row', feeMinorUnits: 0,
      taxMinorUnits: 0, status: 'VALID', errors: [], transactionId: null,
    },
    {
      id: 'row-2', rowNumber: 3, sourceReference: 'SRC-1002', type: 'Savings Deposit',
      category: 'Client Transaction', amountMinorUnits: 25000, currency: 'TZS',
      debitLedgerCode: '9999', creditLedgerCode: '2201', valueDate: '2026-11-27',
      reference: 'REF-1002', narration: 'Invalid synthetic row', feeMinorUnits: 0,
      taxMinorUnits: 0, status: 'INVALID',
      errors: ['Debit ledger code was not found in the active chart of accounts.'],
      transactionId: null,
    },
  ],
};
const postingOptions = {
  ledgers: [
    { id: 'ledger-cash', code: '1002', name: 'Cash on hand', groupType: 'Asset' },
    { id: 'ledger-savings', code: '2201', name: 'Member savings', groupType: 'Liability' },
    { id: 'ledger-income', code: '4100', name: 'Service income', groupType: 'Income' },
    { id: 'ledger-generic', code: 'GL-001', name: 'Synthetic ledger', groupType: 'Asset' },
  ],
  cashBankAccounts: [{ id: 'cash-1', accountNumber: 'CASH-001', name: 'Main till', type: 'Cash', accountCode: '1002' }],
  taxRates: [],
  interBranchLedgerId: null,
};
const chartGroups = [
  { id: 'group-assets', name: 'Assets', code: '1000', groupType: 'Asset', parentGroupId: null, sortOrder: 1 },
];
const chartLedgers = [
  {
    id: 'ledger-cash', name: 'Synthetic ledger', code: 'GL-001', groupId: 'group-assets',
    description: null, isActive: true, openingBalanceMinorUnits: 100000, openingBalanceDc: 'Debit',
  },
];

function syntheticPayload(pathname) {
  if (pathname === '/api/auth/me') {
    return { authenticated: true, userId: 'synthetic-user', name: 'Synthetic staff', email: 'staff@example.invalid', permissions: [...ALL_PERMISSIONS] };
  }
  if (pathname === '/api/dashboard/members') return { totalMembers: '0', activeMembers: '0' };
  if (pathname === '/api/dashboard/reports') return dashboardReport;
  if (pathname === '/api/settings/account') {
    return {
      name: 'Synthetic credit union', description: 'Synthetic development data', address: '1 Synthetic street',
      registrationNumber: 'REG-001', licenceNumber: 'LIC-001', taxNumber: 'TIN-001',
      moduleTypeName: 'Synthetic module', mode: 'Development', stage: 1, kycStatus: 1,
      wakandiId: 'SYN-001', mpin: '0000',
    };
  }
  if (pathname === '/api/accounting/settings') {
    return { decimalPlaces: 2, countryId: 1, taxPercentage: 0, taxAmount: 0, currencySymbol: 'TZS', currencyFormat: '#,##0.00', dateFormat: 'yyyy-MM-dd', timezone: 'Africa/Dar_es_Salaam' };
  }
  if (pathname === '/api/clients/registration-options') {
    return {
      branches: [
        { id: 'branch-main', name: 'Main Branch', isDefault: true },
        { id: 'branch-arusha', name: 'Arusha Branch', isDefault: false },
      ],
      membershipPolicies: [{ id: 'policy-individual', name: 'Synthetic individual policy', memberType: 'Individual', status: 'Active' }],
      groups: [{ id: 'group-1', name: 'Synthetic group one' }],
      nextMemberNo: 'SYN-M-001', nextReferenceNo: 'SYN-R-001',
    };
  }
  if (pathname === '/api/transactions/posting-options') return postingOptions;
  if (pathname === '/api/transactions/requests') return [pendingTransaction];
  if (pathname === '/api/transactions') return transactions;
  if (pathname.startsWith('/api/transactions/')) return pendingTransaction;
  if (pathname === '/api/accounting/journal-lines') return journalLines;
  if (pathname === '/api/accounting/reconciliation') return reconciliation;
  if (pathname === '/api/accounting/groups') return chartGroups;
  if (pathname === '/api/accounting/ledgers') return chartLedgers;
  if (pathname === '/api/accounting/cash-bank-accounts') return postingOptions.cashBankAccounts;
  if (pathname === '/api/imports/transactions' || pathname.startsWith('/api/imports/transactions/')) return [importBatch];
  if (pathname === '/api/settings/roles') return ['Administrator'];
  if (pathname === '/api/settings/roles/details') return [{ id: 'role-1', name: 'Administrator', displayName: 'Administrator', description: 'Synthetic role', permissions: [...ALL_PERMISSIONS] }];
  if (pathname.startsWith('/api/')) return [];
  return {};
}

const PAGE_CAPTURES = [
  { name: 'dashboard', path: '/dashboard' },
  { name: 'teller', path: '/transaction/teller-transaction' },
  { name: 'all-transactions', path: '/transaction/all-transaction' },
  { name: 'requests', path: '/requests' },
  { name: 'online-transaction', path: '/transaction/online-transaction' },
  { name: 'import-transaction', path: '/import/transaction' },
  { name: 'chart-of-accounts', path: '/accounting/chart-of-accounts' },
  { name: 'accounting-entries', path: '/accounting/entries' },
  { name: 'accounting-ledger-entries', path: '/accounting/ledger-entries' },
  { name: 'accounting-journal-book', path: '/accounting/reports/JournalBook' },
  { name: 'accounting-reconciliation', path: '/accounting/reports/Reconciliation' },
];

async function capture() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const browser = await chromium.launch({ channel: 'chromium' });
  const results = [];
  const consoleEvents = [];
  try {
    for (const viewport of [
      { label: 'desktop', width: 1366, height: 768 },
      { label: 'mobile', width: 320, height: 720 },
    ]) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
      const page = await context.newPage();
      page.on('console', (message) => {
        if (message.type() === 'error') consoleEvents.push({ viewport: viewport.label, type: 'console.error', text: message.text() });
      });
      page.on('pageerror', (error) => consoleEvents.push({ viewport: viewport.label, type: 'pageerror', text: error.message }));
      await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
        const url = new URL(route.request().url());
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(syntheticPayload(url.pathname)) });
      });
      for (const capture of PAGE_CAPTURES) {
        const result = { viewport: viewport.label, name: capture.name, path: capture.path, status: 'captured' };
        try {
          await page.goto(`${BASE_URL}${capture.path}`, { waitUntil: 'networkidle', timeout: 60000 });
          await page.waitForFunction(() => (document.querySelector('#root')?.textContent ?? '').trim().length > 0, undefined, { timeout: 15000 });
          await page.waitForTimeout(250);
          const file = path.join(OUTPUT_DIR, `${viewport.label}-${capture.name}.png`);
          await page.screenshot({ path: file, fullPage: true });
          result.file = path.relative(process.cwd(), file).replaceAll('\\', '/');
          result.rootTextLength = await page.locator('#root').evaluate((root) => (root.textContent ?? '').trim().length);
        } catch (error) {
          result.status = 'failed';
          result.error = error instanceof Error ? error.message : String(error);
        }
        results.push(result);
      }

      if (viewport.label === 'desktop') {
        try {
          await page.goto(`${BASE_URL}/transaction/teller-transaction`, { waitUntil: 'networkidle', timeout: 60000 });
          await page.getByRole('button', { name: 'General Ledger', exact: true }).click();
          await page.getByRole('button', { name: 'Journal Entry', exact: true }).click();
          const dialog = page.getByRole('dialog', { name: 'Journal Entry' });
          await dialog.waitFor({ state: 'visible', timeout: 10000 });
          const file = path.join(OUTPUT_DIR, 'desktop-journal-entry-dialog.png');
          await page.screenshot({ path: file });
          results.push({ viewport: viewport.label, name: 'journal-entry-dialog', status: 'captured', file: path.relative(process.cwd(), file).replaceAll('\\', '/') });
        } catch (error) {
          results.push({ viewport: viewport.label, name: 'journal-entry-dialog', status: 'failed', error: error instanceof Error ? error.message : String(error) });
        }

        try {
          await page.goto(`${BASE_URL}/transaction/all-transaction`, { waitUntil: 'networkidle', timeout: 60000 });
          await page.getByRole('row', { name: /TXN-0002/ }).click();
          const detail = page.getByRole('dialog', { name: 'Transaction TXN-0002' });
          await detail.waitFor({ state: 'visible', timeout: 10000 });
          const detailFile = path.join(OUTPUT_DIR, 'desktop-transaction-detail-dialog.png');
          await page.screenshot({ path: detailFile });
          results.push({ viewport: viewport.label, name: 'transaction-detail-dialog', status: 'captured', file: path.relative(process.cwd(), detailFile).replaceAll('\\', '/') });
          await detail.getByRole('button', { name: 'Approve' }).click();
          const action = page.getByRole('dialog', { name: 'Approve' });
          await action.waitFor({ state: 'visible', timeout: 10000 });
          const actionFile = path.join(OUTPUT_DIR, 'desktop-approval-dialog.png');
          await page.screenshot({ path: actionFile });
          results.push({ viewport: viewport.label, name: 'approval-dialog', status: 'captured', file: path.relative(process.cwd(), actionFile).replaceAll('\\', '/') });
        } catch (error) {
          results.push({ viewport: viewport.label, name: 'transaction-detail-dialog', status: 'failed', error: error instanceof Error ? error.message : String(error) });
        }

        try {
          await page.goto(`${BASE_URL}/accounting/chart-of-accounts`, { waitUntil: 'networkidle', timeout: 60000 });
          await page.getByRole('button', { name: 'Expand Assets' }).click();
          await page.getByRole('button', { name: 'Open statement for Synthetic ledger' }).click();
          await page.getByText('Statement unavailable.', { exact: true }).waitFor({ state: 'visible', timeout: 10000 });
          const file = path.join(OUTPUT_DIR, 'desktop-ledger-statement-unavailable.png');
          await page.screenshot({ path: file });
          results.push({ viewport: viewport.label, name: 'ledger-statement-unavailable', status: 'captured', file: path.relative(process.cwd(), file).replaceAll('\\', '/') });
        } catch (error) {
          results.push({ viewport: viewport.label, name: 'ledger-statement-unavailable', status: 'failed', error: error instanceof Error ? error.message : String(error) });
        }

        try {
          await page.goto(`${BASE_URL}/transaction/online-transaction`, { waitUntil: 'networkidle', timeout: 60000 });
          await page.getByRole('button', { name: 'Initiate Online Transaction' }).click();
          const dialog = page.getByRole('dialog', { name: 'Initiate Online Transaction' });
          await dialog.waitFor({ state: 'visible', timeout: 10000 });
          const file = path.join(OUTPUT_DIR, 'desktop-online-transaction-dialog.png');
          await page.screenshot({ path: file });
          results.push({ viewport: viewport.label, name: 'online-transaction-dialog', status: 'captured', file: path.relative(process.cwd(), file).replaceAll('\\', '/') });
        } catch (error) {
          results.push({ viewport: viewport.label, name: 'online-transaction-dialog', status: 'failed', error: error instanceof Error ? error.message : String(error) });
        }
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  const manifest = {
    generatedAtUtc: new Date().toISOString(),
    baseUrl: BASE_URL,
    data: 'synthetic fixtures fulfilled by Playwright route mocking; no backend calls',
    results,
    consoleEvents,
  };
  await writeFile(path.join(OUTPUT_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  const failed = results.filter((result) => result.status !== 'captured');
  console.log(`captured=${results.length - failed.length} failed=${failed.length} console_errors=${consoleEvents.length}`);
  for (const result of results) console.log(`${result.viewport} ${result.name} ${result.status}${result.error ? ` ${result.error}` : ''}`);
  process.exitCode = failed.length === 0 ? 0 : 1;
}

await capture();
