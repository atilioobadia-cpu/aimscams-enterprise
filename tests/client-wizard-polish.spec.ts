import { expect, test } from '@playwright/test';
import { isClientRecordUrl, mockSignedIn } from './helpers/session';

test('registration accordion stays fixed, gated and disconnected', async ({ page }) => {
  await mockSignedIn(page);
  let mutations = 0;
  await page.route(isClientRecordUrl, (route) => {
    if (route.request().method() !== 'GET') mutations += 1;
    return route.fulfill({ json: [] });
  });
  await page.goto('/clients');
  await page.getByRole('button', { name: 'Add Client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Client' });
  await expect(dialog.getByRole('button', { name: 'Create', exact: true })).toHaveCount(0);
  await expect(dialog.getByLabel('Reference number')).toHaveValue('SYN-R-001');
  await expect(dialog.getByRole('button', { name: 'Personal details', exact: true })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();

  const before = await dialog.boundingBox();
  await expect(dialog.getByText('Move', { exact: true })).toHaveCount(0);
  const header = dialog.locator('.client-preview-header');
  const headerBox = await header.boundingBox();
  if (!headerBox || !before) throw new Error('Dialog header is not visible');
  await page.mouse.move(headerBox.x + 5, headerBox.y + 5);
  await page.mouse.down();
  await page.mouse.move(headerBox.x + 45, headerBox.y + 45);
  await page.mouse.up();
  const after = await dialog.boundingBox();
  expect(after?.x).toBe(before.x);
  expect(after?.y).toBe(before.y);

  const reference = dialog.getByLabel('Reference number');
  await expect(reference).toHaveCSS('height', '36px');
  await expect(dialog.locator('.client-wizard-section-actions:not([hidden]) button')).toHaveCSS('height', '36px');
  await reference.click();
  await expect(reference).toHaveCSS('outline-style', 'none');
  await expect(reference).toHaveAttribute('data-pointer-focus', '');
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('combobox', { name: /^Branch name \*:/ })).toHaveCSS('outline-color', 'rgb(7, 134, 199)');
  await page.emulateMedia({ forcedColors: 'active' });
  await reference.click();
  await expect(reference).toHaveCSS('outline-style', 'solid');
  await page.emulateMedia({ forcedColors: 'none' });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(mutations).toBe(0);
});
