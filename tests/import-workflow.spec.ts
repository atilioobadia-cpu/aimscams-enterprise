import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { choosePopupOption, popupTrigger } from './helpers/popup-select';
import { mockSignedIn } from './helpers/session';
import { mockTransactionApi } from './helpers/transaction-fixtures';

const canonicalHeaders = 'SourceReference,Type,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration,FeeMinorUnits,TaxMinorUnits';

function csv(lines: readonly string[]): string {
  return `${lines.join('\r\n')}\r\n`;
}

async function openUpload(page: Page) {
  await page.getByRole('button', { name: 'Upload transaction' }).click();
  return page.getByRole('dialog', { name: 'Upload transaction CSV' });
}

async function setCsvFile(page: Page, fileName: string, content: string) {
  const uploadDialog = await openUpload(page);
  await expect(uploadDialog).toBeVisible();
  await uploadDialog.locator('#transaction-import-file').setInputFiles({
    name: fileName,
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

async function mapCustomColumns(page: Page) {
  const mappings = [
    ['SourceReference', '1: Ref'],
    ['Type', '2: Kind'],
    ['AmountMinorUnits', '3: Minor'],
    ['Currency', '4: CCY'],
    ['DebitLedgerCode', '5: Dr'],
    ['CreditLedgerCode', '6: Cr'],
    ['ValueDate', '7: Date'],
    ['Narration', '8: Note'],
  ] as const;
  for (const [field, option] of mappings) {
    await choosePopupOption(page, `Source column for ${field}`, option);
  }
}

test('CSV upload maps custom columns, previews real rows, corrects errors, and submits for approval', async ({ page }) => {
  await mockSignedIn(page);
  const state = await mockTransactionApi(page, { imports: [] });
  await page.goto('/import/transaction');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Transaction template' }).click();
  const template = await downloadPromise;
  expect(template.suggestedFilename()).toBe('transaction-import-template.csv');
  const templatePath = await template.path();
  expect(templatePath).not.toBeNull();
  expect(await readFile(templatePath as string, 'utf8')).toContain('SourceReference');

  const content = csv([
    'Ref,Kind,Minor,CCY,Dr,Cr,Date,Note',
    'SRC-UI-1001,Savings Deposit,50000,TZS,1002,2201,2026-11-27,Synthetic valid row',
    'SRC-UI-1002,Savings Deposit,25000,TZS,9999,2201,2026-11-27,Synthetic invalid row',
  ]);
  await setCsvFile(page, 'synthetic-transactions.csv', content);

  const mapping = page.getByRole('dialog', { name: 'Map CSV columns' });
  await expect(mapping).toBeVisible();
  await expect(popupTrigger(page, 'Source column for SourceReference')).toContainText('Not mapped');
  await mapCustomColumns(page);
  await expect(popupTrigger(page, 'Source column for SourceReference')).toContainText('1: Ref');
  await mapping.getByRole('button', { name: 'Upload CSV' }).click();

  const detail = page.getByRole('dialog', { name: 'Import batch IMP-BATCH-1' });
  await expect(detail).toBeVisible();
  await expect(detail.getByLabel('Narration for row 2')).toHaveValue('Synthetic valid row');
  await expect(detail.getByText('Debit ledger code was not found in the active chart of accounts.')).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Execute import' })).toBeDisabled();

  const uploadCall = state.calls.find((call) =>
    call.method === 'POST' && call.path === '/api/imports/transactions');
  expect(uploadCall).toBeDefined();
  expect(String(uploadCall?.body)).toContain('synthetic-transactions.csv');
  expect(String(uploadCall?.body)).toContain('SRC-UI-1001');

  const correctedRow = detail.locator('.import-row-card').filter({ hasText: 'Row 3' });
  await correctedRow.getByLabel('Debit ledger code for row 3').fill('1002');
  await correctedRow.getByRole('button', { name: 'Save row' }).click();
  await expect(detail.getByText('Saved and revalidated by the server.')).toBeVisible();
  await expect(detail.getByText('Debit ledger code was not found in the active chart of accounts.')).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'Execute import' })).toBeEnabled();

  const patchCall = state.calls.find((call) =>
    call.method === 'PATCH' && call.path === '/api/imports/transactions/batch-1/rows/row-2');
  expect(patchCall).toBeDefined();
  if (!patchCall) throw new Error('Row correction request was not recorded.');
  expect((patchCall.body as { debitLedgerCode?: unknown }).debitLedgerCode).toBe('1002');

  await detail.getByRole('button', { name: 'Execute import' }).click();
  await expect(detail.getByText('Submitted for approval. No transactions were posted.')).toBeVisible();
  await expect(detail.getByText('COMPLETED', { exact: true })).toBeVisible();
  await expect(state.calls.some((call) =>
    call.method === 'POST' && call.path === '/api/imports/transactions/batch-1/execute')).toBe(true);
  await expect(state.calls.some((call) =>
    call.method === 'POST' && call.path === '/api/transactions')).toBe(false);
});

