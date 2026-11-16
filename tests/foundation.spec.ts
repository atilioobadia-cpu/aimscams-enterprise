import { expect, test } from '@playwright/test';

test('shows the frontend foundation without implying business features exist', async ({ page }, testInfo) => {
  // The shared shell now renders on "/" and its header probes the session.
  // The Playwright web server has no .NET backend, so answer the probe locally;
  // otherwise the Vite proxy's 502 is recorded as a console error.
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { authenticated: false } }));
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
