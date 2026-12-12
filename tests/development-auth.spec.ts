import { expect, test } from '@playwright/test';
import { ALL_PERMISSIONS, emptyDashboardReport, mockSignedIn, mockSignedOut } from './helpers/session';

test('password-only sign in skips the OTP screen when the API signs the user in', async ({ page }) => {
  let authenticated = false;
  await page.route('**/api/auth/me', (route) => route.fulfill({
    json: authenticated
      ? {
          authenticated: true,
          userId: 'synthetic-user',
          name: 'Synthetic staff',
          email: 'dev@example.invalid',
          permissions: [...ALL_PERMISSIONS],
        }
      : { authenticated: false },
  }));
  let otpRequests = 0;
  await page.route('**/api/auth/verify-otp', (route) => {
    otpRequests++;
    return route.fulfill({ status: 500, json: {} });
  });
  await page.route('**/api/auth/login', (route) => {
    authenticated = true;
    return route.fulfill({ json: { signedIn: true } });
  });
  // The dashboard loads its database report. Without this mock the real 401
  // fires sessionExpiredEvent and bounces the user back to the Login page.
  await page.route('**/api/dashboard/reports', (route) => route.fulfill({
    json: emptyDashboardReport(),
  }));

  await page.goto('/access');
  await page.getByLabel('Email').fill('dev@example.invalid');
  await page.getByLabel('Password').fill('Synthetic-Aa1!long');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Login' })).toHaveCount(0);
  expect(otpRequests).toBe(0);
});

test('password recovery still requires an OTP', async ({ page }) => {
  await mockSignedOut(page);
  await page.route('**/api/auth/password-reset/start', (route) => route.fulfill({
    json: { accepted: true, challengeId: 'synthetic-challenge' },
  }));

  await page.goto('/access');
  await page.getByRole('button', { name: 'Forgot password' }).click();
  await page.getByLabel('Email').fill('dev@example.invalid');
  await page.getByRole('button', { name: 'Send OTP' }).click();

  await expect(page.locator('.otp-box')).toHaveCount(6);
  await expect(page.getByRole('button', { name: 'Verify' })).toBeVisible();
});

test('an inactive session logs out after 24 hours', async ({ page }) => {
  await page.clock.install();
  await mockSignedIn(page);
  let logoutRequests = 0;
  await page.route('**/api/auth/logout', (route) => {
    logoutRequests++;
    return route.fulfill({ json: {} });
  });

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.clock.fastForward('24:00:00');

  await expect.poll(() => logoutRequests).toBe(1);
  await expect(page).toHaveURL(/\/access$/);
});
