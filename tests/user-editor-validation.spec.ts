import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test('user editor explains missing required teller settings before saving', async ({ page }) => {
  let inviteAttempts = 0;
  await mockSignedIn(page);
  await page.route('**/api/settings/users', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: ['Teller'] }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/users/invite', (route) => {
    inviteAttempts += 1;
    return route.fulfill({ status: 204 });
  });

  await page.goto('/settings/administrator');
  await page.getByRole('button', { name: 'New user' }).click();
  const editor = page.getByRole('dialog', { name: 'New user' });
  await editor.getByRole('textbox', { name: 'Name', exact: true }).fill('Teller');
  await editor.getByRole('textbox', { name: 'Surname' }).fill('Tester');
  await editor.getByRole('textbox', { name: 'Email Address', exact: true }).fill('teller@example.invalid');
  await editor.getByRole('textbox', { name: 'Phone Number' }).fill('123456789');
  await editor.getByLabel('Is teller').check();
  await editor.getByRole('textbox', { name: 'Teller Name' }).fill('Test Teller');
  await editor.getByRole('button', { name: 'Save' }).click();

  const error = page.getByRole('dialog', { name: 'Error' });
  await expect(error).toContainText('Complete teller setup');
  await expect(error).toContainText('overage ledger');
  await expect(error).toContainText('shortage ledger');
  expect(inviteAttempts).toBe(0);
});