test('duplicate source references block execution until one row is corrected', async ({ page }) => {
  await mockSignedIn(page);
  const state = await mockTransactionApi(page, { imports: [] });
  await page.goto('/import/transaction');
  await setCsvFile(page, 'duplicate-references.csv', csv([
    canonicalHeaders,
    'SRC-UI-DUP-001,Savings Deposit,50000,TZS,1002,2201,2026-11-27,REF-1,First row,0,0',
    'SRC-UI-DUP-001,Savings Deposit,25000,TZS,2201,4100,2026-11-27,REF-2,Second row,0,0',
  ]));

  const mapping = page.getByRole('dialog', { name: 'Map CSV columns' });
  await expect(mapping).toBeVisible();
  await mapping.getByRole('button', { name: 'Upload CSV' }).click();

  const detail = page.getByRole('dialog', { name: 'Import batch IMP-BATCH-1' });
  await expect(detail).toBeVisible();
  await expect(detail.getByText('Duplicate source reference', { exact: true })).toHaveCount(2);
  await expect(detail.getByText('Duplicate source references must be corrected.')).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Execute import' })).toBeDisabled();

  const correctedRow = detail.locator('.import-row-card').filter({ hasText: 'Row 3' });
  await correctedRow.getByLabel('Source reference for row 3').fill('SRC-UI-DUP-002');
  await correctedRow.getByRole('button', { name: 'Save row' }).click();
  await expect(detail.getByText('Saved and revalidated by the server.')).toBeVisible();
  await expect(detail.getByText('Duplicate source references must be corrected.')).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'Execute import' })).toBeEnabled();

  const patchCall = state.calls.find((call) =>
    call.method === 'PATCH' && call.path === '/api/imports/transactions/batch-1/rows/row-2');
  expect(patchCall).toBeDefined();
  if (!patchCall) throw new Error('Duplicate correction request was not recorded.');
  expect((patchCall.body as { sourceReference?: unknown }).sourceReference).toBe('SRC-UI-DUP-002');
});

test('import actions respect create and execute permissions', async ({ page }) => {
  await mockSignedIn(page, { permissions: ['imports.view', 'accounting.view'] });
  await mockTransactionApi(page);
  await page.goto('/import/transaction');

  const upload = page.getByRole('button', { name: 'Upload transaction' });
  await expect(upload).toBeDisabled();
  await expect(upload).toHaveAttribute('title', 'Requires import create permission');
  await expect(page.getByRole('button', { name: 'Transaction template' })).toBeEnabled();

  await page.getByRole('button', { name: 'Open import batch IMP-0001' }).click();
  const detail = page.getByRole('dialog', { name: 'Import batch IMP-0001' });
  await expect(detail).toBeVisible();
  await expect(detail.getByText('Requires import execute permission.')).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Execute import' })).toBeDisabled();
});
