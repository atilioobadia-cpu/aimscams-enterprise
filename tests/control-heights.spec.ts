import { expect, test } from '@playwright/test';
import { popupTrigger } from './helpers/popup-select';
import { isClientRecordUrl, mockSignedIn } from './helpers/session';

test('client filters use compact controls and distinguish keyboard focus', async ({ page }) => {
  await mockSignedIn(page);
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: [{
    id: 'synthetic-1', fullName: 'Synthetic client', clientType: 'Individual',
    status: 'Active', referenceNo: 'SYN-1', phone: null, email: null,
  }] }));
  await page.goto('/clients');

  const search = page.getByRole('searchbox', { name: 'Search clients' });
  await expect(search).toBeVisible();
  const typeTrigger = popupTrigger(page, 'Type');
  const controls = page.locator('.clients-filters input, .clients-filters button');
  expect(await controls.count()).toBeGreaterThan(0);
  for (const control of await controls.all()) {
    await expect(control).toHaveCSS('height', '32px');
  }
  await expect(typeTrigger.locator('..')).toHaveCSS('border-top-color', 'rgb(119, 119, 119)');
  await search.click();
  await expect(search).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Tab');
  await expect(typeTrigger).toHaveCSS('outline-style', 'solid');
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
  await page.route(isClientRecordUrl, (route) => route.fulfill({ json: [] }));
  await page.goto('/clients');
  const search = page.getByRole('searchbox', { name: 'Search clients' });
  await search.click();
  await expect(search).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Tab');
  await expect(popupTrigger(page, 'Type')).toHaveCSS('outline-style', 'solid');
});

test('shared pagination uses compact controls', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/access/savings-accounts', (route) => route.fulfill({ json: [{
    id: 'synthetic-1', accountNumber: 'SV-001', accountName: 'Synthetic savings',
    clientId: 'client-1', productId: 'product-1', type: 'Savings',
    status: 'Active', createdAt: '2026-11-01T08:00:00Z',
  }] }));
  await page.goto('/account/saving');
  const pageSize = popupTrigger(page, 'Rows per page for Savings accounts');
  await expect(pageSize).toBeVisible();
  const controls = page.locator('.ui-page-size button, .ui-pagination-controls button');
  expect(await controls.count()).toBeGreaterThan(1);
  for (const control of await controls.all()) {
    await expect(control).toHaveCSS('height', '32px');
  }
  await expect(pageSize.locator('..')).toHaveCSS('border-top-color', 'rgb(85, 85, 85)');
});
