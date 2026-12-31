import { expect, test } from '@playwright/test';
import { isClientRecordUrl, mockSignedIn } from './helpers/session';

test('registration wizard advances one visible section at a time without saving', async ({ page }) => {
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
  const visibleSection = dialog.locator('.client-preview-fields:visible legend');
  await dialog.getByRole('combobox', { name: /^Policy \*:/ }).click();
  await page.getByRole('option', { name: 'Synthetic individual policy' }).click();
  await dialog.getByRole('combobox', { name: 'Date of joining *' }).click();
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await dialog.getByRole('button', { name: 'Personal details' }).click();
  await expect(visibleSection).toHaveText('Personal details');
  await expect(dialog.locator('.client-preview-fields:visible')).toHaveCount(1);
  await expect(dialog.getByRole('button', { name: 'Personal details' })).toHaveAttribute('aria-expanded', 'true');
  await dialog.getByLabel('Full name').fill('Synthetic Client');
  await dialog.getByRole('button', { name: 'Contact details' }).click();
  await expect(visibleSection).toHaveText('Contact details');
  await expect(dialog.locator('.client-preview-fields:visible')).toHaveCount(1);
  await dialog.getByLabel('Mobile number').fill('0700000001');
  await dialog.getByRole('button', { name: 'Identity number' }).click();
  await expect(visibleSection).toHaveText('Identity number');
  await expect(dialog.locator('.client-preview-fields:visible')).toHaveCount(1);
  await dialog.getByLabel('National ID number').fill('123456789');
  await dialog.getByLabel('Tax number').fill('987654321');
  await dialog.getByRole('button', { name: 'Residence' }).click();
  await expect(visibleSection).toHaveText('Residence');
  await expect(dialog.locator('.client-preview-fields:visible')).toHaveCount(1);
  await dialog.getByLabel('District / city').fill('Mwanza');
  await dialog.getByRole('button', { name: 'Employment' }).click();
  await expect(visibleSection).toHaveText('Employment');
  await expect(dialog.locator('.client-preview-fields:visible')).toHaveCount(1);
  await dialog.getByLabel('Company name').fill('Synthetic company');
  await dialog.getByRole('button', { name: 'Membership details' }).click();
  await expect(visibleSection).toHaveText('Membership details');
  await expect(dialog.locator('.client-preview-fields:visible')).toHaveCount(1);
  await expect(dialog.getByLabel('Reference number')).toHaveValue('SYN-R-001');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(mutations).toBe(0);
});

test('shared wizard fields use compact three-column desktop layout and responsive columns', async ({ page }) => {
  await mockSignedIn(page);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/clients');
  await page.getByRole('button', { name: 'Add Client' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Client' });
  const fields = dialog.locator('.client-preview-fields:not([hidden])');
  await expect(dialog.locator('.client-preview-fields:visible')).toHaveCount(1);

  const desktopGrid = await fields.evaluate((element) => {
    const style = getComputedStyle(element);
    return { columns: style.gridTemplateColumns.trim().split(/\s+/).length, width: element.clientWidth };
  });
  expect(desktopGrid.columns).toBe(2);
  expect(desktopGrid.width).toBeLessThanOrEqual(1260);

  await page.setViewportSize({ width: 1024, height: 768 });
  await expect.poll(() => fields.evaluate((element) => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length)).toBe(2);

  await page.setViewportSize({ width: 720, height: 900 });
  await expect.poll(() => fields.evaluate((element) => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length)).toBe(2);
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
    await expect(footer.getByRole('button', { name: 'Create', exact: true })).toBeVisible();

    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  }
});
