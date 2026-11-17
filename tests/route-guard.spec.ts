import { expect, test } from '@playwright/test';
import { mockSignedIn, mockSignedOut } from './helpers/session';

test('an anonymous deep link lands on the sign-in page', async ({ page }) => {
  await mockSignedOut(page);
  let clientRequests = 0;
  await page.route('**/api/clients**', (route) => {
    clientRequests += 1;
    return route.fulfill({ json: [] });
  });

  await page.goto('/clients');

  await expect(page).toHaveURL(/\/access$/);
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
  expect(clientRequests).toBe(0);
});

test('the root route shows sign in when signed out', async ({ page }) => {
  await mockSignedOut(page);
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
});

test('an authenticated session opens the dashboard from the root route', async ({ page }) => {
  await mockSignedIn(page);
  await page.goto('/');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
});

test('a signed-in user visiting the sign-in page is sent to the dashboard', async ({ page }) => {
  await mockSignedIn(page);
  await page.goto('/access');
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('a ready page without its permission shows access denied and hides the nav entry', async ({ page }) => {
  await mockSignedIn(page, { permissions: ['dashboard.members.view'] });

  await page.goto('/clients');

  await expect(page.getByText('Access denied')).toBeVisible();
  await expect(page.getByText('Your role does not grant access to this page.', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Client', exact: true })).toHaveCount(0);
});

test('a planned route is not served as a placeholder page', async ({ page }) => {
  await mockSignedIn(page);
  await page.goto('/settings/products');
  await expect(page.getByRole('heading', { name: 'Page not available' })).toBeVisible();
  await expect(page.getByText('No page is implemented for /settings/products.', { exact: false })).toBeVisible();
});

test('an unverified session can be retried without a full page reload', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({
    status: 500,
    json: { message: 'The service is unavailable.' },
  }));

  await page.goto('/dashboard');
  await expect(page.getByText('Service unavailable')).toBeVisible();

  await page.unroute('**/api/auth/me');
  await mockSignedIn(page);
  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
});
