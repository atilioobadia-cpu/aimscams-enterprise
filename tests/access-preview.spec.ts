import { expect, test } from '@playwright/test';
import { mockSignedIn, mockSignedOut } from './helpers/session';

test('opens the staff access page with a functional login form', async ({ page }) => {
  await mockSignedOut(page);
  await page.goto('/access');
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
  await expect(page.getByLabel('Email')).toBeEnabled();
  await expect(page.getByLabel('Password')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('a restored session redirects directly to the dashboard', async ({ page }, testInfo) => {
  await mockSignedIn(page);

  await page.goto('/access');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText('Member totals are connected.', { exact: false })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('restored-session-dashboard.png') });
});
