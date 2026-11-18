import { expect, test } from '@playwright/test';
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

test.describe('System form coverage', () => {
  test('savings account dialogs create, view, edit and delete API-backed records', async ({ page }) => {
    const seed: SavingsBody & { id: string; createdAt: string } = {
      id: 'savings-1',
      accountNumber: 'SV-001',
      accountName: 'Synthetic savings',
      clientId: 'client-1',
      productId: 'savings-product-1',
      type: 'Savings',
      status: 'Active',
      createdAt: '2026-11-01T08:00:00Z',
    };
    let accounts: (typeof seed)[] = [seed];
    const posts: SavingsBody[] = [];
    const puts: { id: string; body: SavingsBody }[] = [];
    const deletes: string[] = [];

    await mockSignedIn(page);

    // Mock the savings list endpoint with mutable synthetic API data.
    await page.route((url) => url.pathname === '/api/access/savings-accounts', async (route) => {
      const method = route.request().method();
      if (method === 'GET') return route.fulfill({ json: accounts });
      if (method === 'POST') {
        const body = route.request().postDataJSON() as SavingsBody;
        posts.push(body);
        const created = { id: 'savings-2', ...body, createdAt: '2026-11-02T08:00:00Z' };
        accounts = [created, ...accounts];
        return route.fulfill({ status: 201, json: created });
      }
      return route.fulfill({ status: 405, json: { error: 'Unexpected method' } });
    });

    // Mock detail operations for the same mutable records.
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

    // Open the seeded savings list through the Accounts sidebar route.
    await page.goto('/account/saving');
    const records = page.locator('section[aria-label="Savings accounts"]');
    await expect(page.getByRole('heading', { name: 'Savings', level: 1 })).toBeVisible();
    await expect(records.locator('tbody tr').first()).toContainText('SV-001');
    await expect(records.locator('tbody tr').first()).toContainText('Synthetic savings');

    // Create a savings account and inspect the submitted body.
    await page.getByRole('button', { name: 'New savings account' }).click();
    const createDialog = page.getByRole('dialog', { name: 'New savings account' });
    await expect(createDialog).toBeVisible();
    await createDialog.getByRole('textbox', { name: 'Account number *' }).fill('SV-900');
    await createDialog.getByRole('textbox', { name: 'Account name' }).fill('Synthetic CRUD account');
    await createDialog.getByRole('textbox', { name: 'Client ID *' }).fill('client-9');
    await createDialog.getByRole('textbox', { name: 'Product ID *' }).fill('savings-product-1');
    await createDialog.getByLabel('Type').selectOption('Current');
    await createDialog.getByLabel('Status').selectOption('Inactive');
    await createDialog.getByRole('button', { name: 'Save', exact: true }).click();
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

    // View the new account in its details dialog.
    await chooseRowAction(page, 'Actions for savings account SV-900', 'View savings account SV-900');
    const detailsDialog = page.getByRole('dialog', { name: 'Savings account details' });
    await expect(detailsDialog).toBeVisible();
    await expect(detailsDialog.getByText('client-9')).toBeVisible();
    await detailsDialog.getByRole('button', { name: 'Close', exact: true }).click();

    // Edit the new account through the edit dialog and inspect the PUT body.
    await chooseRowAction(page, 'Actions for savings account SV-900', 'Edit savings account SV-900');
    const editDialog = page.getByRole('dialog', { name: 'Edit savings account' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByRole('textbox', { name: 'Account number *' })).toHaveValue('SV-900');
    await editDialog.getByRole('textbox', { name: 'Account name' }).fill('Synthetic edited account');
    await editDialog.getByLabel('Status').selectOption('Active');
    await editDialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Savings account updated.')).toBeVisible();
    await expect.poll(() => puts.length).toBe(1);
    expect(puts[0].id).toBe('savings-2');
    expect(puts[0].body).toMatchObject({
      accountNumber: 'SV-900',
      accountName: 'Synthetic edited account',
      status: 'Active',
    });

    // Delete the new account and verify the DELETE endpoint and refreshed grid.
    await chooseRowAction(page, 'Actions for savings account SV-900', 'Delete savings account SV-900');
    const deleteDialog = page.getByRole('dialog', { name: 'Delete savings account' });
    await expect(deleteDialog).toBeVisible();
    await deleteDialog.getByRole('button', { name: 'Delete account' }).click();
    await expect(page.getByText('Savings account deleted.')).toBeVisible();
    await expect.poll(() => deletes).toEqual(['savings-2']);
    await expect(records.locator('tbody tr').first()).toContainText('SV-001');
    await expect(records.locator('tbody tr').first()).toContainText('Synthetic savings');
    await expect(page.getByRole('button', { name: 'Actions for savings account SV-900' })).toHaveCount(0);
  });

  test('savings form validates required fields before calling the API', async ({ page }) => {
    await mockSignedIn(page);
    let postCount = 0;
    await page.route((url) => url.pathname === '/api/access/savings-accounts', async (route) => {
      if (route.request().method() === 'POST') postCount += 1;
      return route.fulfill({ json: [] });
    });

    // Open the create dialog and submit it without any required values.
    await page.goto('/account/saving');
    await page.getByRole('button', { name: 'New savings account' }).click();
    const dialog = page.getByRole('dialog', { name: 'New savings account' });
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();

    // The validation message appears and no POST is attempted.
    await expect(dialog.getByRole('alert')).toHaveText('Account number, client ID and product ID are required.');
    expect(postCount).toBe(0);
  });

  test('loan product form creates and edits products with POST and PUT', async ({ page }) => {
    let createdBody: Record<string, unknown> | null = null;
    let updatedBody: Record<string, unknown> | null = null;
    let loanList: Record<string, unknown>[] = [];

    await mockSignedIn(page);

    // Mock the loan product list and create endpoint with a mutable list fixture.
    await page.route((url) => url.pathname === '/api/settings/loan-products', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: loanList });
      createdBody = route.request().postDataJSON() as Record<string, unknown>;
      return route.fulfill({ status: 201, json: { id: 'new-loan-product' } });
    });

    // Create a loan product from the Products page.
    await page.goto('/settings/products');
    await page.getByRole('link', { name: 'New loan product' }).click();
    await expect(page).toHaveURL(/\/settings\/products\/loan\/new$/);
    const createForm = page.locator('section[aria-label="Loan product form"]');
    await expect(page.getByRole('heading', { name: 'Create loan product', level: 1 })).toBeVisible();
    await createForm.getByLabel('Name *').fill('Synthetic e2e loan product');
    await createForm.getByLabel('Loan Type').fill('Synthetic');
    await createForm.getByLabel('Minimum Loan Amount', { exact: true }).fill('100000');
    await createForm.getByLabel('Maximum Loan Amount', { exact: true }).fill('500000');
    await createForm.getByLabel('Interest Rate', { exact: true }).fill('9.5');
    await createForm.getByRole('button', { name: 'Save', exact: true }).click();

    // Verify the POST body, success toast and return to the Products page.
    await expect(page.getByText('Loan product created.')).toBeVisible();
    await expect.poll(() => createdBody).not.toBeNull();
    expect(createdBody).toMatchObject({
      name: 'Synthetic e2e loan product',
      loanType: 'Synthetic',
      minimumLoanAmount: 100000,
      maximumLoanAmount: 500000,
      interestRate: 9.5,
    });
    await expect(page).toHaveURL(/\/settings\/products$/);

    // Seed the list with a product that can be edited, then reload so it fetches the fixture.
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

    // Edit the seeded product and change its name.
    await chooseRowAction(page, 'Actions for loan product Synthetic loan product', 'Edit loan product Synthetic loan product');
    await expect(page).toHaveURL(/\/settings\/products\/loan\/loan-product-1\/edit$/);
    const editForm = page.locator('section[aria-label="Loan product form"]');
    await expect(page.getByRole('heading', { name: 'Edit loan product', level: 1 })).toBeVisible();
    await expect(editForm.getByLabel('Name *')).toHaveValue('Synthetic loan product');
    await editForm.getByLabel('Name *').fill('Synthetic edited loan product');
    await editForm.getByRole('button', { name: 'Save', exact: true }).click();

    // Verify the PUT body, success toast and return to the Products page.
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

    // Mock the savings product list and create endpoint with a mutable list fixture.
    await page.route((url) => url.pathname === '/api/settings/savings-products', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: savingsList });
      createdBody = route.request().postDataJSON() as Record<string, unknown>;
      return route.fulfill({ status: 201, json: { id: 'new-savings-product' } });
    });

    // Create a savings product and choose a permission in the searchable combobox.
    await page.goto('/settings/products');
    await page.getByRole('button', { name: 'Savings product' }).click();
    await page.getByRole('link', { name: 'New savings product' }).click();
    await expect(page).toHaveURL(/\/settings\/products\/savings\/new$/);
    const createForm = page.locator('section[aria-label="Savings product form"]');
    await expect(page.getByRole('heading', { name: 'Create savings product', level: 1 })).toBeVisible();
    await createForm.getByLabel('Name *').fill('Synthetic e2e savings product');
    await createForm.getByLabel('Type *').selectOption('Deposits');
    const permission = createForm.getByRole('combobox', { name: 'Permission' });
    await permission.fill('Client');
    await permission.press('Enter');
    await expect(permission).toHaveValue('Client');
    await createForm.getByRole('button', { name: 'Save', exact: true }).click();

    // Verify the POST body, success toast and return to the Products page.
    await expect(page.getByText('Savings product created.')).toBeVisible();
    await expect.poll(() => createdBody).not.toBeNull();
    expect(createdBody).toMatchObject({
      name: 'Synthetic e2e savings product',
      type: 'Deposits',
      permission: 'Client',
    });
    await expect(page).toHaveURL(/\/settings\/products$/);

    // Seed the list with a product that can be edited, then reload so it fetches the fixture.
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

    // Edit the seeded savings product and change its name.
    await page.getByRole('button', { name: 'Savings product' }).click();
    await chooseRowAction(page, 'Actions for savings product Synthetic savings product', 'Edit savings product Synthetic savings product');
    await expect(page).toHaveURL(/\/settings\/products\/savings\/savings-product-1\/edit$/);
    const editForm = page.locator('section[aria-label="Savings product form"]');
    await expect(page.getByRole('heading', { name: 'Edit savings product', level: 1 })).toBeVisible();
    await expect(editForm.getByLabel('Name *')).toHaveValue('Synthetic savings product');
    await editForm.getByLabel('Name *').fill('Synthetic edited savings product');
    await editForm.getByRole('button', { name: 'Save', exact: true }).click();

    // Verify the PUT body, success toast and return to the Products page.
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
