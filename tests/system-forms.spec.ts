import { expect, test, type Page } from '@playwright/test';
import { choosePopupOption } from './helpers/popup-select';
import { chooseRowAction } from './helpers/row-actions';
import { mockSignedIn } from './helpers/session';

type SavingsBody = {
  accountNumber: string;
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
  tenureMin: 1,
  tenureMax: 12,
  tenureUnit: 'Months',
};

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
};

const savingsClients = [
  {
    id: 'client-1', fullName: 'Member 1', referenceNo: 'REF-001', status: 'Active',
  },
  {
    id: 'client-9', fullName: 'Synthetic new member', referenceNo: 'REF-009', status: 'Active',
  },
];

async function mockSavingsOptions(page: Page) {
  await page.route((url) => url.pathname === '/api/clients', (route) =>
    route.fulfill({ json: savingsClients }));
  await page.route((url) => url.pathname === '/api/settings/savings-products', (route) =>
    route.fulfill({ json: route.request().method() === 'GET' ? [savingsProduct] : {} }));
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
      accountNumber: 'SV-001',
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
          ...body,
          memberName: 'Synthetic new member',
          productName: 'Synthetic savings product',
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
    await expect(records.locator('tbody tr').first()).toContainText('SV-001');
    await expect(records.locator('tbody tr').first()).toContainText('Member 1');
    await expect(records.locator('tbody tr').first()).toContainText('Synthetic savings product');

    await page.getByRole('button', { name: 'New savings account' }).click();
    const createDialog = page.getByRole('dialog', { name: 'New savings account' });
    await expect(createDialog).toBeVisible();
    await createDialog.getByRole('textbox', { name: 'Account number (optional)' }).fill('SV-900');
    await createDialog.getByRole('textbox', { name: 'Account name' }).fill('Synthetic CRUD account');
    await choosePopupOption(page, 'Client or member', 'Synthetic new member · REF-009');
    await choosePopupOption(page, 'Savings product', 'Synthetic savings product · Savings');
    await choosePopupOption(page, 'Account type', 'Current');
    await choosePopupOption(page, 'Account status', 'Inactive');
    await createDialog.getByRole('button', { name: 'Save account', exact: true }).click();
    await expect(page.getByText('Savings account created.')).toBeVisible();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]).toMatchObject({
      accountNumber: 'SV-900',
      accountName: 'Synthetic CRUD account',
      clientId: 'client-9',
      productId: 'savings-product-1',
      type: 'Current',
      status: 'Inactive',
    });
    await expect(records.locator('tbody tr').first()).toContainText('SV-900');

    await chooseRowAction(page, 'Actions for savings account SV-900', 'View savings account SV-900');
    const detailsDialog = page.getByRole('dialog', { name: 'Savings account details' });
    await expect(detailsDialog).toBeVisible();
    await expect(detailsDialog).toContainText('Synthetic new member');
    await expect(detailsDialog).toContainText('Synthetic savings product');
    await detailsDialog.getByRole('button', { name: 'Close', exact: true }).click();

    await chooseRowAction(page, 'Actions for savings account SV-900', 'Edit savings account SV-900');
    const editDialog = page.getByRole('dialog', { name: 'Edit savings account' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByRole('textbox', { name: 'Account number *' })).toHaveValue('SV-900');
    await expect(editDialog.getByRole('textbox', { name: 'Account number *' })).toBeDisabled();
    await editDialog.getByRole('textbox', { name: 'Account name' }).fill('Synthetic edited account');
    await choosePopupOption(page, 'Account status', 'Active');
    await editDialog.getByRole('button', { name: 'Save account', exact: true }).click();
    await expect(page.getByText('Savings account updated.')).toBeVisible();
    await expect.poll(() => puts.length).toBe(1);
    expect(puts[0].id).toBe('savings-2');
    expect(puts[0].body).toMatchObject({
      accountNumber: 'SV-900',
      accountName: 'Synthetic edited account',
      status: 'Active',
    });

    await chooseRowAction(page, 'Actions for savings account SV-900', 'Delete savings account SV-900');
    const deleteDialog = page.getByRole('dialog', { name: 'Delete savings account' });
    await expect(deleteDialog).toBeVisible();
    await deleteDialog.getByRole('button', { name: 'Delete account' }).click();
    await expect(page.getByText('Savings account deleted.')).toBeVisible();
    await expect.poll(() => deletes).toEqual(['savings-2']);
    await expect(records.locator('tbody tr').first()).toContainText('SV-001');
    await expect(records.locator('tbody tr').first()).toContainText('Member 1');
    await expect(page.getByRole('button', { name: 'Actions for savings account SV-900' })).toHaveCount(0);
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

    await expect(dialog.getByRole('alert')).toHaveText('Select a client and savings product before saving.');
    expect(postCount).toBe(0);
  });

  test('loan product form creates and edits products with POST and PUT', async ({ page }) => {
    let createdBody: Record<string, unknown> | null = null;
    let updatedBody: Record<string, unknown> | null = null;
    let loanList: Record<string, unknown>[] = [];

    await mockSignedIn(page);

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
    await createForm.getByRole('textbox', { name: 'Loan Type', exact: true }).fill('Synthetic');
    await createForm.getByRole('spinbutton', { name: 'Minimum Loan Amount', exact: true }).fill('100000');
    await createForm.getByRole('spinbutton', { name: 'Maximum Loan Amount', exact: true }).fill('500000');
    await createForm.getByRole('spinbutton', { name: 'Interest Rate', exact: true }).fill('9.5');
    await createForm.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Loan product created.')).toBeVisible();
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
    await page.route(
      (url) => url.pathname === '/api/settings/loan-products/loan-product-1',
      async (route) => {
        if (route.request().method() === 'GET') return route.fulfill({ json: loanProduct });
        updatedBody = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({ json: { ...loanProduct, ...updatedBody } });
      },
    );

    await chooseRowAction(page, 'Actions for loan product Synthetic loan product', 'Edit loan product Synthetic loan product');
    await expect(page).toHaveURL(/\/settings\/products\/loan\/loan-product-1\/edit$/);
    const editForm = page.getByRole('dialog', { name: 'Edit loan product' });
    await expect(editForm.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Synthetic loan product');
    await editForm.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic edited loan product');
    await editForm.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Loan product updated.')).toBeVisible();
    await expect.poll(() => updatedBody).not.toBeNull();
    expect(updatedBody).toMatchObject({
      name: 'Synthetic edited loan product',
      status: 'Active',
      interestRate: 12,
    });
    await expect(page).toHaveURL(/\/settings\/products$/);
  });

  test('savings product form creates and edits products with POST and PUT', async ({ page }) => {
    let createdBody: Record<string, unknown> | null = null;
    let updatedBody: Record<string, unknown> | null = null;
    let savingsList: Record<string, unknown>[] = [];

    await mockSignedIn(page);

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
    await createForm.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic e2e savings product');
    await choosePopupOption(page, 'Type *', 'Deposits');
    const permission = createForm.getByRole('combobox', { name: 'Permission' });
    await permission.fill('Client');
    await permission.press('Enter');
    await expect(permission).toHaveValue('Client');
    await createForm.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Savings product created.')).toBeVisible();
    await expect.poll(() => createdBody).not.toBeNull();
    expect(createdBody).toMatchObject({
      name: 'Synthetic e2e savings product',
      type: 'Deposits',
      permission: 'Client',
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
    await chooseRowAction(page, 'Actions for savings product Synthetic savings product', 'Edit savings product Synthetic savings product');
    await expect(page).toHaveURL(/\/settings\/products\/savings\/savings-product-1\/edit$/);
    const editForm = page.getByRole('dialog', { name: 'Edit savings product' });
    await expect(editForm.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Synthetic savings product');
    await editForm.getByRole('textbox', { name: 'Name', exact: true }).fill('Synthetic edited savings product');
    await editForm.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Savings product updated.')).toBeVisible();
    await expect.poll(() => updatedBody).not.toBeNull();
    expect(updatedBody).toMatchObject({
      name: 'Synthetic edited savings product',
      type: 'Savings',
      permission: 'Client',
    });
    await expect(page).toHaveURL(/\/settings\/products$/);
  });
});
