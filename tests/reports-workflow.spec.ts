import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';
import {
  journalLineFixture,
  mockTransactionApi,
  reconciliationFixture,
} from './helpers/transaction-fixtures';

test('pending applications report excludes other statuses', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/access/loan-applications', (route) => route.fulfill({
    json: [
      { id: 'pending-1', memberName: 'Pending member', status: ' pending ' },
      { id: 'approved-1', memberName: 'Approved member', status: 'APPROVED' },
    ],
  }));
  await page.route('**/api/reports/loan-filter-options', (route) => route.fulfill({ json: {} }));
  await page.goto('/reports/loan/PendingLoanApplications');
  await expect(page.getByRole('row', { name: /Pending member/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Approved member/ })).toHaveCount(0);
  await page.getByRole('combobox', { name: /Application status filter/ }).click();
  await expect(page.getByRole('option', { name: 'APPROVED' })).toHaveCount(0);
});

test('changing report filters resets to the first page', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/access/loan-applications', (route) => route.fulfill({
    json: Array.from({ length: 25 }, (_, index) => ({
      id: `application-${index}`,
      memberName: `Member ${String(index + 1).padStart(2, '0')}`,
      status: 'PENDING',
      stage: index < 15 ? 'Review' : 'Other',
    })),
  }));
  await page.route('**/api/reports/loan-filter-options', (route) => route.fulfill({ json: {} }));
  await page.goto('/reports/loan/PendingLoanApplications');
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.getByRole('combobox', { name: /Application stage filter/ }).click();
  await page.getByRole('option', { name: 'Review', exact: true }).click();
  await page.getByRole('button', { name: 'Run report' }).click();
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.getByRole('combobox', { name: /Application stage filter/ }).click();
  await page.getByRole('option', { name: 'All stages' }).click();
  await page.getByRole('button', { name: 'Run report' }).click();
  await expect(page.getByText('Page 1 of 3')).toBeVisible();
});

test('savings report does not present incomplete rows when a lookup fails', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/access/savings-accounts', (route) => route.fulfill({
    json: [{ id: 'saving-1', accountNumber: 'SA-001', clientId: 'client-1', productId: 'product-1' }],
  }));
  await page.route('**/api/clients', (route) => route.fulfill({ status: 500 }));
  await page.route('**/api/settings/savings-products', (route) => route.fulfill({ json: [] }));

  await page.goto('/reports/saving/Saving');
  await expect(page.getByText('Could not load report details.')).toBeVisible();
  await expect(page.getByRole('row', { name: /SA-001/ })).toHaveCount(0);
});

test('unconfigured reports cannot be downloaded', async ({ page }) => {
  await mockSignedIn(page);
  await page.goto('/accounting/reports/TrialBalanceReport');
  await expect(page.getByText('No report data is configured for this view.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download' })).toBeDisabled();
});

test('configured reports can be downloaded after loading', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/access/savings-accounts', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/clients', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/savings-products', (route) => route.fulfill({ json: [] }));
  await page.goto('/reports/saving/Saving');
  await expect(page.getByText('No rows match this report.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download' })).toBeEnabled();
});

test('savings report can retry after a lookup failure', async ({ page }) => {
  await mockSignedIn(page);
  let clientRequests = 0;
  await page.route('**/api/access/savings-accounts', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/clients', (route) => {
    clientRequests += 1;
    return clientRequests === 1 ? route.fulfill({ status: 500 }) : route.fulfill({ json: [] });
  });
  await page.route('**/api/settings/savings-products', (route) => route.fulfill({ json: [] }));
  await page.goto('/reports/saving/Saving');
  await expect(page.getByText('Could not load report details.')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No rows match this report.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download' })).toBeEnabled();
});

test('arrears and outstanding reports use saved loan accounts', async ({ page }) => {
  await mockSignedIn(page);
  const loanAccounts = [
    { accountNumber: 'LA-001', memberName: 'Arrears member', productName: 'Product A', status: 'ACTIVE', loanAmount: 1000, balance: 300, overdueDays: 10 },
    { accountNumber: 'LA-002', memberName: 'Current member', productName: 'Product B', status: 'ACTIVE', loanAmount: 1000, balance: 500, overdueDays: 0 },
    { accountNumber: 'LA-003', memberName: 'Settled member', productName: 'Product C', status: 'CLOSED', loanAmount: 1000, balance: 0, overdueDays: 0 },
  ];
  await page.route('**/api/access/loan-accounts', (route) => route.fulfill({ json: loanAccounts }));
  await page.route('**/api/access/loan-arrears', (route) => route.fulfill({
    json: [
      { ...loanAccounts[0], scheduleStatus: 'Available', scheduledPrincipalAndInterestMinorUnits: 300 },
      { ...loanAccounts[1], scheduleStatus: 'Available', scheduledPrincipalAndInterestMinorUnits: 0 },
      { ...loanAccounts[2], scheduleStatus: 'Available', scheduledPrincipalAndInterestMinorUnits: 0 },
    ],
  }));
  await page.route('**/api/reports/loan-filter-options', (route) => route.fulfill({ json: {} }));
  await page.goto('/reports/loan/LoanArrears');
  await expect(page.getByRole('row', { name: /Arrears member/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Current member/ })).toHaveCount(0);
  await page.goto('/reports/loan/LoanOutstanding');
  await expect(page.getByRole('row', { name: /Arrears member/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Current member/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Settled member/ })).toHaveCount(0);
});

