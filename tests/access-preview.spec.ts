import { expect, test } from '@playwright/test';

test('opens the staff access page with a functional login form', async ({ page }) => {
  await page.goto('/access');
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
  await expect(page.getByLabel('Email')).toBeEnabled();
  await expect(page.getByLabel('Password')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});
