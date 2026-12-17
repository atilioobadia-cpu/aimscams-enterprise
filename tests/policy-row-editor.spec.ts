import { expect, test } from '@playwright/test';
import { chooseRowAction } from './helpers/row-actions';
import { mockSignedIn } from './helpers/session';

const policy = {
  id: 'policy-synthetic',
  code: 'SIM-POLICY',
  name: 'Synthetic policy',
  description: 'Synthetic development data',
  status: 'Approved',
  content: {
    accountingSetting: [
      { accountType: 'Loan Portfolio Account', accounts: 'SIM GL 0001', type: 'Debit' },
    ],
  },
};

test('policy row lookups stay typeable when unavailable and show keyboard focus', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/settings/membership-policies', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/credit-product-policies', (route) => route.fulfill({ json: [policy] }));
  await page.route('**/api/settings/holidays', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/users', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/charges', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));

  await page.goto('/settings/policies');
  await page.getByRole('tab', { name: 'Credit Product Policy' }).click();
  await chooseRowAction(page, 'Actions for Synthetic policy', 'Edit');

  const dialog = page.getByRole('dialog', { name: 'Edit Credit Product Policy' });
  await dialog.getByRole('tab', { name: 'Accounting Setting' }).click();

  const accountType = dialog.getByRole('combobox', { name: 'Account Type, row 1' });
  const accounts = dialog.getByRole('combobox', { name: 'Accounts, row 1' });
  await expect(accountType).toBeVisible();
  await expect(accountType).toHaveValue('Loan Portfolio Account');
  await expect(accounts).toBeVisible();
  await expect(accounts).not.toBeDisabled();
  await expect(accounts).toHaveValue('SIM GL 0001');

  const lookupRoot = accounts.locator('xpath=ancestor::div[contains(@class, "policy-inline-select")][1]');
  await expect(lookupRoot).toHaveAttribute('data-unavailable', 'true');

  await accounts.click();
  await expect(accounts).toHaveAttribute('aria-expanded', 'true');
  await accounts.fill('SIM GL 9999 unavailable');
  await expect(accounts).toHaveValue('SIM GL 9999 unavailable');
  await expect(dialog.getByRole('status').filter({ hasText: 'Unavailable' })).toBeVisible();

  await accountType.focus();
  await expect(accountType).toHaveCSS('outline-style', 'solid');
  await expect(accountType).toHaveCSS('outline-color', 'rgb(7, 134, 199)');

  await accounts.focus();
  const lookupShell = lookupRoot.locator(':scope > div').first();
  await expect(lookupShell).toHaveCSS('outline-style', 'solid');
  await expect(lookupShell).toHaveCSS('outline-color', 'rgb(8, 123, 181)');

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).not.toBeVisible();
});
