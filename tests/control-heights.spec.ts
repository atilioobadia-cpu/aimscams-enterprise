import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test('client filters use compact controls and distinguish keyboard focus', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [{
    id: 'synthetic-1', fullName: 'Synthetic client', clientType: 'Individual',
    status: 'Active', referenceNo: 'SYN-1', phone: null, email: null,
  }] }));
  await page.goto('/clients');

  await expect(page.getByRole('searchbox', { name: 'Search loaded clients' })).toBeVisible();
  const controls = page.locator('.clients-filters input, .clients-filters select, .clients-filters button');
  expect(await controls.count()).toBeGreaterThan(0);
  for (const control of await controls.all()) {
    await expect(control).toHaveCSS('height', '32px');
  }
  await expect(page.getByRole('combobox', { name: 'Type', exact: true })).toHaveCSS('border-top-color', 'rgb(119, 119, 119)');
  const search = page.getByRole('searchbox', { name: 'Search loaded clients' });
  await search.click();
  await expect(search).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Type', exact: true })).toHaveCSS('outline-style', 'solid');
  await expect(page.locator('.data-grid tbody tr').first()).toHaveCSS('height', '32px');
  await page.keyboard.press('Shift+Tab');
  await expect(search).toHaveCSS('outline-style', 'solid');
  await search.click();
  await expect(search).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('a');
  await expect(search).toHaveCSS('outline-style', 'solid');
});

test('forced colors retain field focus for pointer and keyboard use', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await mockSignedIn(page);
  await page.route('**/api/clients**', (route) => route.fulfill({ json: [] }));
  await page.goto('/clients');
  const search = page.getByRole('searchbox', { name: 'Search loaded clients' });
  await search.click();
  await expect(search).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Type', exact: true })).toHaveCSS('outline-style', 'solid');
});

test('shared pagination uses compact controls', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/access/savings-accounts', (route) => route.fulfill({ json: [{
    id: 'synthetic-1', accountNumber: 'SV-001', accountName: 'Synthetic savings',
    clientId: 'client-1', productId: 'product-1', type: 'Savings',
    status: 'Active', createdAt: '2026-11-01T08:00:00Z',
  }] }));
  await page.goto('/account/saving');
  await expect(page.getByRole('combobox', { name: 'Rows per page for Savings accounts' })).toBeVisible();
  const controls = page.locator('.ui-page-size select, .ui-pagination-controls button');
  expect(await controls.count()).toBeGreaterThan(1);
  for (const control of await controls.all()) {
    await expect(control).toHaveCSS('height', '32px');
  }
  await expect(controls.first()).toHaveCSS('border-top-color', 'rgb(85, 85, 85)');
});
