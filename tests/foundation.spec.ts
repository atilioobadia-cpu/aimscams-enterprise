import { expect, test } from '@playwright/test';

test('shows the frontend foundation without implying business features exist', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle('AIMSCAMS Enterprise');
  await expect(page.getByRole('heading', { name: 'Frontend foundation', level: 1 })).toBeVisible();
  await expect(page.getByText('No customer or financial data is shown here.')).toBeVisible();
  await expect(page.getByRole('main')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('foundation.png'), fullPage: true });
});