test('active and outstanding reports use the current principal balance', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/access/loan-accounts', (route) => route.fulfill({
    json: [{
      id: 'loan-1',
      accountNumber: 'LA-001',
      memberName: 'Synthetic active member',
      productName: 'Product A',
      status: 'ACTIVE',
      tenure: 4,
      tenureUnit: 'Months',
      loanAmount: 1000,
      balance: 0,
      disbursedPrincipalMinorUnits: 100000,
      repaidPrincipalMinorUnits: 70000,
      overdueDays: 0,
      createdAt: '2026-12-19T00:00:00Z',
    }],
  }));
  await page.route('**/api/reports/loan-filter-options', (route) => route.fulfill({ json: {} }));

  await page.goto('/reports/loan/ActiveLoan');
  const activeRow = page.getByRole('row', { name: /Synthetic active member/ });
  await expect(activeRow).toBeVisible();
  await expect(activeRow).toContainText('1,000.00');
  await expect(activeRow).toContainText('300.00');

  await page.goto('/reports/loan/LoanOutstanding');
  const outstandingRow = page.getByRole('row', { name: /Synthetic active member/ });
  await expect(outstandingRow).toBeVisible();
  await expect(outstandingRow).toContainText('300.00');
});

test('journal book shows persisted journal lines and exports the visible rows', async ({ page }) => {
  await mockSignedIn(page);
  await mockTransactionApi(page, {
    journalLines: [
      journalLineFixture({
        id: 'journal-1',
        entryNumber: 'JE-0001',
        transactionNumber: 'TXN-0001',
        postingDate: '2026-11-27',
        ledgerCode: '1002',
        ledgerName: 'Cash on hand',
        debitMinorUnits: 50000,
        creditMinorUnits: 0,
        memo: 'Synthetic deposit one',
      }),
      journalLineFixture({
        id: 'journal-2',
        entryNumber: 'JE-0002',
        transactionNumber: 'TXN-0002',
        postingDate: '2026-11-28',
        ledgerCode: '2201',
        ledgerName: 'Member savings',
        debitMinorUnits: 0,
        creditMinorUnits: 25000,
        memo: 'Synthetic deposit two',
      }),
    ],
  });

  await page.goto('/accounting/reports/JournalBook');
  await expect(page.getByRole('heading', { name: 'Journal book', exact: true })).toBeVisible();
  await expect(page.getByRole('row', { name: /JE-0001/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /JE-0002/ })).toBeVisible();
  await expect(page.getByText('Synthetic deposit one')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('journal-book.csv');
  const filePath = await download.path();
  expect(filePath).not.toBeNull();
  const csv = await readFile(filePath as string, 'utf8');
  expect(csv).toContain('JE-0001');
  expect(csv).toContain('JE-0002');
  expect(csv).toContain('Synthetic deposit one');
});

test('reconciliation shows persisted balances and exports the variance row', async ({ page }) => {
  await mockSignedIn(page);
  await mockTransactionApi(page, {
    reconciliation: [
      reconciliationFixture({
        ledgerId: 'ledger-cash',
        ledgerCode: '1002',
        ledgerName: 'Cash on hand',
        debitMinorUnits: 75000,
        creditMinorUnits: 10000,
        netMinorUnits: 65000,
        journalNetMinorUnits: 65000,
        varianceMinorUnits: 0,
      }),
    ],
  });

  await page.goto('/accounting/reports/Reconciliation');
  await expect(page.getByRole('heading', { name: 'Reconciliation', exact: true })).toBeVisible();
  await expect(page.getByRole('row', { name: /1002/ })).toBeVisible();
  await expect(page.getByText('Cash on hand')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('reconciliation.csv');
  const filePath = await download.path();
  expect(filePath).not.toBeNull();
  const csv = await readFile(filePath as string, 'utf8');
  expect(csv).toContain('1002');
  expect(csv).toContain('Cash on hand');
});
