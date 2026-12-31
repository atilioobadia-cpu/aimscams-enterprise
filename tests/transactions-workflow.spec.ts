import { expect, test, type Locator, type Page } from '@playwright/test';
import { choosePopupOption } from './helpers/popup-select';
import { mockSignedIn } from './helpers/session';
import {
  journalLineFixture,
  mockTransactionApi,
  transactionFixture,
} from './helpers/transaction-fixtures';

test('online transaction wizard keeps one compact active step and blocks unavailable required inputs', async ({ page }) => {
  await mockSignedIn(page);
  await page.goto('/transaction/online-transaction');
  await page.getByRole('button', { name: 'Initiate online transaction', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Initiate Online Transaction' });
  await expect(dialog).toBeVisible();
  const fields = dialog.locator('fieldset.online-initiate-fields');
  await expect(fields).toHaveCount(1);
  await expect(fields.locator('legend')).toHaveText('Account confirmation');
  const fieldRects = await fields.evaluate((element) => {
    const controls = [...element.querySelectorAll<HTMLElement>(':scope > label, :scope > .ui-popup-select')];
    return controls.slice(0, 2).map((control) => {
      const rect = control.getBoundingClientRect();
      return { x: rect.x, y: rect.y };
    });
  });
  expect(fieldRects).toHaveLength(2);
  if ((page.viewportSize()?.width ?? 1280) >= 640) {
    expect(fieldRects[1].x - fieldRects[0].x).toBeGreaterThan(200);
  } else {
    expect(fieldRects[1].y).toBeGreaterThan(fieldRects[0].y);
  }

  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Complete the account and transaction details before continuing.');
  await expect(fields.locator('legend')).toHaveText('Account confirmation');
  await expect(dialog.getByText('Provider confirmation')).toHaveCount(0);
});

test('loan repayment offers active, disbursed, and delinquent loan accounts', async ({ page }) => {
  await mockSignedIn(page);
  await page.route((url) => url.pathname === '/api/access/loan-accounts', (route) => route.fulfill({ json: [
    { id: 'loan-new', accountNumber: 'LN-NEW', memberName: 'Synthetic not disbursed', productName: 'Business loan', status: 'NEW' },
    { id: 'loan-active', accountNumber: 'LN-ACTIVE', memberName: 'Synthetic active', productName: 'Business loan', status: 'ACTIVE' },
    { id: 'loan-delinquent', accountNumber: 'LN-DELINQUENT', memberName: 'Synthetic delinquent', productName: 'Business loan', status: 'DELINQUENT' },
    { id: 'loan-disbursed', accountNumber: 'LN-DISBURSED', memberName: 'Synthetic disbursed', productName: 'Emergency loan', status: 'DISBURSED' },
  ] }));

  await page.goto('/transaction/teller-transaction');
  await page.getByRole('button', { name: 'Client Transaction', exact: true }).click();
  await page.getByRole('button', { name: 'Loan Repayment', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Loan Repayment' });
  await expect(dialog).toBeVisible();
  const account = dialog.getByRole('combobox', { name: 'Search account' });
  await account.click();
  const options = dialog.getByRole('option');
  await expect(options).toHaveCount(3);
  await expect(options).toHaveText([
    /Synthetic active/,
    /Synthetic delinquent/,
    /Synthetic disbursed/,
  ]);
});

test('loan disbursement exposes saved fee terms and blocks an unconfigured account', async ({ page }) => {
  await mockSignedIn(page);
  await mockTransactionApi(page);
  await page.route((url) => url.pathname === '/api/access/loan-accounts', (route) => route.fulfill({ json: [
    {
      id: 'loan-unconfigured', accountNumber: 'LN-UNCONFIGURED', memberName: 'Synthetic unconfigured',
      productName: 'Business loan', status: 'NEW', loanAmount: 1000.07,
      managementFeeRatePercent: 8, managementFeeLedgerId: null,
    },
    {
      id: 'loan-configured', accountNumber: 'LN-CONFIGURED', memberName: 'Synthetic configured',
      productName: 'Business loan', status: 'NEW', loanAmount: 1000.07,
      managementFeeRatePercent: 8, managementFeeLedgerId: 'ledger-income',
    },
  ] }));

  await page.goto('/transaction/teller-transaction');
  await page.getByRole('button', { name: 'Client Transaction', exact: true }).click();
  await page.getByRole('button', { name: 'Disburse Loan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Disburse Loan' });
  await chooseSearchableValue(dialog, 'Search account', 'Synthetic unconfigured · LN-UNCONFIGURED · Business loan');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('The saved management fee rate and approved income ledger must both be configured.');

  await chooseSearchableValue(dialog, 'Search account', 'Synthetic configured · LN-CONFIGURED · Business loan');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(dialog.getByRole('status').first()).toContainText('Management fee: 8%');
  await expect(dialog.getByRole('status').first()).toContainText('80.01');
  await expect(dialog.getByRole('status').first()).toContainText('4100 · Service income');
});

test('savings deposit submits its account and COA components', async ({ page }) => {
  await mockSignedIn(page);
  const state = await mockTransactionApi(page);
  await page.route((url) => url.pathname === '/api/access/savings-accounts', (route) => route.fulfill({
    json: [{
      id: 'savings-1',
      accountNumber: 'SA-001',
      memberName: 'Synthetic savings member',
      productName: 'Ordinary savings',
    }],
  }));

  await page.goto('/transaction/teller-transaction');
  await page.getByRole('button', { name: 'Client Transaction', exact: true }).click();
  await page.getByRole('button', { name: 'Savings Deposit', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Savings Deposit' });
  const visibleWizardFields = dialog.locator('.client-preview-fields:visible');
  await expect(visibleWizardFields).toHaveCount(1);
  await expect(visibleWizardFields.locator('legend')).toHaveText('Account & client information');
  await chooseSearchableValue(dialog, 'Search account', 'Synthetic savings member · SA-001 · Ordinary savings');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(visibleWizardFields).toHaveCount(1);
  await expect(visibleWizardFields.locator('legend')).toHaveText('Transaction details');
  await choosePopupOption(page, 'Payment method *', 'Cash');
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(visibleWizardFields).toHaveCount(1);
  await expect(visibleWizardFields.locator('legend')).toHaveText('Posting');
  await dialog.locator('#transaction-source-reference').fill('SRC-SAVINGS-DEPOSIT-001');
  await choosePopupOption(page, 'Component for posting line 1', 'Cash');
  await choosePopupOption(page, 'Ledger for posting line 1', '1002 · Cash on hand');
  await choosePopupOption(page, 'Component for posting line 2', 'Savings');
  await choosePopupOption(page, 'Ledger for posting line 2', '2201 · Member savings');
  await dialog.getByRole('textbox', { name: 'Debit minor units for posting line 1' }).fill('25000');
  await dialog.getByRole('textbox', { name: 'Credit minor units for posting line 2' }).fill('25000');
  await dialog.getByRole('button', { name: 'Save Draft' }).click();

  await expect.poll(() => state.calls.some((call) =>
    call.method === 'POST' && call.path === '/api/transactions')).toBe(true);
  const created = state.calls.find((call) => call.method === 'POST' && call.path === '/api/transactions');
  const body = created?.body as {
    savingsAccountId?: unknown;
    amountMinorUnits?: unknown;
    lines?: unknown;
  };
  expect(body.savingsAccountId).toBe('savings-1');
  expect(body.amountMinorUnits).toBe(25000);
  expect(body.lines).toEqual([
    { ledgerId: 'ledger-cash', debitMinorUnits: 25000, creditMinorUnits: 0, component: 'Cash' },
    { ledgerId: 'ledger-savings', debitMinorUnits: 0, creditMinorUnits: 25000, component: 'Savings' },
  ]);
});

test('all transactions renders persisted rows and opens their journal detail', async ({ page }) => {
  await mockSignedIn(page);
  await mockTransactionApi(page, {
    transactions: [
      transactionFixture({
        id: 'transaction-posted',
        number: 'TXN-0001',
        status: 'POSTED',
        sourceReference: 'SRC-0001',
      }),
      transactionFixture({
        id: 'transaction-pending',
        number: 'TXN-0002',
        status: 'PENDING_APPROVAL',
        sourceReference: 'SRC-0002',
      }),
    ],
    journalLines: [
      journalLineFixture({
        id: 'journal-1',
        entryNumber: 'JE-0001',
        transactionNumber: 'TXN-0001',
        memo: 'Synthetic deposit one',
      }),
    ],
  });

  await page.goto('/transaction/all-transaction');
  await expect(page.getByRole('heading', { name: 'All transactions', exact: true })).toBeVisible();
  await expect(page.getByRole('row', { name: /TXN-0001/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /TXN-0002/ })).toBeVisible();
  await expect(page.getByText('Synthetic deposit', { exact: true }).first()).toBeVisible();

  await page.getByRole('row', { name: /TXN-0001/ }).click();
  const detail = page.getByRole('dialog', { name: 'Transaction TXN-0001' });
  await expect(detail).toBeVisible();
  await expect(detail.getByText('JE-0001')).toBeVisible();
  await expect(detail.getByText('Synthetic deposit one')).toBeVisible();
});

test('approval requires a reason and calls the real approval endpoint', async ({ page }) => {
  await mockSignedIn(page);
  const state = await mockTransactionApi(page, {
    transactions: [transactionFixture({
      id: 'transaction-pending',
      number: 'TXN-0002',
      status: 'PENDING_APPROVAL',
      makerUserId: 'maker-1',
      checkerUserId: null,
      postedAt: null,
    })],
  });

  await page.goto('/transaction/all-transaction');
  await page.getByRole('row', { name: /TXN-0002/ }).click();
  const detail = page.getByRole('dialog', { name: 'Transaction TXN-0002' });
  await expect(detail).toBeVisible();
  await detail.getByRole('button', { name: 'Approve' }).click();

  const action = page.getByRole('dialog', { name: 'Approve' });
  await expect(action).toBeVisible();
  const confirm = action.getByRole('button', { name: 'Approve', exact: true });
  await expect(confirm).toBeDisabled();
  await action.getByRole('textbox', { name: 'Reason *' }).fill('Synthetic checker approval');
  await expect(confirm).toBeEnabled();
  await confirm.click();

  await expect.poll(() => state.calls.some((call) =>
    call.method === 'POST'
    && call.path === '/api/transactions/transaction-pending/approve'
    && typeof call.body === 'object'
    && call.body !== null
    && (call.body as { reason?: unknown }).reason === 'Synthetic checker approval')).toBe(true);
});

test('reversal request requires a reason and generates an idempotency key', async ({ page }) => {
  await mockSignedIn(page);
  const state = await mockTransactionApi(page, {
    transactions: [transactionFixture({
      id: 'transaction-posted',
      number: 'TXN-0001',
      status: 'POSTED',
      makerUserId: 'maker-1',
      checkerUserId: 'checker-1',
      postedAt: '2026-11-27T10:00:00Z',
    })],
  });

  await page.goto('/transaction/all-transaction');
  await page.getByRole('row', { name: /TXN-0001/ }).click();
  const detail = page.getByRole('dialog', { name: 'Transaction TXN-0001' });
  await expect(detail).toBeVisible();
  await detail.getByRole('button', { name: 'Request reversal' }).click();

  const action = page.getByRole('dialog', { name: 'Request reversal' });
  await expect(action).toBeVisible();
  await action.getByRole('textbox', { name: 'Reason *' }).fill('Synthetic correction');
  await action.getByRole('button', { name: 'Request reversal', exact: true }).click();

  await expect.poll(() => state.calls.some((call) => {
    if (call.method !== 'POST' || call.path !== '/api/transactions/transaction-posted/reverse') return false;
    if (typeof call.body !== 'object' || call.body === null) return false;
    const body = call.body as { reason?: unknown; idempotencyKey?: unknown };
    return body.reason === 'Synthetic correction'
      && typeof body.idempotencyKey === 'string'
      && body.idempotencyKey.startsWith('reversal-');
  })).toBe(true);

  const request = state.calls.find((call) =>
    call.method === 'POST' && call.path === '/api/transactions/transaction-posted/reverse');
  const idempotencyKey = (request?.body as { idempotencyKey?: unknown } | undefined)?.idempotencyKey;
  await expect.poll(() => state.transactions.some((item) =>
    item.status === 'PENDING_APPROVAL'
    && item.reversalOfId === 'transaction-posted'
    && item.narration === 'Synthetic correction'
    && item.sourceReference === `reversal:transaction-posted:${String(idempotencyKey)}`)).toBe(true);
});

test('a separate checker approves a pending reversal request', async ({ page }) => {
  await mockSignedIn(page, { userId: 'approver-user' });
  const state = await mockTransactionApi(page, {
    transactions: [
      transactionFixture({
        id: 'transaction-posted',
        number: 'TXN-0001',
        status: 'POSTED',
        makerUserId: 'maker-1',
        checkerUserId: 'checker-1',
        postedAt: '2026-11-27T10:00:00Z',
      }),
      transactionFixture({
        id: 'transaction-reversal',
        number: 'TXN-0002',
        status: 'PENDING_APPROVAL',
        type: 'Reversal',
        reference: 'Reversal of TXN-0001',
        narration: 'Synthetic correction',
        makerUserId: 'synthetic-user',
        checkerUserId: null,
        postedAt: null,
        reversalOfId: 'transaction-posted',
        reversedById: null,
      }),
    ],
  });

  await page.goto('/transaction/all-transaction');
  await page.getByRole('row', { name: /TXN-0002/ }).click();
  const detail = page.getByRole('dialog', { name: 'Transaction TXN-0002' });
  await expect(detail).toBeVisible();
  await detail.getByRole('button', { name: 'Approve' }).click();

  const action = page.getByRole('dialog', { name: 'Approve' });
  await action.getByRole('textbox', { name: 'Reason *' }).fill('Reversal approved by checker');
  await action.getByRole('button', { name: 'Approve', exact: true }).click();

  await expect.poll(() => state.calls.some((call) =>
    call.method === 'POST'
    && call.path === '/api/transactions/transaction-reversal/approve'
    && (call.body as { reason?: unknown } | null)?.reason === 'Reversal approved by checker')).toBe(true);
  await expect.poll(() => state.transactions.some((item) =>
    item.id === 'transaction-posted' && item.status === 'REVERSED')).toBe(true);
});

test('approval controls are hidden without approval permission', async ({ page }) => {
  await mockSignedIn(page, { permissions: ['transactions.view', 'accounting.view'] });
  await mockTransactionApi(page, {
    transactions: [transactionFixture({
      id: 'transaction-pending',
      number: 'TXN-0002',
      status: 'PENDING_APPROVAL',
      makerUserId: 'maker-1',
    })],
  });

  await page.goto('/transaction/all-transaction');
  await page.getByRole('row', { name: /TXN-0002/ }).click();
  const detail = page.getByRole('dialog', { name: 'Transaction TXN-0002' });
  await expect(detail).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Approve' })).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'Reject with reason' })).toHaveCount(0);
});

async function chooseSearchableValue(scope: Locator, label: string, optionLabel: string) {
  const input = scope.getByRole('combobox', { name: label, exact: true });
  await input.click();
  await input.fill(optionLabel);
  await input.press('Enter');
  await expect(input).toHaveValue(optionLabel);
}

async function fillBalancedJournal(page: Page, sourceReference: string) {
  await page.goto('/transaction/teller-transaction');
  await page.getByRole('button', { name: 'General Ledger', exact: true }).click();
  await page.getByRole('button', { name: 'Journal Entry', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Journal Entry' });
  await expect(dialog).toBeVisible();
  await dialog.locator('textarea').first().fill('Synthetic journal entry');
  await expect(dialog.getByRole('combobox', { name: 'Debit account' })).toHaveCount(0);
  await expect(dialog.getByRole('combobox', { name: 'Credit account' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Next' }).click();

  await expect(dialog.getByRole('button', { name: 'Save Draft' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Submit for Approval' })).toBeDisabled();
  await dialog.locator('#transaction-source-reference').fill(sourceReference);
  await choosePopupOption(page, 'Ledger for posting line 1', '1002 · Cash on hand');
  await choosePopupOption(page, 'Ledger for posting line 2', '2201 · Member savings');
  await dialog.getByRole('textbox', { name: 'Debit minor units for posting line 1' }).fill('50000');
  await dialog.getByRole('textbox', { name: 'Credit minor units for posting line 2' }).fill('50000');
  await expect(dialog.getByText('Balanced', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Save Draft' })).toBeEnabled();
  await expect(dialog.getByRole('button', { name: 'Post transaction' })).toHaveCount(0);
  return dialog;
}

test('Save Draft creates a balanced transaction without submitting it', async ({ page }) => {
  await mockSignedIn(page);
  const state = await mockTransactionApi(page);
  const dialog = await fillBalancedJournal(page, 'SRC-UI-DRAFT-001');

  await dialog.getByRole('button', { name: 'Save Draft' }).click();
  await expect.poll(() => state.calls.some((call) =>
    call.method === 'POST' && call.path === '/api/transactions')).toBe(true);
  await expect(page.getByRole('dialog', { name: 'Journal Entry' })).toHaveCount(0);

  const created = state.calls.find((call) => call.method === 'POST' && call.path === '/api/transactions');
  expect(created).toBeDefined();
  const body = created?.body as {
    type?: unknown;
    sourceReference?: unknown;
    amountMinorUnits?: unknown;
    currency?: unknown;
    idempotencyKey?: unknown;
    lines?: unknown;
  };
  expect(body.type).toBe('Journal Entry');
  expect(body.sourceReference).toBe('SRC-UI-DRAFT-001');
  expect(body.amountMinorUnits).toBe(50000);
  expect(body.currency).toBe('TZS');
  expect(typeof body.idempotencyKey).toBe('string');
  expect(body.lines).toEqual([
    { ledgerId: 'ledger-cash', debitMinorUnits: 50000, creditMinorUnits: 0 },
    { ledgerId: 'ledger-savings', debitMinorUnits: 0, creditMinorUnits: 50000 },
  ]);
  expect(state.calls.some((call) => /\/submit$/.test(call.path))).toBe(false);
});

test('Submit for Approval creates the transaction and calls the real submit endpoint', async ({ page }) => {
  await mockSignedIn(page);
  const state = await mockTransactionApi(page);
  const dialog = await fillBalancedJournal(page, 'SRC-UI-SUBMIT-001');

  await dialog.getByRole('button', { name: 'Submit for Approval' }).click();
  await expect.poll(() => state.calls.some((call) =>
    call.method === 'POST' && call.path === '/api/transactions/transaction-2/submit')).toBe(true);
  await expect(page.getByRole('dialog', { name: 'Journal Entry' })).toHaveCount(0);

  const createdIndex = state.calls.findIndex((call) =>
    call.method === 'POST' && call.path === '/api/transactions');
  const submitIndex = state.calls.findIndex((call) =>
    call.method === 'POST' && call.path === '/api/transactions/transaction-2/submit');
  expect(createdIndex).toBeGreaterThanOrEqual(0);
  expect(submitIndex).toBeGreaterThan(createdIndex);
});

test('Journal Entry submits multiple balanced ledger lines from the posting step', async ({ page }) => {
  await mockSignedIn(page);
  const state = await mockTransactionApi(page);
  const dialog = await fillBalancedJournal(page, 'SRC-UI-MULTILINE-001');

  await dialog.getByRole('button', { name: 'Add line' }).click();
  await choosePopupOption(page, 'Ledger for posting line 3', '4100 · Service income');
  await dialog.getByRole('textbox', { name: 'Debit minor units for posting line 1' }).fill('25000');
  await dialog.getByRole('textbox', { name: 'Credit minor units for posting line 2' }).fill('50000');
  await dialog.getByRole('textbox', { name: 'Debit minor units for posting line 3' }).fill('25000');
  await expect(dialog.getByText('Balanced', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Save Draft' }).click();

  await expect.poll(() => state.calls.some((call) =>
    call.method === 'POST' && call.path === '/api/transactions')).toBe(true);
  const created = state.calls.find((call) => call.method === 'POST' && call.path === '/api/transactions');
  const body = created?.body as { lines?: unknown; amountMinorUnits?: unknown };
  expect(body.amountMinorUnits).toBe(50000);
  expect(body.lines).toEqual([
    { ledgerId: 'ledger-cash', debitMinorUnits: 25000, creditMinorUnits: 0 },
    { ledgerId: 'ledger-savings', debitMinorUnits: 0, creditMinorUnits: 50000 },
    { ledgerId: 'ledger-income', debitMinorUnits: 25000, creditMinorUnits: 0 },
  ]);
});
