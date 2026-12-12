import { expect, test } from '@playwright/test';
import { mockSignedIn } from './helpers/session';

test.describe('branch API response contract', () => {
  test('renders branches returned as the documented JSON array', async ({ page }) => {
    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/settings/branches', (route) => route.fulfill({
      json: [
        { id: 'branch-main', name: 'Main Branch', code: '', address: null, regionName: 'Dar es Salaam', districtName: 'Kinondoni', wardName: null, numberOfEmployees: 5, ledgerCode: null, isDefault: true, isOpen: true, isActive: true, closedOn: null, weeklySchedule: [], specialDates: [] },
        { id: 'branch-mwanza', name: 'Mwanza Branch', code: 'MWZ', address: 'Kenyatta Road', regionName: 'Mwanza', districtName: 'Nyamagana', wardName: 'Pamba', numberOfEmployees: 3, ledgerCode: null, isDefault: false, isOpen: true, isActive: true, closedOn: null, weeklySchedule: [], specialDates: [] },
      ],
    }));

    await page.goto('/settings/branch');

    await expect(page.getByRole('heading', { name: 'Branches', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Main Branch', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mwanza Branch', exact: true })).toBeVisible();
    await expect(page.getByText('Could not load branches.')).toHaveCount(0);
  });

  test('shows a clear API routing error when a success response is SPA HTML', async ({ page }) => {
    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/settings/branches', (route) => route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html><body>frontend fallback</body></html>',
    }));

    await page.goto('/settings/branch');

    await expect(page.getByText('The API returned an unexpected response. Check API routing and try again.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Main Branch', exact: true })).toHaveCount(0);
  });

  test('rejects a JSON object when the branch endpoint contract requires an array', async ({ page }) => {
    await mockSignedIn(page);
    await page.route((url) => url.pathname === '/api/settings/branches', (route) => route.fulfill({
      json: { items: [] },
    }));

    await page.goto('/settings/branch');

    await expect(page.getByText('The branch service returned an invalid response. Check the API connection.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Main Branch', exact: true })).toHaveCount(0);
  });
});
