import { expect, test, type Page } from '@playwright/test';
import { choosePopupOption, openPopupSelect } from './helpers/popup-select';
import { chooseRowAction } from './helpers/row-actions';
import { mockSignedIn } from './helpers/session';

type SavingsBody = {
  accountNumber?: string;
  accountName: string | null;
  clientId: string;
  productId: string;
  type: string;
  status: string;
};

const loanProduct = {
  id: 'loan-product-1',
  name: 'Synthetic loan product',
  status: 'Active',
  loanType: 'Synthetic',
  minimumLoanAmount: 100000,
  maximumLoanAmount: 1000000,
  interestRate: 12,
  interestRateType: 'Fixed',
  interestRatePeriod: 'Month',
  interestIncomeLedgerId: 'interest-ledger-1',
  tenureMin: 1,
  tenureMax: 12,
  tenureUnit: 'Months',
};

const syntheticLedgers = [
  {
    id: 'ledger-deposits',
    institutionId: 'institution-1',
    groupId: 'group-1',
    name: 'Synthetic member deposits',
    code: 'SYN-2001',
    description: null,
    isActive: true,
  },
  {
    id: 'ledger-interest',
    institutionId: 'institution-1',
    groupId: 'group-2',
    name: 'Synthetic interest payable',
    code: 'SYN-2200',
    description: null,
    isActive: true,
  },
];

const savingsProduct = {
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
  accountNumber: '9200000001',
  accountName: 'Synthetic member deposits',
  generalLedgerCode: 'SYN-2001',
  interestPayoutAccountName: 'Synthetic interest payable',
  interestPayoutGeneralLedgerCode: 'SYN-2200',
  addChargesOnTransfer: true,
  charges: [
    {
      id: 'charge-1',
      transactionType: 'Contribution',
      chargeName: 'LOAN MANAGEMENT FEE',
      occurance: 'EveryTransaction',
      chargeFeeType: 'Fixed',
      componentType: 'Fixed',
      value: '25',
      sortOrder: 0,
    },
  ],
};

const savingsClients = [
  {
    id: 'client-1', fullName: 'Member 1', referenceNo: 'REF-001', status: 'Active', memberNo: '900000000001',
  },
  {
    id: 'client-9', fullName: 'Synthetic new member', referenceNo: 'REF-009', status: 'Active', memberNo: '900000000002',
  },
];

const productCharge = {
  id: 'charge-1',
  accountNumber: 'CHG-001',
  chargeName: 'Synthetic fee',
  chargeFeeType: 'Fixed',
  incomeLedgerId: 'ledger-deposits',
  generalLedgerCode: 'SYN-2001',
  taxRates: 'SYN-TAX-0',
  taxInclusive: false,
  component: 'Loan Amount',
  value: 25,
  paymentMode: 'Payment Upon Processing And Disbursement',
  paymentUponLoanRepayment: 'Yes',
};

const interestRate = {
  id: 'interest-rate-1',
  name: 'Synthetic rate',
  description: 'Synthetic development data',
  frequencyType: 'Monthly',
  frequency: 1,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  interestRateType: 'Fixed',
};

const taxRates = [
  { id: 'tax-rate-1', code: 'SYN-TAX-0', name: 'No tax', percentage: 0 },
];

async function mockSavingsOptions(page: Page) {
  await page.route((url) => url.pathname === '/api/clients', (route) =>
    route.fulfill({ json: savingsClients }));
  await page.route((url) => url.pathname === '/api/settings/savings-products', (route) =>
    route.fulfill({ json: route.request().method() === 'GET' ? [savingsProduct] : {} }));
  await page.route((url) => url.pathname === '/api/accounting/ledgers', (route) =>
    route.fulfill({ json: syntheticLedgers }));
}

