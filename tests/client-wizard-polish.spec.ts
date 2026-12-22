import { expect, test } from '@playwright/test';
import { isClientRecordUrl, mockSignedIn } from './helpers/session';

test('registration remains compact, fixed and disconnected', async ({ page }) => {
  await mockSignedIn(page);
  let mutations = 0;
  await page.route(isClientRecordUrl, (route) => {
    if (route.request().method() !== 'GET') mutations += 1;
    return route.fulfill({ json: [] });
  });
  await page.goto('/clients');
  await page.getByRole('button', { name: 'Add Client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Client' });
  await expect(dialog.getByRole('button', { name: 'Create', exact: true })).toBeDisabled();
  await expect(dialog.getByLabel('Reference number')).toHaveValue('SYN-R-001');
  const next = dialog.getByRole('button', { name: 'Next', exact: true });
  for (let step = 0; step < 5; step += 1) await next.click();
  await expect(dialog.getByText('Employment', { exact: true })).toBeVisible();
  await dialog.getByLabel('Company name').fill('Synthetic company');
  const back = dialog.getByRole('button', { name: 'Back', exact: true });
  for (let step = 0; step < 5; step += 1) await back.click();
  await expect(dialog.getByLabel('Reference number')).toHaveValue('SYN-R-001');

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
  await expect(reference).toHaveCSS('height', '32px');
  await expect(dialog.getByRole('button', { name: 'Next', exact: true })).toHaveCSS('height', '32px');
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

test('registration wizard keeps its fields scrollable and footer inside the viewport', async ({ page }) => {
  await mockSignedIn(page);
  await page.goto('/clients');

  for (const viewport of [{ width: 959, height: 541 }, { width: 320, height: 720 }]) {
    await page.setViewportSize(viewport);
    await page.getByRole('button', { name: 'Add Client' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add Client' });
    const body = dialog.locator('.client-preview-body');
    const footer = dialog.locator('.client-preview-actions');

    const dialogBox = await dialog.boundingBox();
    const footerBox = await footer.boundingBox();
    if (!dialogBox || !footerBox) throw new Error('Registration dialog frame is not visible');
    expect(dialogBox.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox.x + dialogBox.width).toBeLessThanOrEqual(viewport.width);
    expect(dialogBox.y).toBeGreaterThanOrEqual(0);
    expect(dialogBox.y + dialogBox.height).toBeLessThanOrEqual(viewport.height);
    expect(footerBox.y + footerBox.height).toBeLessThanOrEqual(viewport.height);
    expect(await body.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    await expect(footer.getByRole('button', { name: 'Next', exact: true })).toBeVisible();

    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  }
});
