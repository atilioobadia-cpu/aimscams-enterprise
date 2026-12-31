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
  const searchControls = page.locator('.clients-filters input');
  const selectButtons = page.locator('.clients-filters .ui-popup-select-trigger');
  const actionButtons = page.locator('.clients-filters .clients-filter-actions button');
  expect((await searchControls.count()) + (await selectButtons.count()) + (await actionButtons.count())).toBeGreaterThan(0);
  for (const control of await searchControls.all()) {
    await expect(control).toHaveCSS('height', '28px');
  }
  for (const control of await selectButtons.all()) {
    await expect(control).toHaveCSS('height', '26px');
  }
  for (const control of await actionButtons.all()) {
    await expect(control).toHaveCSS('height', '28px');
  }
  await expect(typeTrigger.locator('..')).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  await search.click();
  await expect(search).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Tab');
  await expect(typeTrigger).toHaveCSS('outline-style', 'solid');
  await expect(page.locator('.data-grid tbody tr').first()).toHaveCSS('height', '36px');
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
  const sizeButtons = page.locator('.ui-page-size button');
  const navButtons = page.locator('.ui-pagination-controls button');
  expect((await sizeButtons.count()) + (await navButtons.count())).toBeGreaterThan(1);
  for (const control of await sizeButtons.all()) {
    await expect(control).toHaveCSS('height', '26px');
  }
  for (const control of await navButtons.all()) {
    await expect(control).toHaveCSS('height', '30px');
  }
  await expect(pageSize.locator('..')).toHaveCSS('border-top-color', 'rgb(174, 178, 184)');
});
