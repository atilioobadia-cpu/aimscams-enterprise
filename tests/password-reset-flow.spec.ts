import { expect, test } from '@playwright/test';
import { emptyDashboardReport, mockSignedOut } from './helpers/session';

test('a completed password reset accepts the new password on the first sign in', async ({ page }) => {
  await mockSignedOut(page);
  let authenticated = false;

  await page.route('**/api/auth/password-reset/start', (route) => route.fulfill({
    json: { accepted: true, challengeId: 'synthetic-challenge' },
  }));
  await page.route('**/api/auth/password-reset/verify', (route) => route.fulfill({
    json: { resetToken: 'synthetic-reset-token' },
  }));
  await page.route('**/api/auth/password-reset/complete', (route) => route.fulfill({
    json: { passwordReset: true },
  }));
  await page.route('**/api/auth/login', (route) => {
    authenticated = true;
    return route.fulfill({ json: { signedIn: true } });
  });
  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: authenticated
      ? {
          authenticated: true,
          userId: 'synthetic-user',
          name: 'Synthetic staff',
          email: 'dev@example.invalid',
          permissions: [],
        }
      : { authenticated: false },
  }));
  // Prevent a real 401 on the dashboard from firing sessionExpiredEvent.
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({
    json: emptyDashboardReport(),
  }));

  await page.goto('/access');
  await page.getByRole('button', { name: 'Forgot password' }).click();
  await page.getByLabel('Email').fill('dev@example.invalid');
  await page.getByRole('button', { name: 'Send OTP' }).click();

  const boxes = page.locator('.otp-box');
  await expect(boxes).toHaveCount(6);
  for (let i = 0; i < 6; i++) await boxes.nth(i).fill(String(i + 1));

  // The final digit starts OTP verification automatically.
  await expect(page.getByPlaceholder('New password')).toBeVisible();

  await page.getByPlaceholder('New password').fill('NewPass-2!');
  await page.getByPlaceholder('Confirm password').fill('NewPass-2!');
  await page.getByRole('button', { name: 'Reset password' }).click();

  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByText('Password updated. Please sign in with your new password.')).toBeVisible();

  await page.locator('#username').fill('dev@example.invalid');
  await page.locator('#password').fill('NewPass-2!');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
});

test('rapid repeated clicks submit each reset step only once', async ({ page }) => {
  await mockSignedOut(page);
  let verifyCalls = 0;
  let completeCalls = 0;

  await page.route('**/api/auth/password-reset/start', (route) => route.fulfill({
    json: { accepted: true, challengeId: 'synthetic-challenge' },
  }));
  await page.route('**/api/auth/password-reset/verify', (route) => {
    verifyCalls += 1;
    return route.fulfill({ json: { resetToken: 'synthetic-reset-token' } });
  });
  await page.route('**/api/auth/password-reset/complete', (route) => {
    completeCalls += 1;
    return route.fulfill({ json: { passwordReset: true } });
  });

  await page.goto('/access');
  await page.getByRole('button', { name: 'Forgot password' }).click();
  await page.getByLabel('Email').fill('dev@example.invalid');
  await page.getByRole('button', { name: 'Send OTP' }).click();

  const boxes = page.locator('.otp-box');
  await expect(boxes).toHaveCount(6);
  for (let i = 0; i < 6; i++) await boxes.nth(i).fill(String(i + 1));

  const verifyButton = page.getByRole('button', { name: 'Verify' });
  await verifyButton.evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });
  await expect(page.getByPlaceholder('New password')).toBeVisible();
  expect(verifyCalls).toBe(1);

  await page.getByPlaceholder('New password').fill('NewPass-2!');
  await page.getByPlaceholder('Confirm password').fill('NewPass-2!');
  const completeButton = page.getByRole('button', { name: 'Reset password' });
  await completeButton.evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });

  await expect(page.getByText('Password updated. Please sign in with your new password.')).toBeVisible();
  await expect.poll(() => completeCalls).toBe(1);
});
