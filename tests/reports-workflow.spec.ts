import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';
import {
  journalLineFixture,
  mockTransactionApi,
  reconciliationFixture,
} from './helpers/transaction-fixtures';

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
