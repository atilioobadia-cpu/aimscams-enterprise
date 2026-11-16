import { expect, test } from '@playwright/test';

test('opens the staff access page with a functional login form', async ({ page }) => {
  await page.goto('/access');
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
  await expect(page.getByLabel('Email')).toBeEnabled();
  await expect(page.getByLabel('Password')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('a restored session can open the dashboard', async ({ page }, testInfo) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: { authenticated: true, userId: 'synthetic-user' },
  }));
  await page.route('**/api/dashboard/members', (route) => route.fulfill({
    json: { totalMembers: '0', activeMembers: '0' },
  }));
  await page.goto('/access');
  await expect(page.getByRole('link', { name: 'Open dashboard' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('signed-in-access.png') });
  await page.getByRole('link', { name: 'Open dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText('Reporting is not connected', { exact: false })).toBeVisible();
});