test.describe('System form coverage', () => {
  test('savings account dialogs create, view, edit and delete API-backed records', async ({ page }) => {
    const seed: SavingsBody & {
      id: string;
      memberName: string;
      productName: string;
      createdAt: string;
    } = {
      id: 'savings-1',
      accountNumber: '900000000001',
      accountName: 'Synthetic savings',
      clientId: 'client-1',
      productId: 'savings-product-1',
      memberName: 'Member 1',
      productName: 'Synthetic savings product',
      type: 'Savings',
      status: 'Active',
      createdAt: '2026-11-01T08:00:00Z',
    };
    let accounts: (typeof seed)[] = [seed];
    const posts: SavingsBody[] = [];
    const puts: { id: string; body: SavingsBody }[] = [];
    const deletes: string[] = [];

    await mockSignedIn(page);
    await mockSavingsOptions(page);

    await page.route((url) => url.pathname === '/api/access/savings-accounts', async (route) => {
      const method = route.request().method();
      if (method === 'GET') return route.fulfill({ json: accounts });
      if (method === 'POST') {
        const body = route.request().postDataJSON() as SavingsBody;
        posts.push(body);
        const created = {
          id: 'savings-2',
          accountNumber: '900000000002',
          accountName: body.accountName,
          clientId: body.clientId,
          productId: body.productId,
          memberName: 'Synthetic new member',
          productName: 'Synthetic savings product',
          type: body.type,
          status: body.status,
          createdAt: '2026-11-02T08:00:00Z',
        };
        accounts = [created, ...accounts];
        return route.fulfill({ status: 201, json: created });
      }
      return route.fulfill({ status: 405, json: { error: 'Unexpected method' } });
    });

    await page.route(
      (url) => /^\/api\/access\/savings-accounts\/[^/]+$/.test(url.pathname),
      async (route) => {
        const id = new URL(route.request().url()).pathname.split('/').pop() ?? '';
        const method = route.request().method();
        if (method === 'PUT') {
          const body = route.request().postDataJSON() as SavingsBody;
          puts.push({ id, body });
          accounts = accounts.map((account) => account.id === id ? { ...account, ...body } : account);
          return route.fulfill({ json: accounts.find((account) => account.id === id) });
        }
        if (method === 'DELETE') {
          deletes.push(id);
          accounts = accounts.filter((account) => account.id !== id);
          return route.fulfill({ json: { deleted: true } });
        }
        return route.fulfill({ json: accounts.find((account) => account.id === id) ?? null });
      },
    );

    await page.goto('/account/saving');
    const records = page.locator('section[aria-label="Savings accounts"]');
    await expect(page.getByRole('heading', { name: 'Savings', level: 1 })).toBeVisible();
    await expect(records.locator('tbody tr').first()).toContainText('900000000001');
    await expect(records.locator('tbody tr').first()).toContainText('Member 1');
    await expect(records.locator('tbody tr').first()).toContainText('Synthetic savings product');

    await page.getByRole('button', { name: 'New savings account' }).click();
    const createDialog = page.getByRole('dialog', { name: 'New savings account' });
    await expect(createDialog).toBeVisible();
    const createAccountNumber = createDialog.getByRole('textbox', { name: 'Account number' });
    await expect(createAccountNumber).toBeDisabled();
    await expect(createAccountNumber).toHaveValue('');
    await expect(createAccountNumber).toHaveAttribute('placeholder', 'Pending');
    await createDialog.getByRole('textbox', { name: 'Account name' }).fill('Synthetic CRUD account');
    await choosePopupOption(page, 'Client or member', 'Synthetic new member · REF-009');
    await choosePopupOption(page, 'Savings product', 'Synthetic savings product · Savings');
    await choosePopupOption(page, 'Account type', 'Current');
    await choosePopupOption(page, 'Account status', 'Inactive');
    await createDialog.getByRole('button', { name: 'Save account', exact: true }).click();
    await expect(page.getByText('Savings account created.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]).toMatchObject({
      accountName: 'Synthetic CRUD account',
      clientId: 'client-9',
      productId: 'savings-product-1',
      type: 'Current',
      status: 'Inactive',
    });
    expect(posts[0]).not.toHaveProperty('accountNumber');
    await expect(records.locator('tbody tr').first()).toContainText('900000000002');

    await chooseRowAction(page, 'Actions for savings account 900000000002', 'View savings account 900000000002');
    const detailsDialog = page.getByRole('dialog', { name: 'Savings account details' });
    await expect(detailsDialog).toBeVisible();
    await expect(detailsDialog).toContainText('Synthetic new member');
    await expect(detailsDialog).toContainText('Synthetic savings product');
    await detailsDialog.getByRole('button', { name: 'Close', exact: true }).click();

    await chooseRowAction(page, 'Actions for savings account 900000000002', 'Edit savings account 900000000002');
    const editDialog = page.getByRole('dialog', { name: 'Edit savings account' });
    await expect(editDialog).toBeVisible();
    const editAccountNumber = editDialog.getByRole('textbox', { name: 'Account number' });
    await expect(editAccountNumber).toHaveValue('900000000002');
    await expect(editAccountNumber).toBeDisabled();
    await editDialog.getByRole('textbox', { name: 'Account name' }).fill('Synthetic edited account');
    await choosePopupOption(page, 'Account status', 'Active');
    await editDialog.getByRole('button', { name: 'Save account', exact: true }).click();
    await expect(page.getByText('Savings account updated.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => puts.length).toBe(1);
    expect(puts[0].id).toBe('savings-2');
    expect(puts[0].body).toMatchObject({
      accountName: 'Synthetic edited account',
      status: 'Active',
    });
    expect(puts[0].body).not.toHaveProperty('accountNumber');

    await chooseRowAction(page, 'Actions for savings account 900000000002', 'Delete savings account 900000000002');
    const deleteDialog = page.getByRole('dialog', { name: 'Delete savings account' });
    await expect(deleteDialog).toBeVisible();
    await deleteDialog.getByRole('button', { name: 'Delete account' }).click();
    await expect(page.getByText('Savings account deleted.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => deletes).toEqual(['savings-2']);
    await expect(records.locator('tbody tr').first()).toContainText('900000000001');
    await expect(records.locator('tbody tr').first()).toContainText('Member 1');
    await expect(page.getByRole('button', { name: 'Actions for savings account 900000000002' })).toHaveCount(0);
  });

  test('savings form validates required selections before calling the API', async ({ page }) => {
    await mockSignedIn(page);
    await mockSavingsOptions(page);
    let postCount = 0;
    await page.route((url) => url.pathname === '/api/access/savings-accounts', async (route) => {
      if (route.request().method() === 'POST') postCount += 1;
      return route.fulfill({ json: [] });
    });

    await page.goto('/account/saving');
    await page.getByRole('button', { name: 'New savings account' }).click();
    const dialog = page.getByRole('dialog', { name: 'New savings account' });
    await expect(dialog.getByRole('button', { name: 'Save account', exact: true })).toBeEnabled();
    await dialog.getByRole('button', { name: 'Save account', exact: true }).click();

    await expect(dialog.getByRole('alertdialog', { name: 'Required field' })).toContainText('Select a client.');
    expect(postCount).toBe(0);
  });

  test('clients list displays generated member IDs and create form keeps them read-only', async ({ page }) => {
    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/clients', (route) =>
      route.fulfill({ json: savingsClients }));

    await page.goto('/clients');
    await expect(page.getByRole('cell', { name: '900000000001', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: '900000000002', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add Client' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add Client' });
    const memberId = dialog.getByRole('textbox', { name: 'Member ID' });
    await expect(memberId).toHaveAttribute('readonly', '');
    await expect(memberId).toHaveValue('SYN-M-001');
  });

  test('loan product form creates and edits products with POST and PUT', async ({ page }) => {
    let createdBody: Record<string, unknown> | null = null;
    let updatedBody: Record<string, unknown> | null = null;
    let loanList: Record<string, unknown>[] = [];

    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/settings/management-fee-ledgers', (route) =>
      route.fulfill({ json: [
        { id: 'income-ledger-1', code: 'INC-001', name: 'Synthetic fee income' },
        { id: 'interest-ledger-1', code: '4001', name: 'Synthetic interest income' },
      ] }));
    await page.route((url) => url.pathname === '/api/settings/loan-provisioning-rules', (route) =>
      route.fulfill({ json: [] }));

    await page.route((url) => url.pathname === '/api/settings/loan-products', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: loanList });
      createdBody = route.request().postDataJSON() as Record<string, unknown>;
      return route.fulfill({ status: 201, json: { id: 'new-loan-product' } });
    });

    await page.goto('/settings/products');
    await page.getByRole('button', { name: 'New loan product' }).click();
    await expect(page).toHaveURL(/\/settings\/products\/loan\/new$/);
    const createForm = page.getByRole('dialog', { name: 'Create loan product' });
    await expect(createForm).toBeVisible();
    await createForm.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic e2e loan product');
    await choosePopupOption(page, 'Status', 'Active');
    await choosePopupOption(page, 'Interest Rate Period', 'Month');
    await choosePopupOption(page, 'Interest income ledger', '4001 · Synthetic interest income');
    await createForm.getByRole('textbox', { name: 'Loan Type', exact: true }).fill('Synthetic');
    await createForm.getByRole('spinbutton', { name: 'Minimum Loan Amount', exact: true }).fill('100000');
    await createForm.getByRole('spinbutton', { name: 'Maximum Loan Amount', exact: true }).fill('500000');
    await createForm.getByRole('spinbutton', { name: 'Interest Rate', exact: true }).fill('9.5');
    await createForm.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Loan product created.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => createdBody).not.toBeNull();
    expect(createdBody).toMatchObject({
      name: 'Synthetic e2e loan product',
      status: 'Active',
      loanType: 'Synthetic',
      minimumLoanAmount: 100000,
      maximumLoanAmount: 500000,
      interestRate: 9.5,
      interestRateType: 'Fixed',
    });
    await expect(page).toHaveURL(/\/settings\/products$/);

    loanList = [loanProduct];
    await page.reload();
    let managementFeeBody: Record<string, unknown> | null = null;
    await page.route('**/api/settings/loan-products/loan-product-1/management-fee', async (route) => {
      managementFeeBody = route.request().postDataJSON() as Record<string, unknown>;
      return route.fulfill({ json: { updatedAt: '2026-12-04T09:01:00Z' } });
    });
    await page.route(
      (url) => url.pathname === '/api/settings/loan-products/loan-product-1',
      async (route) => {
        if (route.request().method() === 'GET') return route.fulfill({ json: {
          ...loanProduct,
          updatedAt: '2026-12-04T09:00:00Z',
          managementFeeRatePercent: 5,
          managementFeeLedgerId: 'income-ledger-1',
          charges: [{ id: 'charge-1', chargeName: 'Synthetic fee', chargeFeeType: 'Percentage', component: 'Loan Amount', value: 5, paymentMode: 'Payment Upon Processing And Disbursement' }],
        } });
        updatedBody = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({ json: { ...loanProduct, ...updatedBody } });
      },
    );

    await chooseRowAction(page, 'Actions for loan product Synthetic loan product', 'Edit loan product Synthetic loan product');
    await expect(page).toHaveURL(/\/settings\/products\/loan\/loan-product-1\/edit$/);
    const editForm = page.getByRole('dialog', { name: 'Edit loan product' });
    await expect(editForm.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Synthetic loan product');
    await expect(editForm.getByRole('spinbutton', { name: 'Fee percentage' })).toHaveValue('5');
    await editForm.getByRole('spinbutton', { name: 'Fee percentage' }).fill('7.5');
    await choosePopupOption(page, 'Income ledger', 'INC-001 · Synthetic fee income');
    await editForm.getByRole('button', { name: 'Save fee configuration' }).click();
    await expect(page.getByText('Management fee configuration saved.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => managementFeeBody).not.toBeNull();
    expect(managementFeeBody).toMatchObject({ ratePercent: 7.5, ledgerId: 'income-ledger-1', expectedUpdatedAt: '2026-12-04T09:00:00Z' });
    await editForm.getByRole('spinbutton', { name: 'Fee percentage' }).fill('8');
    await editForm.getByRole('button', { name: 'Save fee configuration' }).click();
    await page.waitForTimeout(1000);
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(500);
    await expect.poll(() => managementFeeBody).toMatchObject({
      ratePercent: 8, ledgerId: 'income-ledger-1', expectedUpdatedAt: '2026-12-04T09:01:00Z',
    });
    await editForm.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic edited loan product');
    await editForm.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Loan product updated.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => updatedBody).not.toBeNull();
    expect(updatedBody).toMatchObject({
      name: 'Synthetic edited loan product',
      status: 'Active',
      interestRate: 12,
      charges: [{ id: 'charge-1', chargeName: 'Synthetic fee', chargeFeeType: 'Percentage', component: 'Loan Amount', value: 5, paymentMode: 'Payment Upon Processing And Disbursement' }],
    });
    await expect(page).toHaveURL(/\/settings\/products$/);
  });

  test('loan product edit does not save when existing charges are unavailable', async ({ page }) => {
    await mockSignedIn(page);
    let updates = 0;
    await page.route('**/api/settings/loan-products/loan-product-1', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: loanProduct });
      updates += 1;
      return route.fulfill({ json: loanProduct });
    });

    await page.goto('/settings/products/loan/loan-product-1/edit');
    await expect(page.getByText('Loan product charges could not be loaded.')).toBeVisible();
    expect(updates).toBe(0);
  });

  test('savings product form creates and edits products with POST and PUT', async ({ page }) => {
    let createdBody: Record<string, unknown> | null = null;
    let updatedBody: Record<string, unknown> | null = null;
    let savingsList: Record<string, unknown>[] = [];

    await mockSignedIn(page);

    await page.route((url) => url.pathname === '/api/accounting/ledgers', (route) =>
      route.fulfill({ json: syntheticLedgers }));
    await page.route((url) => url.pathname === '/api/settings/management-fee-ledgers', (route) =>
      route.fulfill({ json: syntheticLedgers }));
    await page.route((url) => url.pathname === '/api/settings/savings-products', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: savingsList });
      createdBody = route.request().postDataJSON() as Record<string, unknown>;
      return route.fulfill({ status: 201, json: { id: 'new-savings-product' } });
    });

    await page.goto('/settings/products');
    await page.getByRole('tab', { name: 'Savings product' }).click();
    await page.getByRole('button', { name: 'New savings product' }).click();
    await expect(page).toHaveURL(/\/settings\/products\/savings\/new$/);
    const createForm = page.getByRole('dialog', { name: 'Create savings product' });
    await expect(createForm).toBeVisible();
    const save = createForm.getByRole('button', { name: 'Save', exact: true });
    await expect(save).toBeDisabled();
    await createForm.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic e2e savings product');
    await choosePopupOption(page, 'Type *', 'Deposits');
    await choosePopupOption(page, 'Permission', 'Client');
    await expect(save).toBeDisabled();
    await choosePopupOption(page, 'Account name', 'Synthetic member deposits');
    await expect(createForm.getByRole('textbox', { name: 'General ledger code', exact: true })).toHaveValue('SYN-2001');
    await expect(save).toBeEnabled();
    await choosePopupOption(page, 'Interest Payout Account Name', 'Synthetic interest payable');
    await expect(createForm.getByRole('textbox', { name: 'Interest Payout General Ledger Code', exact: true })).toHaveValue('SYN-2200');
    await createForm.getByRole('checkbox', { name: 'Add Charges On Transfer' }).check();

    await createForm.getByRole('button', { name: 'Add charge' }).click();
    const contributionNames = await openPopupSelect(page, 'Charge name 1');
    await expect(contributionNames.menu.getByRole('option', { name: 'LOAN MANAGEMENT FEE', exact: true })).toBeVisible();
    await expect(contributionNames.menu.getByRole('option', { name: 'INSURANCE', exact: true })).toBeVisible();
    await expect(contributionNames.menu.getByRole('option', { name: 'LOAN RESTRUCTURING FEE', exact: true })).toBeVisible();
    await expect(contributionNames.menu.getByRole('option', { name: 'LOAN PENALTY', exact: true })).toBeVisible();
    await contributionNames.menu.getByRole('option', { name: 'LOAN MANAGEMENT FEE', exact: true }).click();

    await choosePopupOption(page, 'Transaction type 1', 'PayOut');
    const payOutNames = await openPopupSelect(page, 'Charge name 1');
    await expect(payOutNames.menu.getByRole('option', { name: 'LOAN PENALTY', exact: true })).toBeVisible();
    await expect(payOutNames.menu.getByRole('option', { name: 'INSURANCE', exact: true })).toHaveCount(0);
    await payOutNames.menu.getByRole('option', { name: 'LOAN PENALTY', exact: true }).click();
    await choosePopupOption(page, 'Transaction type 1', 'Contribution');
    await choosePopupOption(page, 'Charge name 1', 'LOAN MANAGEMENT FEE');
    await choosePopupOption(page, 'Occurance 1', 'Every Transaction');
    await choosePopupOption(page, 'Charge fee type 1', 'Percentage');
    await expect(createForm.getByRole('textbox', { name: 'Value (%) 1', exact: true })).toBeVisible();
    await choosePopupOption(page, 'Component type 1', 'Expression');
    await createForm.getByRole('textbox', { name: 'Value (%) 1', exact: true }).fill('5');

    await createForm.getByRole('button', { name: 'Add charge' }).click();
    await choosePopupOption(page, 'Transaction type 2', 'PayOut');
    await choosePopupOption(page, 'Charge name 2', 'LOAN PENALTY');
    await choosePopupOption(page, 'Occurance 2', 'First Transaction');
    await choosePopupOption(page, 'Charge fee type 2', 'Fixed');
    await choosePopupOption(page, 'Component type 2', 'Fixed');
    await createForm.getByRole('textbox', { name: 'Value 2', exact: true }).fill('12');

    await save.click();
    await expect(page.getByText('Savings product created.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => createdBody).not.toBeNull();
    expect(createdBody).toMatchObject({
      name: 'Synthetic e2e savings product',
      type: 'Deposits',
      permission: 'Client',
      accountName: 'Synthetic member deposits',
      generalLedgerCode: 'SYN-2001',
      interestPayoutAccountName: 'Synthetic interest payable',
      interestPayoutGeneralLedgerCode: 'SYN-2200',
      addChargesOnTransfer: true,
      charges: [
        {
          transactionType: 'Contribution',
          chargeName: 'LOAN MANAGEMENT FEE',
          occurance: 'EveryTransaction',
          chargeFeeType: 'Percentage',
          componentType: 'Expression',
          value: '5',
        },
        {
          transactionType: 'PayOut',
          chargeName: 'LOAN PENALTY',
          occurance: 'FirstTransaction',
          chargeFeeType: 'Fixed',
          componentType: 'Fixed',
          value: '12',
        },
      ],
    });
    await expect(page).toHaveURL(/\/settings\/products$/);

    savingsList = [savingsProduct];
    await page.reload();
    await page.route(
      (url) => url.pathname === '/api/settings/savings-products/savings-product-1',
      async (route) => {
        if (route.request().method() === 'GET') return route.fulfill({ json: savingsProduct });
        updatedBody = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({ json: { ...savingsProduct, ...updatedBody } });
      },
    );

    await page.getByRole('tab', { name: 'Savings product' }).click();
    await expect(page.getByRole('cell', { name: '9200000001', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'SYN-2001', exact: true })).toBeVisible();
    await chooseRowAction(page, 'Actions for savings product Synthetic savings product', 'Edit savings product Synthetic savings product');
    await expect(page).toHaveURL(/\/settings\/products\/savings\/savings-product-1\/edit$/);
    const editForm = page.getByRole('dialog', { name: 'Edit savings product' });
    await expect(editForm.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Synthetic savings product');
    await expect(editForm.getByRole('combobox', { name: /^Account name:/ })).toContainText('Synthetic member deposits');
    await expect(editForm.getByRole('textbox', { name: 'General ledger code', exact: true })).toHaveValue('SYN-2001');
    await expect(editForm.getByRole('textbox', { name: 'Value 1', exact: true })).toHaveValue('25');
    await expect(editForm.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();

    await editForm.getByRole('button', { name: 'Add charge' }).click();
    await choosePopupOption(page, 'Transaction type 2', 'PayOut');
    await choosePopupOption(page, 'Charge name 2', 'LOAN PENALTY');
    await choosePopupOption(page, 'Occurance 2', 'First Transaction');
    await choosePopupOption(page, 'Charge fee type 2', 'Fixed');
    await choosePopupOption(page, 'Component type 2', 'Fixed');
    await editForm.getByRole('textbox', { name: 'Value 2', exact: true }).fill('7');

    await editForm.getByRole('button', { name: 'Remove charge 1' }).click();
    await editForm.getByRole('textbox', { name: 'Value 1', exact: true }).fill('9');
    await editForm.getByRole('button', { name: 'Add charge' }).click();
    await choosePopupOption(page, 'Transaction type 2', 'Contribution');
    await choosePopupOption(page, 'Charge name 2', 'INSURANCE');
    await choosePopupOption(page, 'Occurance 2', 'Every Transaction');
    await choosePopupOption(page, 'Charge fee type 2', 'Fixed');
    await choosePopupOption(page, 'Component type 2', 'Fixed');
    await editForm.getByRole('textbox', { name: 'Value 2', exact: true }).fill('3');

    await editForm.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic edited savings product');
    await editForm.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Savings product updated.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => updatedBody).not.toBeNull();
    expect(updatedBody).toMatchObject({
      name: 'Synthetic edited savings product',
      type: 'Savings',
      permission: 'Client',
      accountName: 'Synthetic member deposits',
      generalLedgerCode: 'SYN-2001',
      addChargesOnTransfer: true,
      charges: [
        {
          transactionType: 'PayOut',
          chargeName: 'LOAN PENALTY',
          occurance: 'FirstTransaction',
          chargeFeeType: 'Fixed',
          componentType: 'Fixed',
          value: '9',
        },
        {
          transactionType: 'Contribution',
          chargeName: 'INSURANCE',
          occurance: 'EveryTransaction',
          chargeFeeType: 'Fixed',
          componentType: 'Fixed',
          value: '3',
        },
      ],
    });
    await expect(page).toHaveURL(/\/settings\/products$/);
  });
});

