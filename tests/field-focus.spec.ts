import { expect, test } from '@playwright/test';
import { mockSignedIn, mockSignedOut } from './helpers/session';

test('login and recovery fields retain visible keyboard focus', async ({ page }) => {
  await mockSignedOut(page);
  await page.route('**/api/auth/password-reset/start', (route) => route.fulfill({
    json: { accepted: true, challengeId: 'synthetic-challenge' },
  }));
  await page.goto('/access');
  const email = page.getByLabel('Email');
  await email.click();
  await expect(email).toHaveCSS('outline-style', 'none');
  await page.getByLabel('Password').click();
  await page.keyboard.press('Shift+Tab');
  await expect(email).toBeFocused();
  await expect(email).toHaveCSS('outline-style', 'solid');
  await page.getByRole('button', { name: 'Forgot password' }).click();
  await page.getByLabel('Email').fill('dev@example.invalid');
  await page.getByRole('button', { name: 'Send OTP' }).click();
  const otp = page.locator('.otp-box').first();
  await otp.click();
  await expect(otp).not.toHaveCSS('border-top-color', 'rgb(3, 169, 244)');
  await expect(otp).not.toHaveCSS('outline-color', 'rgb(230, 189, 102)');
  await page.emulateMedia({ forcedColors: 'active' });
  await otp.focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('.otp-box').nth(1)).toHaveCSS('outline-style', 'solid');
});

test('searchable selections use a neutral border and retain keyboard focus', async ({ page }) => {
  await mockSignedIn(page);
  await page.route('**/api/settings/users', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/roles', (route) => route.fulfill({ json: ['Admin'] }));
  await page.route('**/api/settings/branches', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/accounting/ledgers**', (route) => route.fulfill({ json: [] }));
  await page.goto('/settings/administrator');
  await page.getByRole('button', { name: 'New user' }).click();
  const select = page.getByRole('combobox', { name: 'Country code' });
  await expect(select.locator('..')).not.toHaveCSS('border-top-color', 'rgb(3, 169, 244)');
  await select.click();
  await expect(select).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('ArrowDown');
  await expect(select.locator('..')).toHaveCSS('outline-style', 'solid');
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(select.locator('..')).toHaveCSS('outline-style', 'solid');
});