test.describe('Product setup coverage', () => {
  async function mockChargeOptions(page: Page) {
    await page.route((url) => url.pathname === '/api/accounting/ledgers', (route) =>
      route.fulfill({ json: syntheticLedgers }));
    await page.route((url) => url.pathname === '/api/settings/management-fee-ledgers', (route) =>
      route.fulfill({ json: syntheticLedgers }));
    await page.route((url) => url.pathname === '/api/accounting/tax-rates', (route) =>
      route.fulfill({ json: taxRates }));
  }

  test('fee and penalties add charge exposes documented types and posts a supported payload', async ({ page }) => {
    let createdBody: Record<string, unknown> | null = null;

    await mockSignedIn(page);
    await mockChargeOptions(page);
    await page.route((url) => url.pathname === '/api/settings/loan-products', (route) =>
      route.fulfill({ json: [loanProduct] }));
    await page.route((url) => url.pathname === '/api/settings/charges', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: [productCharge] });
      if (route.request().method() === 'POST') {
        createdBody = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({ status: 201, json: { ...productCharge, id: 'charge-2', chargeName: 'Synthetic new fee' } });
      }
      return route.fulfill({ status: 405, json: { error: 'Unexpected method' } });
    });

    await page.goto('/settings/products');
    await page.getByRole('tab', { name: 'Fee & penalties' }).click();
    await expect(page.getByRole('cell', { name: 'Synthetic fee', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add charge' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add charge' });
    await expect(dialog.getByRole('button', { name: 'Create', exact: true })).toBeVisible();
    await expect(dialog.getByText('Configure the amount, payment timing, and income ledger used when this charge posts.')).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: 'General Ledger Code' })).toBeEnabled();
    await expect(dialog.getByText('Tax assignment is not configured for charges yet.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Create', exact: true })).toBeDisabled();
    await dialog.getByRole('combobox', { name: 'Loan product' }).click();
    await page.getByRole('option', { name: 'Synthetic loan product' }).click();
    await expect(dialog.getByRole('button', { name: 'Create', exact: true })).toBeDisabled();
    await dialog.getByRole('textbox', { name: 'Charge Name' }).fill('Synthetic new fee');
    await expect(dialog.getByRole('button', { name: 'Create', exact: true })).toBeDisabled();

    const { menu } = await openPopupSelect(page, 'Calculation type');
    const optionNames = (await menu.getByRole('option').allTextContents()).map((name) => name.trim()).sort();
    expect(optionNames).toEqual(['Fixed', 'Percentage', 'Select an option']);
    await menu.getByRole('option', { name: 'Fixed', exact: true }).click();
    await dialog.getByRole('spinbutton', { name: 'Amount' }).fill('1000');
    await dialog.getByRole('combobox', { name: 'General Ledger Code' }).click();
    await page.getByRole('option', { name: /SYN-2001/ }).click();

    await expect(dialog.getByRole('button', { name: 'Create', exact: true })).toBeEnabled();
    await dialog.getByRole('button', { name: 'Create', exact: true }).click();

    await expect(page.getByText('Charge created.')).toBeVisible();
    await expect.poll(() => createdBody).not.toBeNull();
    expect(Object.keys(createdBody ?? {}).sort()).toEqual(['chargeFeeType', 'chargeName', 'component', 'incomeLedgerId', 'loanProductId', 'paymentMode', 'value']);
    expect(createdBody).toMatchObject({ chargeName: 'Synthetic new fee', chargeFeeType: 'Fixed', component: 'Loan Amount', value: 1000, incomeLedgerId: 'ledger-deposits', loanProductId: loanProduct.id });
  });

  test('fee and penalties view fields, update payload, and row action keyboard navigation', async ({ page }) => {
    let updatedBody: Record<string, unknown> | null = null;

    await mockSignedIn(page);
    await mockChargeOptions(page);
    await page.route((url) => url.pathname === '/api/settings/charges', (route) =>
      route.fulfill({ json: [productCharge] }));
    await page.route((url) => /^\/api\/settings\/charges\/[^/]+$/.test(url.pathname), async (route) => {
      if (route.request().method() === 'PUT') {
        updatedBody = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({ json: { ...productCharge, ...updatedBody } });
      }
      return route.fulfill({ json: productCharge });
    });

    await page.goto('/settings/products');
    await page.getByRole('tab', { name: 'Fee & penalties' }).click();

    const trigger = page.getByRole('button', { name: 'Actions for charge Synthetic fee' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu', { name: 'Actions for charge Synthetic fee' });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(menu.getByRole('menuitem').nth(1)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    await chooseRowAction(page, 'Actions for charge Synthetic fee', 'View charge Synthetic fee');
    const details = page.getByRole('dialog', { name: 'Charge details' });
    await expect(details).toBeVisible();
    await expect(details.getByText('Charge Name', { exact: true })).toBeVisible();
    await expect(details.getByText('Charge Type', { exact: true })).toBeVisible();
    await expect(details.getByText('General Ledger Code', { exact: true })).toBeVisible();
    await expect(details.getByText('Tax Rates', { exact: true })).toBeVisible();
    await expect(details).toContainText('Synthetic fee');
    await expect(details).toContainText('SYN-2001');
    await expect(details).toContainText('SYN-TAX-0');
    await details.getByRole('button', { name: 'Close', exact: true }).click();

    await chooseRowAction(page, 'Actions for charge Synthetic fee', 'Edit charge Synthetic fee');
    const editDialog = page.getByRole('dialog', { name: 'Edit charge' });
    await expect(editDialog.getByRole('button', { name: 'Update', exact: true })).toBeVisible();
    await expect(editDialog.getByRole('textbox', { name: 'Charge Name' })).toHaveValue('Synthetic fee');
    await editDialog.getByRole('textbox', { name: 'Charge Name' }).fill('Synthetic edited fee');
    await choosePopupOption(page, 'Calculation type', 'Percentage');
    await editDialog.getByRole('button', { name: 'Update', exact: true }).click();

    await expect(page.getByText('Charge updated.')).toBeVisible();
    await expect.poll(() => updatedBody).not.toBeNull();
    expect(Object.keys(updatedBody ?? {}).sort()).toEqual([
      'chargeFeeType', 'chargeName', 'component', 'incomeLedgerId', 'paymentMode', 'paymentUponLoanRepayment', 'value',
    ]);
    expect(updatedBody).toMatchObject({
      chargeName: 'Synthetic edited fee',
      chargeFeeType: 'Percentage',
      component: 'Loan Amount',
      value: 25,
      incomeLedgerId: 'ledger-deposits',
      paymentMode: 'Payment Upon Processing And Disbursement',
      paymentUponLoanRepayment: 'Yes',
    });
    expect(updatedBody).not.toHaveProperty('generalLedgerCode');
    expect(updatedBody).not.toHaveProperty('taxRates');
    expect(updatedBody).not.toHaveProperty('taxInclusive');
  });

  test('interest rate add and edit dialogs post supported payloads and radio keyboard works', async ({ page }) => {
    let createdBody: Record<string, unknown> | null = null;
    let updatedBody: Record<string, unknown> | null = null;

    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/settings/interest-rates', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: [interestRate] });
      if (route.request().method() === 'POST') {
        createdBody = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({ status: 201, json: { ...interestRate, id: 'interest-rate-2', name: 'Synthetic new rate' } });
      }
      return route.fulfill({ status: 405, json: { error: 'Unexpected method' } });
    });
    await page.route((url) => /^\/api\/settings\/interest-rates\/[^/]+$/.test(url.pathname), async (route) => {
      if (route.request().method() === 'PUT') {
        updatedBody = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({ json: { ...interestRate, ...updatedBody } });
      }
      return route.fulfill({ json: interestRate });
    });

    await page.goto('/settings/products');
    await page.getByRole('tab', { name: 'Interest rate' }).click();
    await expect(page.getByRole('cell', { name: 'Synthetic rate', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add new' }).click();
    const createDialog = page.getByRole('dialog', { name: 'Create Interest rate' });
    await createDialog.getByRole('textbox', { name: /^Name/ }).fill('Synthetic new rate');

    const { menu } = await openPopupSelect(page, 'Frequency type');
    await expect(menu.getByRole('option')).toHaveText([
      'Select an option',
      'Daily',
      'Weekly',
      'Monthly',
      'Quartely',
      'Yearly',
    ]);
    await menu.getByRole('option', { name: 'Monthly', exact: true }).click();

    await createDialog.getByRole('spinbutton', { name: /^Frequency/ }).fill('3');

    const fixedRadio = createDialog.getByRole('radio', { name: 'Fixed' });
    const variableRadio = createDialog.getByRole('radio', { name: 'Variable' });
    await expect(fixedRadio).toBeChecked();
    await fixedRadio.focus();
    await page.keyboard.press('ArrowRight');
    await expect(variableRadio).toBeChecked();
    await expect(fixedRadio).not.toBeChecked();

    await createDialog.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(page.getByText('Interest rate created.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => createdBody).not.toBeNull();
    expect(createdBody).toMatchObject({
      name: 'Synthetic new rate',
      description: '',
      frequencyType: 'Monthly',
      frequency: 3,
      interestRateType: 'Variable',
    });
    expect(createdBody).not.toHaveProperty('startDate');
    expect(createdBody).not.toHaveProperty('endDate');

    await chooseRowAction(page, 'Actions for interest rate Synthetic rate', 'Edit interest rate Synthetic rate');
    const editDialog = page.getByRole('dialog', { name: 'Edit Interest rate' });
    await expect(editDialog.getByRole('textbox', { name: /^Name/ })).toHaveValue('Synthetic rate');
    await editDialog.getByRole('textbox', { name: /^Name/ }).fill('Synthetic edited rate');
    await editDialog.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Interest rate updated.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);
    await expect.poll(() => updatedBody).not.toBeNull();
    expect(updatedBody).toMatchObject({
      name: 'Synthetic edited rate',
      frequencyType: 'Monthly',
      frequency: 1,
      interestRateType: 'Fixed',
    });
    expect(String(updatedBody?.startDate ?? '')).not.toBe('');
    expect(String(updatedBody?.endDate ?? '')).not.toBe('');
  });

  test('loan provisioning workspace exposes the approved rule configuration form', async ({ page }) => {
    await mockSignedIn(page);

    await page.goto('/settings/products');
    await page.getByRole('tab', { name: 'Loan provisioning' }).click();
    await expect(page.getByRole('heading', { name: 'Institution provisioning rules' })).toBeVisible();
    await expect(page.getByText('No provisioning rules are configured.')).toBeVisible();
    await page.evaluate(() => { const b = document.querySelector('dialog.notify-dialog button.notify-primary') as HTMLButtonElement; b?.click(); });
    await page.waitForTimeout(300);

    await page.getByRole('button', { name: 'Add rule' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add provisioning rule' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Rule code *' })).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Name *' })).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: /Provisioning rule status/ })).toContainText('Active');
    await expect(dialog.getByRole('combobox', { name: /Provisioning measurement basis/ })).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Category *' })).toBeVisible();
    await expect(dialog.getByRole('spinbutton', { name: 'Days from *' })).toBeVisible();
    await expect(dialog.getByRole('spinbutton', { name: 'Provision rate (%) *' })).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: /Category 1 liability ledger/ })).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: /Category 1 expense ledger/ })).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: /Category 1 recovery income ledger/ })).toBeVisible();
  });

  test('loan product view groups fields under documented section headings', async ({ page }) => {
    const detailedLoanProduct = {
      ...loanProduct,
      gracePeriodBeforeArrear: 7,
      capOnPrincipalBorrowed: 80,
      collateralType: 'Savings',
    };

    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/settings/loan-products', (route) =>
      route.fulfill({ json: [detailedLoanProduct] }));

    await page.goto('/settings/products');
    await chooseRowAction(page, 'Actions for loan product Synthetic loan product', 'View loan product Synthetic loan product');
    const dialog = page.getByRole('dialog', { name: 'Loan product details' });

    await expect(dialog.getByText('Summary', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Terms', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Settings', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Interest', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Repayments', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Guarantors and collateral', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Number of grace period before moving into arrear', { exact: true })).toBeVisible();
    await expect(dialog.getByText('% cap on principal Borrowed is required', { exact: true })).toBeVisible();
    await expect(dialog).toContainText('Savings');
  });
});
